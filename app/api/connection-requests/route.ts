
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function getClients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceKey) {
    throw new Error("Supabase environment variables are missing.");
  }

  return {
    authClient: createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    adminClient: createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
}

async function authorize(request: Request, allowedRoles: string[]) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return { error: "You must be logged in.", status: 401 as const };
  }

  const { authClient, adminClient } = getClients();

  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) {
    return { error: "Your session is invalid.", status: 401 as const };
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("id, role, account_type")
    .eq("id", data.user.id)
    .single();

  if (profileError || !profile || !allowedRoles.includes(profile.role)) {
    return { error: "You are not authorized.", status: 403 as const };
  }

  return { user: data.user, profile, adminClient };
}

function normalize(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

// STUDENT: Submit a connection request.
export async function POST(request: Request) {
  try {
    const auth = await authorize(request, ["student"]);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    if (auth.profile.account_type !== "student") {
      return NextResponse.json(
        { error: "Choose Student as your account type before submitting a student connection request." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const studentNumber = String(body.studentNumber ?? "").trim();
    const fullName = String(body.fullName ?? "").trim();

    if (!studentNumber || !fullName) {
      return NextResponse.json(
        { error: "Student number and full name are required." },
        { status: 400 }
      );
    }

    if (studentNumber.length > 50 || fullName.length > 150) {
      return NextResponse.json(
        { error: "The submitted information is too long." },
        { status: 400 }
      );
    }

    const db = auth.adminClient;

    const { data: existingLink } = await db
      .from("students")
      .select("id")
      .eq("profile_id", auth.user.id)
      .maybeSingle();

    if (existingLink) {
      return NextResponse.json(
        { error: "Your account is already connected to a student record." },
        { status: 409 }
      );
    }

    const { data: existingRequest } = await db
      .from("student_connection_requests")
      .select("id, status")
      .eq("profile_id", auth.user.id)
      .eq("status", "pending")
      .maybeSingle();

    if (existingRequest) {
      return NextResponse.json(
        { error: "You already have a pending connection request." },
        { status: 409 }
      );
    }

    const { data: records, error: recordError } = await db
      .from("students")
      .select("id, profile_id, first_name, last_name")
      .eq("student_number", studentNumber)
      .limit(2);

    if (recordError) {
      return NextResponse.json(
        { error: "Could not verify the student record." },
        { status: 500 }
      );
    }

    if (!records || records.length !== 1) {
      return NextResponse.json(
        { error: "We could not find one matching student record. Check your information or contact the school office." },
        { status: 404 }
      );
    }

    const record = records[0];
    const officialName = normalize(
      `${record.first_name ?? ""} ${record.last_name ?? ""}`
    );

    if (officialName !== normalize(fullName)) {
      return NextResponse.json(
        { error: "The name does not match the school record." },
        { status: 400 }
      );
    }

    if (record.profile_id) {
      return NextResponse.json(
        { error: "That student record is already connected to an account." },
        { status: 409 }
      );
    }

    const { error: insertError } = await db
      .from("student_connection_requests")
      .insert({
        profile_id: auth.user.id,
        student_number: studentNumber,
        full_name: fullName,
        status: "pending",
      });

    if (insertError) {
      return NextResponse.json(
        { error: "Could not submit your request. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Your connection request was submitted for admin review.",
    });
  } catch {
    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}

// ADMIN: View connection requests.
export async function GET(request: Request) {
  try {
    const auth = await authorize(request, ["admin"]);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const status = new URL(request.url).searchParams.get("status");
    let query = auth.adminClient
      .from("student_connection_requests")
      .select("*")
      .order("created_at", { ascending: false });

    if (status && ["pending", "approved", "rejected"].includes(status)) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { error: "Could not load connection requests." },
        { status: 500 }
      );
    }

    return NextResponse.json({ requests: data ?? [] });
  } catch {
    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}

// ADMIN: Approve or reject a request.
export async function PATCH(request: Request) {
  try {
    const auth = await authorize(request, ["admin"]);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const body = await request.json();
    const requestId = String(body.requestId ?? "");
    const action = String(body.action ?? "");
    const adminNote = String(body.adminNote ?? "").trim();

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId) ||
      !["approve", "reject"].includes(action) ||
      adminNote.length > 1000
    ) {
      return NextResponse.json(
        { error: "Invalid review information." },
        { status: 400 }
      );
    }

    const db = auth.adminClient;

    const { data: connectionRequest, error: requestError } = await db
      .from("student_connection_requests")
      .select("*")
      .eq("id", requestId)
      .eq("status", "pending")
      .single();

    if (requestError || !connectionRequest) {
      return NextResponse.json(
        { error: "This request was not found or has already been reviewed." },
        { status: 404 }
      );
    }

    if (action === "approve") {
      const { data: records, error: recordError } = await db
        .from("students")
        .select("id, profile_id, first_name, last_name")
        .eq("student_number", connectionRequest.student_number)
        .limit(2);

      if (recordError || !records || records.length !== 1) {
        return NextResponse.json(
          { error: "The matching student record could not be verified." },
          { status: 409 }
        );
      }

      const student = records[0];
      const officialName = normalize(
        `${student.first_name ?? ""} ${student.last_name ?? ""}`
      );

      if (
        officialName !== normalize(connectionRequest.full_name) ||
        student.profile_id
      ) {
        return NextResponse.json(
          { error: "The student record no longer matches or is already linked." },
          { status: 409 }
        );
      }

      const { data: linked, error: linkError } = await db
        .from("students")
        .update({ profile_id: connectionRequest.profile_id })
        .eq("id", student.id)
        .is("profile_id", null)
        .select("id")
        .maybeSingle();

      if (linkError || !linked) {
        return NextResponse.json(
          { error: "Could not link the student record." },
          { status: 409 }
        );
      }
    }

    const { data: updated, error: updateError } = await db
      .from("student_connection_requests")
      .update({
        status: action === "approve" ? "approved" : "rejected",
        reviewed_by: auth.user.id,
        reviewed_at: new Date().toISOString(),
        admin_note: adminNote || null,
      })
      .eq("id", requestId)
      .eq("status", "pending")
      .select("id, status")
      .maybeSingle();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "The request could not be updated. Please check the student record before retrying." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: action === "approve"
        ? "Student account connected successfully."
        : "Connection request rejected.",
      request: updated,
    });
  } catch {
    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}
