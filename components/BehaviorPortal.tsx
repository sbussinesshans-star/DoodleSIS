
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "../lib/supabase";

type Props = {
  profileId: string;
  role: "student" | "family";
};

type BehaviorSummary = {
  id?: string;
  referral_id?: string;
  student_id: string;
  student_name?: string;
  student_number?: string;
  public_summary: string;
  consequence_summary: string | null;
  summary_created_at?: string;
  created_at?: string;
};

export default function BehaviorPortal({ profileId, role }: Props) {
  const [summaries, setSummaries] = useState<BehaviorSummary[]>([]);
  const [studentName, setStudentName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isFamily = role === "family";

  const loadSummaries = useCallback(async () => {
    setLoading(true);
    setError("");

    if (isFamily) {
      const { data, error: rpcError } = await supabase.rpc(
        "get_family_behavior_summaries"
      );

      if (rpcError) {
        setError(rpcError.message);
        setSummaries([]);
      } else {
        setSummaries((data || []) as BehaviorSummary[]);
      }
    } else {
      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("id, first_name, last_name, preferred_name")
        .eq("profile_id", profileId)
        .maybeSingle();

      if (studentError) {
        setError(studentError.message);
        setSummaries([]);
      } else if (!student) {
        setError(
          "Your student account is not linked to a student record yet. Please contact the school office."
        );
        setSummaries([]);
      } else {
        setStudentName(
          `${student.preferred_name || student.first_name} ${student.last_name}`
        );

        const { data, error: summaryError } = await supabase
          .from("behavior_student_summaries")
          .select(
            "id, referral_id, student_id, public_summary, consequence_summary, created_at"
          )
          .eq("student_id", student.id)
          .eq("is_visible", true)
          .order("created_at", { ascending: false });

        if (summaryError) {
          setError(summaryError.message);
          setSummaries([]);
        } else {
          setSummaries((data || []) as BehaviorSummary[]);
        }
      }
    }

    setLoading(false);
  }, [isFamily, profileId]);

  useEffect(() => {
    loadSummaries();
  }, [loadSummaries]);

  function formatDate(value?: string | null) {
    if (!value) return "Date unavailable";

    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  if (loading) {
    return (
      <div className="records-card" style={{ padding: 25 }}>
        <RefreshCw size={22} />
        <p>Loading your behavior records...</p>
      </div>
    );
  }

  return (
    <div className="records-card" style={{ padding: 22 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Behavior &amp; Discipline</h1>
          <p style={{ color: "#64748b", margin: "6px 0 0" }}>
            {isFamily
              ? "Approved behavior information for your linked students."
              : `Your approved behavior information${studentName ? `, ${studentName}` : ""}.`}
          </p>
        </div>

        <button
          className="refresh-button"
          onClick={loadSummaries}
          disabled={loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: 14,
          borderRadius: 10,
          background: "#eff6ff",
          color: "#1e40af",
          marginBottom: 20,
        }}
      >
        <ShieldCheck size={22} />
        <div>
          <strong>Private student information</strong>
          <p style={{ margin: "4px 0 0", fontSize: 13 }}>
            Only approved summaries marked visible by school administrators
            are displayed here.
          </p>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: 13,
            borderRadius: 9,
            background: "#fef2f2",
            color: "#b91c1c",
            marginBottom: 16,
          }}
        >
          <AlertCircle size={17} /> {error}
        </div>
      )}

      {!error && summaries.length === 0 && (
        <div
          style={{
            textAlign: "center",
            padding: "35px 15px",
            border: "1px dashed #cbd5e1",
            borderRadius: 12,
          }}
        >
          <CheckCircle2
            size={35}
            style={{ color: "#64748b", marginBottom: 10 }}
          />
          <h2 style={{ margin: "0 0 8px" }}>No visible records</h2>
          <p style={{ color: "#64748b", margin: 0 }}>
            There are currently no approved behavior summaries available to
            display.
          </p>
        </div>
      )}

      {summaries.map((summary, index) => (
        <div
          key={summary.id || summary.referral_id || `${summary.student_id}-${index}`}
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 12,
            padding: 17,
            marginBottom: 14,
          }}
        >
          {isFamily && (
            <div style={{ marginBottom: 10 }}>
              <strong>{summary.student_name || "Linked student"}</strong>
              {summary.student_number && (
                <span style={{ color: "#64748b", marginLeft: 8 }}>
                  #{summary.student_number}
                </span>
              )}
            </div>
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#64748b",
              fontSize: 13,
              marginBottom: 12,
            }}
          >
            <CalendarDays size={15} />
            {formatDate(summary.summary_created_at || summary.created_at)}
          </div>

          <h3 style={{ margin: "0 0 8px" }}>Behavior summary</h3>
          <p style={{ margin: "0 0 16px", lineHeight: 1.6 }}>
            {summary.public_summary}
          </p>

          {summary.consequence_summary && (
            <>
              <h3 style={{ margin: "0 0 8px" }}>Consequence information</h3>
              <p style={{ margin: 0, lineHeight: 1.6 }}>
                {summary.consequence_summary}
              </p>
            </>
          )}
        </div>
      ))}

      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "flex-start",
          color: "#64748b",
          fontSize: 13,
          marginTop: 20,
        }}
      >
        <ClipboardList size={18} />
        <p style={{ margin: 0 }}>
          If you believe information is missing or incorrect, contact the
          Stone Bridge High School administration office.
        </p>
      </div>
    </div>
  );
}
