
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  subject: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  role: string;
};

const audiences = [
  { value: "students", label: "All Students" },
  { value: "staff", label: "All Staff" },
  { value: "families", label: "All Families" },
  { value: "everyone", label: "Everyone" },
];

export default function EmailCenter({
  profileId,
}: {
  profileId: string;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [tab, setTab] = useState("inbox");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [audience, setAudience] = useState("students");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState("");

  const schoolEmail = (
    username: string | null,
    name: string | null
  ) => {
    const base = (username || name || "student")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

    return `${base}@doodlesis.shs`;
  };

  async function loadMessages(userId: string, currentTab: string) {
    setLoading(true);

    const column =
      currentTab === "sent" ? "sender_id" : "recipient_id";

    const { data, error } = await supabase
      .from("internal_messages")
      .select("*")
      .eq(column, userId)
      .order("created_at", { ascending: false });

    if (error) {
      setNotice(error.message);
    } else {
      setMessages(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);

      const { data } = await supabase.auth.getUser();

      if (!data.user || data.user.id !== profileId) {
        if (active) {
          setNotice("Please sign in to access your school email.");
          setLoading(false);
        }
        return;
      }

      const { data: userProfile, error } = await supabase
        .from("profiles")
        .select("id, full_name, username, role")
        .eq("id", profileId)
        .single();

      if (error || !userProfile) {
        if (active) {
          setNotice("Unable to load your school profile.");
          setLoading(false);
        }
        return;
      }

      if (!active) return;

      setProfile(userProfile);
      await loadMessages(userProfile.id, "inbox");
    }

    initialize();

    return () => {
      active = false;
    };
  }, [profileId]);

  async function changeTab(nextTab: string) {
    setTab(nextTab);
    setNotice("");

    if (nextTab === "compose") return;

    if (profile) {
      await loadMessages(profile.id, nextTab);
    }
  }

  async function openMessage(message: Message) {
    if (!profile || message.read_at) return;

    const { error } = await supabase
      .from("internal_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("id", message.id)
      .eq("recipient_id", profile.id);

    if (!error) {
      setMessages((current) =>
        current.map((item) =>
          item.id === message.id
            ? { ...item, read_at: new Date().toISOString() }
            : item
        )
      );
    }
  }

  async function sendMessage() {
    if (!subject.trim() || !body.trim()) {
      setNotice("Please enter a subject and message.");
      return;
    }

    if (!profile) return;

    setSending(true);
    setNotice("");

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;

      if (!token) {
        setNotice("Your session has expired. Please sign in again.");
        setSending(false);
        return;
      }

      const response = await fetch("/api/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          audience,
          subject,
          message: body,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setNotice(result.error || "Unable to send message.");
      } else {
        setNotice(`Message sent to ${result.sent} recipients!`);
        setSubject("");
        setBody("");
        setTab("sent");
        await loadMessages(profile.id, "sent");
      }
    } catch {
      setNotice("Unable to connect to the messaging service.");
    }

    setSending(false);
  }

  if (!profile) {
    return (
      <main style={{ padding: 24 }}>
        {loading ? "Loading school email..." : notice}
      </main>
    );
  }

  const unreadCount = messages.filter(
    (message) => !message.read_at
  ).length;

  return (
    <main style={{ padding: 24, maxWidth: 1100, margin: "auto" }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800 }}>
          School Email
        </h1>

        <p style={{ color: "#777" }}>
          Stone Bridge High School internal messaging
        </p>

        <div
          style={{
            marginTop: 14,
            padding: 14,
            background: "#fff3e8",
            borderRadius: 10,
            color: "#9a4b00",
          }}
        >
          <strong>Your school address:</strong>
          <br />
          {schoolEmail(profile.username, profile.full_name)}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {[
          { id: "inbox", label: `Inbox (${unreadCount})` },
          { id: "sent", label: "Sent" },
          { id: "compose", label: "Compose" },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => changeTab(item.id)}
            style={{
              padding: "11px 18px",
              borderRadius: 8,
              border: "1px solid #ddd",
              background: tab === item.id ? "#f58220" : "#fff",
              color: tab === item.id ? "#fff" : "#222",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {notice && (
        <p style={{ padding: 12, background: "#fff3e8", borderRadius: 8 }}>
          {notice}
        </p>
      )}

      {tab === "compose" && (
        <section style={{ marginTop: 24 }}>
          <h2>Compose Message</h2>

          <label>Send to</label>
          <select
            value={audience}
            onChange={(event) => setAudience(event.target.value)}
            style={fieldStyle}
          >
            {audiences.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <label>Subject</label>
          <input
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Enter subject"
            style={fieldStyle}
            maxLength={200}
          />

          <label>Message</label>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Write your message..."
            style={{ ...fieldStyle, minHeight: 180 }}
            maxLength={20000}
          />

          <button
            onClick={sendMessage}
            disabled={sending}
            style={{
              padding: "12px 22px",
              border: "none",
              borderRadius: 8,
              background: "#f58220",
              color: "white",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {sending ? "Sending..." : "Send Message"}
          </button>
        </section>
      )}

      {(tab === "inbox" || tab === "sent") && (
        <section style={{ marginTop: 24 }}>
          <h2>{tab === "inbox" ? "Inbox" : "Sent Messages"}</h2>

          {loading ? (
            <p>Loading messages...</p>
          ) : messages.length === 0 ? (
            <p>No messages yet.</p>
          ) : (
            messages.map((message) => (
              <article
                key={message.id}
                onClick={() => openMessage(message)}
                style={{
                  padding: 16,
                  marginBottom: 10,
                  border: "1px solid #ddd",
                  borderRadius: 10,
                  background:
                    tab === "inbox" && !message.read_at
                      ? "#fff8f0"
                      : "#fff",
                  cursor: "pointer",
                }}
              >
                <strong>{message.subject}</strong>

                <p style={{ margin: "8px 0", color: "#555" }}>
                  {message.body}
                </p>

                <small style={{ color: "#888" }}>
                  {new Date(message.created_at).toLocaleString()}
                  {tab === "inbox" && !message.read_at
                    ? " • Unread"
                    : ""}
                </small>
              </article>
            ))
          )}
        </section>
      )}
    </main>
  );
}

const fieldStyle = {
  display: "block",
  width: "100%",
  padding: 12,
  margin: "8px 0 18px",
  border: "1px solid #ccc",
  borderRadius: 8,
  fontSize: 15,
  boxSizing: "border-box" as const,
};
