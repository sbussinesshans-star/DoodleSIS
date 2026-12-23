import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function getClients() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  return {
    authClient: createClient(supabaseUrl, anonKey),
    adminClient: createClient(supabaseUrl, serviceKey),
  };
}

async function authorize(request: NextRequest) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return { error: "Authentication required.", status: 401 as const };
  }

  const { authClient, adminClient } = getClients();

  const { data: authData, error: authError } =
    await authClient.auth.getUser(token);

  if (authError || !authData.user) {
    return { error: "Invalid or expired session.", status: 401 as const };
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("id, role, account_type")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return { error: "Account profile not found.", status: 404 as const };
  }

  return {
    user: authData.user,
    profile,
    adminClient,
  };
}

export async function GET(request: NextRequest) {
  try {
    const result = await authorize(request);

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({
      accountType: result.profile.account_type,
      role: result.profile.role,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load account type." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const result = await authorize(request);

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    const { profile, adminClient } = result;
    const body = await request.json();
    const accountType = body.accountType;

    if (!["student", "staff"].includes(accountType)) {
      return NextResponse.json(
        { error: "Choose Student or Staff." },
        { status: 400 }
      );
    }

    // Only unlinked, unprivileged accounts may select an account type.
    if (profile.role !== "student") {
      return NextResponse.json(
        { error: "This account cannot change its account type." },
        { status: 403 }
      );
    }

    // An existing selection cannot be changed through this endpoint.
    if (
      profile.account_type &&
      profile.account_type !== accountType
    ) {
      return NextResponse.json(
        { error: "Your account type has already been selected." },
        { status: 409 }
      );
    }

    // Do not allow an already-linked student to re-enter onboarding.
    const { data: linkedStudent, error: studentError } =
      await adminClient
        .from("students")
        .select("id")
        .eq("profile_id", profile.id)
        .maybeSingle();

    if (studentError) {
      return NextResponse.json(
        { error: "Unable to verify your student account." },
        { status: 500 }
      );
    }

    if (linkedStudent) {
      return NextResponse.json(
        { error: "This account is already linked to a student record." },
        { status: 409 }
      );
    }

    // Do not allow switching paths while a student request is pending.
    const { data: pendingStudentRequest, error: pendingError } =
      await adminClient
        .from("student_connection_requests")
        .select("id")
        .eq("profile_id", profile.id)
        .eq("status", "pending")
        .maybeSingle();

    if (pendingError) {
      return NextResponse.json(
        { error: "Unable to verify existing connection requests." },
        { status: 500 }
      );
    }

    if (pendingStudentRequest && accountType !== "student") {
      return NextResponse.json(
        { error: "You already have a pending student connection request." },
        { status: 409 }
      );
    }

    const { data: pendingStaffRequest, error: staffPendingError } =
      await adminClient
        .from("staff_connection_requests")
        .select("id")
        .eq("profile_id", profile.id)
        .eq("status", "pending")
        .maybeSingle();

    if (staffPendingError) {
      return NextResponse.json(
        { error: "Unable to verify existing staff requests." },
        { status: 500 }
      );
    }

    if (pendingStaffRequest && accountType !== "staff") {
      return NextResponse.json(
        { error: "You already have a pending staff connection request." },
        { status: 409 }
      );
    }

    if (!profile.account_type) {
      const { data: updatedProfile, error: updateError } =
        await adminClient
          .from("profiles")
          .update({ account_type: accountType })
          .eq("id", profile.id)
          .is("account_type", null)
          .select("account_type")
          .maybeSingle();

      if (updateError) {
        return NextResponse.json(
          { error: "Unable to save your account type." },
          { status: 500 }
        );
      }

      if (!updatedProfile) {
        return NextResponse.json(
          { error: "Your account type was changed in another request. Refresh and try again." },
          { status: 409 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      accountType,
      message: "Account type selected successfully.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to save account type." },
      { status: 500 }
    );
  }
}
