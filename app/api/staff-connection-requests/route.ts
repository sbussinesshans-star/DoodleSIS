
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

function normalize(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function validateFields(body: Record<string, unknown>) {
  const fields = {
    first_name: String(body.first_name ?? "").trim(),
    last_name: String(body.last_name ?? "").trim(),
    employee_number: String(body.employee_number ?? "").trim(),
    job_title: String(body.job_title ?? "").trim(),
    department: String(body.department ?? "").trim(),
  };

  if (
    !fields.first_name ||
    !fields.last_name ||
    !fields.employee_number ||
    !fields.job_title ||
    !fields.department
  ) {
    return { error: "Please complete all staff connection form fields." };
  }

  if (
    fields.first_name.length > 80 ||
    fields.last_name.length > 80 ||
    fields.employee_number.length > 50 ||
    fields.job_title.length > 120 ||
    fields.department.length > 120
  ) {
    return { error: "One or more fields are too long." };
  }

  return { fields };
}

// STAFF: Submit a staff connection form.
export async function POST(request: Request) {
  try {
    const auth = await authorize(request, ["student"]);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    if (auth.profile.account_type !== "staff") {
      return NextResponse.json(
        { error: "Please select Staff as your account type first." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validation = validateFields(body);

    if ("error" in validation) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    const fields = validation.fields;
    const db = auth.adminClient;

    const { data: existingLink, error: linkError } = await db
      .from("staff")
      .select("id")
      .eq("profile_id", auth.user.id)
      .maybeSingle();

    if (linkError) {
      return NextResponse.json(
        { error: "Could not check your existing staff connection." },
        { status: 500 }
      );
    }

    if (existingLink) {
      return NextResponse.json(
        { error: "Your account is already connected to a staff record." },
        { status: 409 }
      );
    }

    const { data: existingRequest, error: existingRequestError } = await db
      .from("staff_connection_requests")
      .select("id")
      .eq("profile_id", auth.user.id)
      .eq("status", "pending")
      .maybeSingle();

    if (existingRequestError) {
      return NextResponse.json(
        { error: "Could not check your existing connection requests." },
        { status: 500 }
      );
    }

    if (existingRequest) {
      return NextResponse.json(
        { error: "You already have a pending staff connection request." },
        { status: 409 }
      );
    }

    const { data: records, error: recordError } = await db
      .from("staff")
      .select(
        "id, profile_id, first_name, last_name, employee_number, job_title, department"
      )
      .eq("employee_number", fields.employee_number)
      .limit(2);

    if (recordError) {
      return NextResponse.json(
        { error: "Could not verify your official staff record." },
        { status: 500 }
      );
    }

    if (!records || records.length !== 1) {
      return NextResponse.json(
        {
          error:
            "We could not find one matching staff record. Check your information or contact the school office.",
        },
        { status: 404 }
      );
    }

    const staff = records[0];

    const matches =
      normalize(staff.first_name) === normalize(fields.first_name) &&
      normalize(staff.last_name) === normalize(fields.last_name) &&
      normalize(staff.job_title) === normalize(fields.job_title) &&
      normalize(staff.department) === normalize(fields.department);

    if (!matches) {
      return NextResponse.json(
        { error: "Your information does not match the official staff record." },
        { status: 400 }
      );
    }

    if (staff.profile_id) {
      return NextResponse.json(
        { error: "This staff record is already connected to another account." },
        { status: 409 }
      );
    }

    const { error: insertError } = await db
      .from("staff_connection_requests")
      .insert({
        profile_id: auth.user.id,
        first_name: fields.first_name,
        last_name: fields.last_name,
        employee_number: fields.employee_number,
        job_title: fields.job_title,
        department: fields.department,
        status: "pending",
      });

    if (insertError) {
      return NextResponse.json(
        {
          error: insertError.code === "23505"
            ? "A pending staff connection request already exists."
            : "Could not submit your staff connection form.",
        },
        { status: insertError.code === "23505" ? 409 : 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Your staff connection form was submitted for admin review.",
    });
  } catch (error) {
    console.error("Staff connection POST error:", error);

    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}

// ADMIN: View staff connection requests.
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
      .from("staff_connection_requests")
      .select("*")
      .order("created_at", { ascending: false });

    if (status && ["pending", "approved", "rejected"].includes(status)) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { error: "Could not load staff connection requests." },
        { status: 500 }
      );
    }

    return NextResponse.json({ requests: data ?? [] });
  } catch (error) {
    console.error("Staff connection GET error:", error);

    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}

// ADMIN: Approve or reject a staff connection request.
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
      .from("staff_connection_requests")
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
        .from("staff")
        .select(
          "id, profile_id, first_name, last_name, employee_number, job_title, department"
        )
        .eq("employee_number", connectionRequest.employee_number)
        .limit(2);

      if (recordError || !records || records.length !== 1) {
        return NextResponse.json(
          { error: "The official staff record could not be verified." },
          { status: 409 }
        );
      }

      const staff = records[0];

      const matches =
        normalize(staff.first_name) === normalize(connectionRequest.first_name) &&
        normalize(staff.last_name) === normalize(connectionRequest.last_name) &&
        normalize(staff.job_title) === normalize(connectionRequest.job_title) &&
        normalize(staff.department) === normalize(connectionRequest.department);

      if (!matches || staff.profile_id) {
        return NextResponse.json(
          {
            error:
              "The staff record no longer matches or is already connected to an account.",
          },
          { status: 409 }
        );
      }

      const { data: requester, error: requesterError } =
        await db.auth.admin.getUserById(connectionRequest.profile_id);

      if (requesterError || !requester.user) {
        return NextResponse.json(
          { error: "Could not verify the staff member's account." },
          { status: 409 }
        );
      }

      const discordUsername =
        requester.user.user_metadata?.user_name ??
        requester.user.user_metadata?.preferred_username ??
        requester.user.user_metadata?.username ??
        null;

      const { data: linked, error: linkError } = await db
        .from("staff")
        .update({
          profile_id: connectionRequest.profile_id,
          account_link_status: "linked",
          discord_username: discordUsername,
        })
        .eq("id", staff.id)
        .is("profile_id", null)
        .select("id")
        .maybeSingle();

      if (linkError || !linked) {
        return NextResponse.json(
          { error: "Could not connect the staff record." },
          { status: 409 }
        );
      }

      const { error: profileError } = await db
        .from("profiles")
        .update({ role: "staff" })
        .eq("id", connectionRequest.profile_id)
        .eq("role", "student");

      if (profileError) {
        await db
          .from("staff")
          .update({
            profile_id: null,
            account_link_status: "pending",
            discord_username: null,
          })
          .eq("id", staff.id)
          .eq("profile_id", connectionRequest.profile_id);

        return NextResponse.json(
          { error: "The staff record was linked, but the account role could not be updated." },
          { status: 500 }
        );
      }
    }

    const { data: updated, error: updateError } = await db
      .from("staff_connection_requests")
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
        {
          error:
            "The request status could not be updated. Please check the staff account before retrying.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        action === "approve"
          ? "Staff account connected successfully."
          : "Staff connection request rejected.",
      request: updated,
    });
  } catch (error) {
    console.error("Staff connection PATCH error:", error);

    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}
