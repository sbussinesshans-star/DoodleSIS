import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
export const dynamic = "force-dynamic";

function getClients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) throw new Error("Supabase environment variables are missing.");
  return {
    authClient: createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } }),
    adminClient: createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }),
  };
}

async function authorize(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\\s+/i, "");
  if (!token) return { error: "Authentication required.", status: 401 as const };
  const { authClient, adminClient } = getClients();
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) return { error: "Invalid or expired session.", status: 401 as const };
  const { data: profile, error: profileError } = await adminClient.from("profiles")
    .select("id, role, account_type").eq("id", data.user.id).maybeSingle();
  if (profileError || !profile) return { error: "Account profile not found.", status: 404 as const };
  return { user: data.user, profile, adminClient };
}

export async function GET(request: NextRequest) {
  try {
    const result = await authorize(request);
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ accountType: result.profile.account_type, role: result.profile.role });
  } catch {
    return NextResponse.json({ error: "Unable to load account type." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const result = await authorize(request);
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
    const { profile, adminClient, user } = result;
    const { accountType } = await request.json();
    if (accountType !== "student" && accountType !== "staff") {
      return NextResponse.json({ error: "Choose Student or Staff." }, { status: 400 });
    }
    if (profile.role === "admin" || profile.role === "family") {
      return NextResponse.json({ error: "This account cannot change its account type." }, { status: 403 });
    }

    const { data: linkedStudent, error: studentError } = await adminClient.from("students")
      .select("id").eq("profile_id", user.id).maybeSingle();
    if (studentError) return NextResponse.json({ error: "Unable to verify your student account." }, { status: 500 });
    if (linkedStudent) return NextResponse.json({ error: "Your account is already linked to a student record." }, { status: 409 });

    const { data: staffRecords, error: staffError } = await adminClient.from("staff")
      .select("id, employment_status, account_link_status").eq("profile_id", user.id);
    if (staffError) return NextResponse.json({ error: "Unable to verify your staff account." }, { status: 500 });
    const activeLinkedStaff = (staffRecords || []).some((record: any) =>
      record.employment_status === "active" && record.account_link_status === "linked"
    );
    if (activeLinkedStaff) return NextResponse.json({ error: "Your active staff account is already linked." }, { status: 409 });

    // Clear stale former-staff links; the official staff record remains available for rehire.
    if (staffRecords?.length) {
      const { error: unlinkError } = await adminClient.from("staff")
        .update({ profile_id: null, account_link_status: "pending", discord_username: null })
        .eq("profile_id", user.id);
      if (unlinkError) return NextResponse.json({ error: "Could not release the inactive staff link." }, { status: 500 });
    }

    const { error: updateError } = await adminClient.from("profiles")
      .update({ role: "student", account_type: accountType }).eq("id", user.id);
    if (updateError) return NextResponse.json({ error: "Unable to save your account choice." }, { status: 500 });

    return NextResponse.json({
      success: true, accountType, role: "student",
      message: accountType === "student"
        ? "Student selected. Complete the student connection process."
        : "Staff selected. Complete the staff connection process.",
    });
  } catch {
    return NextResponse.json({ error: "Unable to save account type." }, { status: 500 });
  }
}
