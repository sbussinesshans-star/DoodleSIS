
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type StaffRequest = {
  id: string;
  profile_id: string;
  first_name: string;
  last_name: string;
  employee_number: string;
  job_title: string;
  department: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  admin_note?: string | null;
};

export default function AdminStaffConnectionRequests() {
  const [requests, setRequests] = useState<StaffRequest[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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

      const response = await fetch(
        "/api/staff-connection-requests?status=pending",
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not load staff requests.");
      }

      setRequests(result.requests || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load staff requests."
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
    setProcessing(requestId);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Please sign in again.");
      }

      const response = await fetch("/api/staff-connection-requests", {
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

      setMessage(
        action === "approve"
          ? "Staff request approved."
          : "Staff request rejected."
      );

      await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to review this request."
      );
    } finally {
      setProcessing(null);
    }
  }

  return (
    <section className="w-full space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Staff Connection Requests</h2>
        <p className="mt-1 text-sm text-gray-500">
          Review and approve staff members requesting access to DoodleSIS.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <p className="text-sm text-gray-500">Pending requests</p>
        <p className="text-3xl font-bold">{requests.length}</p>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {message && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {message}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Loading staff requests...</p>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-gray-200 p-6 text-center">
          <p className="font-medium">No pending staff requests</p>
          <p className="mt-1 text-sm text-gray-500">
            New requests will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => (
            <article
              key={request.id}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">
                    {request.first_name} {request.last_name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    Submitted {new Date(request.created_at).toLocaleString()}
                  </p>
                </div>

                <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-semibold text-yellow-800">
                  Pending
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">Employee Number</p>
                  <p className="font-medium">{request.employee_number}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Job Title</p>
                  <p className="font-medium">{request.job_title}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Department</p>
                  <p className="font-medium">{request.department}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Profile ID</p>
                  <p className="break-all text-sm">{request.profile_id}</p>
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-sm font-medium">
                  Admin Note (Optional)
                </label>
                <textarea
                  value={notes[request.id] || ""}
                  onChange={(event) =>
                    setNotes((previous) => ({
                      ...previous,
                      [request.id]: event.target.value,
                    }))
                  }
                  rows={2}
                  maxLength={1000}
                  placeholder="Add a note about this decision..."
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={processing === request.id}
                  onClick={() => reviewRequest(request.id, "approve")}
                  className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {processing === request.id ? "Processing..." : "Approve"}
                </button>

                <button
                  type="button"
                  disabled={processing === request.id}
                  onClick={() => reviewRequest(request.id, "reject")}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={loadRequests}
        disabled={loading}
        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium disabled:opacity-50"
      >
        Refresh Requests
      </button>
    </section>
  );
}
