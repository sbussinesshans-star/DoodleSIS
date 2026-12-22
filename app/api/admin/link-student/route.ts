
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !anonKey || !serviceKey) {
      return NextResponse.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
      );
    }

    const token = request.headers
      .get("authorization")
      ?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    const userClient = createClient(supabaseUrl, anonKey);
    const { data: authData, error: authError } =
      await userClient.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Invalid login session." },
        { status: 401 }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceKey);

    const { data: admin, error: adminError } = await adminClient
      .from("profiles")
      .select("id, role")
      .eq("id", authData.user.id)
      .single();

    if (adminError || admin?.role !== "admin") {
      return NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { studentId, profileId } = body;

    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      typeof studentId !== "string" ||
      typeof profileId !== "string" ||
      !uuid.test(studentId) ||
      !uuid.test(profileId)
    ) {
      return NextResponse.json(
        { error: "Valid student and profile IDs are required." },
        { status: 400 }
      );
    }

    const { data: targetProfile, error: profileError } =
      await adminClient
        .from("profiles")
        .select("id, role")
        .eq("id", profileId)
        .maybeSingle();

    if (
      profileError ||
      !targetProfile ||
      targetProfile.role !== "student"
    ) {
      return NextResponse.json(
        { error: "A valid student account was not found." },
        { status: 404 }
      );
    }

    const { data: student, error: studentError } =
      await adminClient
        .from("students")
        .select("id, profile_id")
        .eq("id", studentId)
        .maybeSingle();

    if (studentError || !student) {
      return NextResponse.json(
        { error: "Student record not found." },
        { status: 404 }
      );
    }

    if (student.profile_id) {
      if (student.profile_id === profileId) {
        return NextResponse.json({
          success: true,
          message: "This account is already linked.",
        });
      }

      return NextResponse.json(
        { error: "This student already has a linked account." },
        { status: 409 }
      );
    }

    const { data: linkedStudent, error: linkError } =
      await adminClient
        .from("students")
        .update({ profile_id: profileId })
        .eq("id", studentId)
        .is("profile_id", null)
        .select("id, profile_id")
        .maybeSingle();

    if (linkError || !linkedStudent) {
      return NextResponse.json(
        { error: "Could not link this student account. Refresh and try again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Student account linked successfully.",
      studentId: linkedStudent.id,
      profileId: linkedStudent.profile_id,
    });
  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
