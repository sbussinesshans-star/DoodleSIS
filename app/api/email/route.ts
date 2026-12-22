
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

    if (!supabaseUrl || !anonKey || !serviceKey) {
      return NextResponse.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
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

    const { data: sender, error: senderError } = await adminClient
      .from("profiles")
      .select("id, role")
      .eq("id", authData.user.id)
      .single();

    if (senderError || sender?.role !== "admin") {
      return NextResponse.json(
        { error: "Only administrators can send group messages." },
        { status: 403 }
      );
    }

    const { audience, subject, message } = await request.json();

    const roleMap: Record<string, string[]> = {
      students: ["student"],
      staff: ["staff"],
      families: ["family"],
      everyone: ["student", "staff", "family", "admin"],
    };

    if (!roleMap[audience]) {
      return NextResponse.json(
        { error: "Invalid message audience." },
        { status: 400 }
      );
    }

    if (
      typeof subject !== "string" ||
      !subject.trim() ||
      subject.length > 200 ||
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 20000
    ) {
      return NextResponse.json(
        { error: "Please provide a valid subject and message." },
        { status: 400 }
      );
    }

    const { data: recipients, error: recipientError } =
      await adminClient
        .from("profiles")
        .select("id")
        .in("role", roleMap[audience])
        .neq("id", sender.id);

    if (recipientError) {
      return NextResponse.json(
        { error: recipientError.message },
        { status: 500 }
      );
    }

    if (!recipients || recipients.length === 0) {
      return NextResponse.json(
        { error: "No recipients were found." },
        { status: 404 }
      );
    }

    const messages = recipients.map((recipient) => ({
      sender_id: sender.id,
      recipient_id: recipient.id,
      subject: subject.trim(),
      body: message.trim(),
    }));

    const { error: insertError } = await adminClient
      .from("internal_messages")
      .insert(messages);

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      sent: messages.length,
      message: "Internal messages sent successfully.",
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong while sending messages." },
      { status: 500 }
    );
  }
}
