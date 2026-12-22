
"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function EmailCenter() {
  const [audience, setAudience] = useState("students");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");

  async function sendEmail() {
    if (!subject.trim() || !message.trim()) {
      setStatus("Please enter a subject and message.");
      return;
    }

    setSending(true);
    setStatus("");

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setStatus("Please sign in again.");
      setSending(false);
      return;
    }

    try {
      const response = await fetch("/api/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          audience,
          subject,
          message,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Email could not be sent.");
      }

      setStatus("Email sent successfully!");
      setSubject("");
      setMessage("");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <main style={{ padding: 24, maxWidth: 800 }}>
      <h1>Email Center</h1>
      <p>Send school emails through DoodleSIS.</p>

      <label>Recipients</label>
      <select
        value={audience}
        onChange={(event) => setAudience(event.target.value)}
      >
        <option value="students">Students</option>
        <option value="staff">Staff</option>
        <option value="families">Families</option>
        <option value="everyone">Everyone</option>
      </select>

      <br /><br />

      <label>Subject</label>
      <input
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        placeholder="Enter email subject"
        style={{ display: "block", width: "100%", padding: 10 }}
      />

      <br />

      <label>Message</label>
      <textarea
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder="Write your email..."
        rows={8}
        style={{ display: "block", width: "100%", padding: 10 }}
      />

      <br />

      <button onClick={sendEmail} disabled={sending}>
        {sending ? "Sending..." : "Send Email"}
      </button>

      {status && <p>{status}</p>}
    </main>
  );
}
