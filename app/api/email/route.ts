
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function createSchoolEmail(username: string | null, fullName: string | null) {
  const name = username || fullName || "user";

  const safeName = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9.]/g, "");

  return `${safeName || "user"}@doodlesis.shs`;
}

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "You must be signed in." },
        { status: 401 }
      );
    }

    const token = authorization.slice(7);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
      );
    }

    const userClient = createClient(url, anonKey);
    const adminClient = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please sign in again." },
        { status: 401 }
      );
    }

    const { data: sender, error: senderError } =
      await adminClient
        .from("profiles")
        .select("id, username, full_name, role")
        .eq("id", user.id)
        .single();

    if (senderError || !sender || sender.role !== "admin") {
      return NextResponse.json(
        { error: "Only administrators can send group messages." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { audience, subject, message } = body;

    const validAudiences = [
      "students",
      "staff",
      "families",
      "everyone",
    ];

    if (
      !validAudiences.includes(audience) ||
      typeof subject !== "string" ||
      typeof message !== "string" ||
      !subject.trim() ||
      !message.trim() ||
      subject.length > 200 ||
      message.length > 20000
    ) {
      return NextResponse.json(
        { error: "Please provide a valid subject, message, and audience." },
        { status: 400 }
      );
    }

    const roles =
      audience === "everyone"
        ? ["student", "staff", "family", "admin"]
        : audience === "families"
          ? ["family"]
          : [audience.slice(0, -1)];

    const { data: recipients, error: recipientError } =
      await adminClient
        .from("profiles")
        .select("id")
        .in("role", roles)
        .neq("id", user.id);

    if (recipientError) {
      return NextResponse.json(
        { error: "Could not find recipients." },
        { status: 500 }
      );
    }

    if (!recipients?.length) {
      return NextResponse.json(
        { error: "There are no recipients in this group yet." },
        { status: 404 }
      );
    }

    const messages = recipients.map((recipient) => ({
      sender_id: user.id,
      recipient_id: recipient.id,
      subject: subject.trim(),
      body: message.trim(),
    }));

    const { error: insertError } = await adminClient
      .from("internal_messages")
      .insert(messages);

    if (insertError) {
      return NextResponse.json(
        { error: "Messages could not be saved: " + insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      sent: messages.length,
      from: createSchoolEmail(sender.username, sender.full_name),
      message: "Your school messages were delivered internally.",
    });
  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
