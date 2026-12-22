
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type ConnectionRequest = {
  id: string;
  profile_id: string;
  student_number: string;
  full_name: string;
  status: string;
  created_at: string;
  admin_note?: string | null;
};

export default function AdminConnectionRequests() {
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Please sign in again.");
      }

      const response = await fetch("/api/connection-requests", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load requests.");
      }

      setRequests(result.requests || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load requests."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function reviewRequest(
    requestId: string,
    action: "approve" | "reject"
  ) {
    const confirmed = window.confirm(
      action === "approve"
        ? "Approve this student connection request?"
        : "Reject this student connection request?"
    );

    if (!confirmed) return;

    setBusyId(requestId);
    setError("");
    setSuccess("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Please sign in again.");
      }

      const response = await fetch("/api/connection-requests", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          requestId,
          action,
          adminNote: notes[requestId] || "",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to review this request.");
      }

      setSuccess(
        action === "approve"
          ? "Student connection approved."
          : "Student connection request rejected."
      );

      await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setBusyId("");
    }
  }

  const pendingRequests = requests.filter(
    (request) => request.status === "pending"
  );

  return (
    <section style={{ padding: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ marginBottom: 5 }}>Student Connection Requests</h1>
          <p style={{ color: "#64748b", marginTop: 0 }}>
            Review requests to connect student accounts to existing SHS records.
          </p>
        </div>

        <button
          onClick={loadRequests}
          disabled={loading}
          style={buttonStyle}
        >
          Refresh
        </button>
      </div>

      {error && <p style={errorStyle}>{error}</p>}
      {success && <p style={successStyle}>{success}</p>}

      <div
        style={{
          background: "#f1f5f9",
          padding: 16,
          borderRadius: 10,
          margin: "18px 0",
        }}
      >
        <strong>{pendingRequests.length}</strong>
        <span style={{ marginLeft: 8 }}>Pending requests</span>
      </div>

      {loading ? (
        <p>Loading connection requests...</p>
      ) : pendingRequests.length === 0 ? (
        <p style={{ color: "#64748b" }}>
          There are no pending student connection requests.
        </p>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {pendingRequests.map((request) => (
            <article
              key={request.id}
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                padding: 18,
                background: "#fff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  {request.full_name}
                </h2>

                <span
                  style={{
                    background: "#fef3c7",
                    color: "#92400e",
                    padding: "4px 9px",
                    borderRadius: 20,
                    fontSize: 12,
                  }}
                >
                  Pending
                </span>
              </div>

              <p>
                <strong>Student Number:</strong> {request.student_number}
              </p>

              <p>
                <strong>Submitted:</strong>{" "}
                {new Date(request.created_at).toLocaleString()}
              </p>

              <label
                style={{
                  display: "block",
                  fontWeight: 600,
                  marginTop: 16,
                  marginBottom: 7,
                }}
              >
                Administrator Note
              </label>

              <textarea
                value={notes[request.id] || ""}
                onChange={(event) =>
                  setNotes((previous) => ({
                    ...previous,
                    [request.id]: event.target.value,
                  }))
                }
                placeholder="Optional review note..."
                rows={3}
                disabled={busyId === request.id}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: 10,
                  border: "1px solid #cbd5e1",
                  borderRadius: 8,
                  resize: "vertical",
                }}
              />

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 14,
                  flexWrap: "wrap",
                }}
              >
                <button
                  onClick={() => reviewRequest(request.id, "approve")}
                  disabled={busyId === request.id}
                  style={{
                    ...buttonStyle,
                    background: "#15803d",
                    color: "#fff",
                  }}
                >
                  {busyId === request.id ? "Processing..." : "Approve"}
                </button>

                <button
                  onClick={() => reviewRequest(request.id, "reject")}
                  disabled={busyId === request.id}
                  style={{
                    ...buttonStyle,
                    background: "#b91c1c",
                    color: "#fff",
                  }}
                >
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const buttonStyle: React.CSSProperties = {
  border: "none",
  borderRadius: 8,
  padding: "10px 15px",
  cursor: "pointer",
  background: "#e2e8f0",
  color: "#1e293b",
  fontWeight: 600,
};

const errorStyle: React.CSSProperties = {
  background: "#fef2f2",
  color: "#b91c1c",
  padding: 12,
  borderRadius: 8,
};

const successStyle: React.CSSProperties = {
  background: "#ecfdf5",
  color: "#047857",
  padding: 12,
  borderRadius: 8,
};
