
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileText,
  Plus,
  RefreshCw,
  Shield,
  Users,
} from "lucide-react";
import { supabase } from "../lib/supabase";

type Props = {
  profileId: string;
  role: "admin" | "staff";
};

type Student = {
  id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  preferred_name: string | null;
  grade_level: number | null;
};

type Referral = {
  id: string;
  student_id: string;
  reported_by: string;
  incident_at: string;
  location: string | null;
  course_id: string | null;
  category: string;
  description: string;
  witnesses: string | null;
  immediate_action: string | null;
  recommended_consequence: string | null;
  status: string;
  created_at: string;
};

type Action = {
  id: string;
  referral_id: string | null;
  student_id: string;
  assigned_by: string;
  action_type: string;
  details: string | null;
  starts_at: string | null;
  ends_at: string | null;
  attendance_status: string;
  status: string;
  is_student_visible: boolean;
};

type Summary = {
  id: string;
  referral_id: string;
  student_id: string;
  public_summary: string;
  consequence_summary: string;
  is_visible: boolean;
};

const categories = [
  ["classroom_disruption", "Classroom disruption"],
  ["disrespect", "Disrespect"],
  ["attendance_related", "Attendance-related"],
  ["academic_misconduct", "Academic misconduct"],
  ["technology_misuse", "Technology misuse"],
  ["property_violation", "Property violation"],
  ["safety_violation", "Safety violation"],
  ["bullying_harassment", "Bullying / harassment"],
  ["other", "Other"],
];

const teacherActions = [
  ["verbal_warning", "Verbal warning"],
  ["written_warning", "Written warning"],
  ["teacher_conference", "Teacher conference"],
  ["parent_contact", "Parent / guardian contact"],
  ["after_school_detention", "After-school detention"],
  ["classroom_removal", "Classroom removal"],
  ["office_referral", "Office referral"],
];

const adminActions = [
  ["iss", "In-school suspension (ISS)"],
  ["oss", "Out-of-school suspension (OSS)"],
  ["behavior_contract", "Behavior contract"],
  ["expulsion_recommendation", "Expulsion recommendation"],
];

const referralStatuses = [
  "submitted",
  "under_review",
  "approved",
  "completed",
  "returned",
  "dismissed",
];

function readable(value: string | null | undefined) {
  if (!value) return "—";
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function studentName(student?: Student) {
  if (!student) return "Unknown student";
  return `${student.preferred_name || student.first_name} ${student.last_name}`;
}

function localDateTime(value?: string | null) {
  if (!value) return "Not scheduled";
  return new Date(value).toLocaleString();
}

export default function BehaviorDiscipline({ profileId, role }: Props) {
  const isAdmin = role === "admin";

  const [tab, setTab] = useState("overview");
  const [students, setStudents] = useState<Student[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [selectedReferral, setSelectedReferral] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [studentId, setStudentId] = useState("");
  const [incidentAt, setIncidentAt] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("classroom_disruption");
  const [description, setDescription] = useState("");
  const [witnesses, setWitnesses] = useState("");
  const [immediateAction, setImmediateAction] = useState("");
  const [recommended, setRecommended] = useState("");

  const [actionStudent, setActionStudent] = useState("");
  const [actionReferral, setActionReferral] = useState("");
  const [actionType, setActionType] = useState("verbal_warning");
  const [actionDetails, setActionDetails] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  const [reviewDecision, setReviewDecision] = useState("approved");
  const [reviewNotes, setReviewNotes] = useState("");

  const [noteReferral, setNoteReferral] = useState("");
  const [privateNote, setPrivateNote] = useState("");

  const [summaryReferral, setSummaryReferral] = useState("");
  const [publicSummary, setPublicSummary] = useState("");
  const [consequenceSummary, setConsequenceSummary] = useState("");
  const [summaryVisible, setSummaryVisible] = useState(false);

  const studentMap = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students]
  );

  const selected = referrals.find((item) => item.id === selectedReferral);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const [studentResult, referralResult, actionResult, summaryResult] =
      await Promise.all([
        supabase
          .from("students")
          .select(
            "id, student_number, first_name, last_name, preferred_name, grade_level"
          )
          .order("last_name", { ascending: true }),
        supabase
          .from("behavior_referrals")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase
          .from("behavior_actions")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase
          .from("behavior_student_summaries")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
      ]);

    if (studentResult.error) setError(studentResult.error.message);
    else setStudents(studentResult.data || []);

    if (referralResult.error) setError(referralResult.error.message);
    else setReferrals(referralResult.data || []);

    if (actionResult.error) setError(actionResult.error.message);
    else setActions(actionResult.data || []);

    if (summaryResult.error) setError(summaryResult.error.message);
    else setSummaries(summaryResult.data || []);

    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  async function submitReferral(event: React.FormEvent) {
    event.preventDefault();
    clearMessages();

    if (!studentId || !description.trim()) {
      setError("Select a student and enter an incident description.");
      return;
    }

    setSaving(true);

    const { error: insertError } = await supabase
      .from("behavior_referrals")
      .insert({
        student_id: studentId,
        reported_by: profileId,
        incident_at: incidentAt
          ? new Date(incidentAt).toISOString()
          : new Date().toISOString(),
        location: location.trim() || null,
        category,
        description: description.trim(),
        witnesses: witnesses.trim() || null,
        immediate_action: immediateAction.trim() || null,
        recommended_consequence: recommended || null,
        status: "submitted",
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setSuccess("Behavior referral submitted successfully.");
      setStudentId("");
      setIncidentAt("");
      setLocation("");
      setDescription("");
      setWitnesses("");
      setImmediateAction("");
      setRecommended("");
      await loadData();
      setTab("records");
    }

    setSaving(false);
  }

  async function submitAction(event: React.FormEvent) {
    event.preventDefault();
    clearMessages();

    const actionStudentId =
      actionStudent || selected?.student_id || "";

    if (!actionStudentId || !actionType) {
      setError("Select a student and consequence.");
      return;
    }

    const isDetention = actionType === "after_school_detention";
    const isAdminOnly = adminActions.some(([value]) => value === actionType);

    if (isAdminOnly && !isAdmin) {
      setError("Only administrators can assign this consequence.");
      return;
    }

    if (isDetention && (!startsAt || !endsAt)) {
      setError("After-school detention requires a start and end time.");
      return;
    }

    if (
      isDetention &&
      new Date(endsAt).getTime() <= new Date(startsAt).getTime()
    ) {
      setError("The detention end time must be after the start time.");
      return;
    }

    if (
      (actionType === "iss" || actionType === "oss") &&
      (!actionReferral ||
        referrals.find((item) => item.id === actionReferral)?.status !==
          "approved")
    ) {
      setError("ISS and OSS require an approved behavior referral.");
      return;
    }

    setSaving(true);

    const { error: insertError } = await supabase
      .from("behavior_actions")
      .insert({
        referral_id: actionReferral || selected?.id || null,
        student_id: actionStudentId,
        assigned_by: profileId,
        action_type: actionType,
        details: actionDetails.trim() || null,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
        attendance_status: isDetention ? "not_applicable" : "not_applicable",
        status: isDetention ? "scheduled" : "assigned",
        is_student_visible: true,
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setSuccess("Consequence assigned successfully.");
      setActionDetails("");
      setStartsAt("");
      setEndsAt("");
      setActionReferral("");
      await loadData();
      setTab("actions");
    }

    setSaving(false);
  }

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    clearMessages();

    if (!isAdmin || !selected) {
      setError("Select a referral to review.");
      return;
    }

    setSaving(true);

    const { error: reviewError } = await supabase
      .from("behavior_reviews")
      .insert({
        referral_id: selected.id,
        reviewed_by: profileId,
        decision: reviewDecision,
        decision_notes: reviewNotes.trim() || null,
      });

    if (reviewError) {
      setError(reviewError.message);
      setSaving(false);
      return;
    }

    const { error: updateError } = await supabase
      .from("behavior_referrals")
      .update({
        status: reviewDecision,
        updated_at: new Date().toISOString(),
      })
      .eq("id", selected.id);

    if (updateError) {
      setError(
        "Review was recorded, but the referral status could not be updated: " +
          updateError.message
      );
    } else {
      setSuccess("Administrative review saved.");
      setReviewNotes("");
      await loadData();
    }

    setSaving(false);
  }

  async function submitPrivateNote(event: React.FormEvent) {
    event.preventDefault();
    clearMessages();

    const referral = referrals.find((item) => item.id === noteReferral);

    if (!referral || !privateNote.trim()) {
      setError("Select a referral and enter a note.");
      return;
    }

    setSaving(true);

    const { error: noteError } = await supabase
      .from("behavior_notes")
      .insert({
        referral_id: referral.id,
        student_id: referral.student_id,
        author_id: profileId,
        note: privateNote.trim(),
      });

    if (noteError) {
      setError(noteError.message);
    } else {
      setSuccess("Confidential staff note saved.");
      setPrivateNote("");
      setTab("notes");
    }

    setSaving(false);
  }

  async function submitSummary(event: React.FormEvent) {
    event.preventDefault();
    clearMessages();

    const referral = referrals.find((item) => item.id === summaryReferral);

    if (!isAdmin || !referral || !publicSummary.trim()) {
      setError("Select a referral and enter a student-visible summary.");
      return;
    }

    setSaving(true);

    const payload = {
      referral_id: referral.id,
      student_id: referral.student_id,
      public_summary: publicSummary.trim(),
      consequence_summary: consequenceSummary.trim(),
      is_visible: summaryVisible,
    };

    const { error: summaryError } = await supabase
      .from("behavior_student_summaries")
      .upsert(payload, { onConflict: "referral_id" });

    if (summaryError) {
      setError(summaryError.message);
    } else {
      setSuccess("Student behavior summary saved.");
      setPublicSummary("");
      setConsequenceSummary("");
      setSummaryVisible(false);
      await loadData();
      setTab("profiles");
    }

    setSaving(false);
  }

  async function updateAction(
    action: Action,
    updates: Partial<Action>
  ) {
    clearMessages();

    const { error: updateError } = await supabase
      .from("behavior_actions")
      .update(updates)
      .eq("id", action.id);

    if (updateError) {
      setError(updateError.message);
    } else {
      setSuccess("Action updated.");
      await loadData();
    }
  }

  const studentReferrals = referrals.filter((item) =>
    isAdmin ? true : item.reported_by === profileId
  );

  const detentionActions = actions.filter(
    (item) => item.action_type === "after_school_detention"
  );

  const issOssActions = actions.filter(
    (item) => item.action_type === "iss" || item.action_type === "oss"
  );

  const tabs = [
    ["overview", "Overview"],
    ["new", "New Referral"],
    ["records", "Incident Records"],
    ["actions", "Consequences"],
    ["detention", "After-School Detention"],
    ...(isAdmin
      ? [
          ["reviews", "Administrative Reviews"],
          ["profiles", "Student Behavior Profiles"],
        ]
      : []),
    ["notes", "Confidential Notes"],
  ];

  if (loading) {
    return (
      <div className="records-card" style={{ padding: 30 }}>
        <RefreshCw size={24} />
        <p>Loading Behavior &amp; Discipline...</p>
      </div>
    );
  }

  return (
    <div className="records-card" style={{ padding: 22 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 18,
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Behavior &amp; Discipline</h1>
          <p style={{ margin: "6px 0 0", color: "#718096" }}>
            Student conduct, referrals, consequences, and administrative
            reviews.
          </p>
        </div>

        <button
          className="refresh-button"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div
          className="error-message"
          style={{ padding: 12, marginBottom: 14 }}
        >
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {success && (
        <div
          style={{
            background: "#ecfdf5",
            color: "#047857",
            borderRadius: 9,
            padding: 12,
            marginBottom: 14,
          }}
        >
          <CheckCircle2 size={16} /> {success}
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: 8,
          overflowX: "auto",
          paddingBottom: 12,
          marginBottom: 18,
        }}
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              clearMessages();
              setTab(id);
            }}
            style={{
              border: "1px solid #dce3ed",
              borderRadius: 8,
              padding: "10px 13px",
              whiteSpace: "nowrap",
              cursor: "pointer",
              background: tab === id ? "#172554" : "#fff",
              color: tab === id ? "#fff" : "#334155",
              fontWeight: 600,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
              marginBottom: 22,
            }}
          >
            {[
              ["Total referrals", studentReferrals.length, ClipboardList],
              [
                "Awaiting review",
                studentReferrals.filter((r) =>
                  ["submitted", "under_review"].includes(r.status)
                ).length,
                FileText,
              ],
              ["Detentions", detentionActions.length, CalendarDays],
              ["ISS / OSS", issOssActions.length, Shield],
            ].map(([label, value, Icon]: any) => (
              <div
                key={label}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <Icon size={21} />
                <p style={{ color: "#64748b", margin: "10px 0 4px" }}>
                  {label}
                </p>
                <h2 style={{ margin: 0 }}>{value}</h2>
              </div>
            ))}
          </div>

          <h2>Recent referrals</h2>
          {studentReferrals.slice(0, 5).map((referral) => (
            <div
              key={referral.id}
              style={{
                borderTop: "1px solid #e2e8f0",
                padding: "13px 0",
              }}
            >
              <strong>{studentName(studentMap.get(referral.student_id))}</strong>
              <p style={{ margin: "4px 0", color: "#64748b" }}>
                {readable(referral.category)} · {readable(referral.status)}
              </p>
              <p style={{ margin: 0 }}>{referral.description}</p>
            </div>
          ))}
          {studentReferrals.length === 0 && <p>No referrals yet.</p>}
        </>
      )}

      {tab === "new" && (
        <form onSubmit={submitReferral}>
          <h2>Submit a behavior referral</h2>

          <div style={fieldGrid}>
            <label style={fieldStyle}>
              Student *
              <select
                style={inputStyle}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                required
              >
                <option value="">Select student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {studentName(student)} · {student.student_number}
                  </option>
                ))}
              </select>
            </label>

            <label style={fieldStyle}>
              Incident date and time
              <input
                style={inputStyle}
                type="datetime-local"
                value={incidentAt}
                onChange={(e) => setIncidentAt(e.target.value)}
              />
            </label>

            <label style={fieldStyle}>
              Location
              <input
                style={inputStyle}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Classroom, hallway, cafeteria..."
              />
            </label>

            <label style={fieldStyle}>
              Category *
              <select
                style={inputStyle}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label style={fieldStyle}>
            Incident description *
            <textarea
              style={inputStyle}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              maxLength={10000}
              placeholder="Describe what happened factually."
            />
          </label>

          <label style={fieldStyle}>
            Witnesses
            <textarea
              style={inputStyle}
              rows={2}
              value={witnesses}
              onChange={(e) => setWitnesses(e.target.value)}
            />
          </label>

          <label style={fieldStyle}>
            Immediate action taken
            <textarea
              style={inputStyle}
              rows={2}
              value={immediateAction}
              onChange={(e) => setImmediateAction(e.target.value)}
            />
          </label>

          <label style={fieldStyle}>
            Recommended consequence
            <select
              style={inputStyle}
              value={recommended}
              onChange={(e) => setRecommended(e.target.value)}
            >
              <option value="">No recommendation</option>
              {teacherActions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
              <option value="iss">Recommend ISS (admin approval required)</option>
              <option value="oss">Recommend OSS (admin approval required)</option>
            </select>
          </label>

          <button className="primary-button" disabled={saving}>
            <Plus size={17} /> {saving ? "Submitting..." : "Submit Referral"}
          </button>
        </form>
      )}

      {tab === "records" && (
        <>
          <h2>Incident records</h2>
          {studentReferrals.map((referral) => (
            <div key={referral.id} style={recordStyle}>
              <div style={recordHeader}>
                <div>
                  <strong>
                    {studentName(studentMap.get(referral.student_id))}
                  </strong>
                  <p style={{ color: "#64748b", margin: "4px 0" }}>
                    {readable(referral.category)} ·{" "}
                    {new Date(referral.incident_at).toLocaleString()}
                  </p>
                </div>
                <span style={statusStyle}>{readable(referral.status)}</span>
              </div>
              <p>{referral.description}</p>
              <p style={{ color: "#64748b" }}>
                Location: {referral.location || "Not provided"}
              </p>
              <button
                className="refresh-button"
                onClick={() => {
                  setSelectedReferral(referral.id);
                  setActionReferral(referral.id);
                  setNoteReferral(referral.id);
                  setSummaryReferral(referral.id);
                  setActionStudent(referral.student_id);
                  setTab(isAdmin ? "reviews" : "actions");
                }}
              >
                Open referral
              </button>
            </div>
          ))}
          {studentReferrals.length === 0 && <p>No incident records found.</p>}
        </>
      )}

      {tab === "actions" && (
        <>
          <h2>Assign a consequence</h2>

          <form onSubmit={submitAction}>
            <div style={fieldGrid}>
              <label style={fieldStyle}>
                Student *
                <select
                  style={inputStyle}
                  value={actionStudent}
                  onChange={(e) => setActionStudent(e.target.value)}
                  required
                >
                  <option value="">Select student</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {studentName(student)} · {student.student_number}
                    </option>
                  ))}
                </select>
              </label>

              <label style={fieldStyle}>
                Related referral
                <select
                  style={inputStyle}
                  value={actionReferral}
                  onChange={(e) => {
                    setActionReferral(e.target.value);
                    const referral = referrals.find(
                      (item) => item.id === e.target.value
                    );
                    if (referral) setActionStudent(referral.student_id);
                  }}
                >
                  <option value="">No linked referral</option>
                  {referrals.map((referral) => (
                    <option key={referral.id} value={referral.id}>
                      {studentName(studentMap.get(referral.student_id))} ·{" "}
                      {readable(referral.status)}
                    </option>
                  ))}
                </select>
              </label>

              <label style={fieldStyle}>
                Consequence *
                <select
                  style={inputStyle}
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                >
                  <optgroup label="Teacher-level consequences">
                    {teacherActions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </optgroup>
                  {isAdmin && (
                    <optgroup label="Administrator-only consequences">
                      {adminActions.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>
            </div>

            {actionType === "after_school_detention" && (
              <div style={fieldGrid}>
                <label style={fieldStyle}>
                  Detention starts *
                  <input
                    style={inputStyle}
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    required
                  />
                </label>
                <label style={fieldStyle}>
                  Detention ends *
                  <input
                    style={inputStyle}
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    required
                  />
                </label>
              </div>
            )}

            {(actionType === "iss" || actionType === "oss") && (
              <p style={{ color: "#92400e" }}>
                This consequence can only be assigned to an approved referral.
                Administrator approval is required.
              </p>
            )}

            <label style={fieldStyle}>
              Details
              <textarea
                style={inputStyle}
                rows={3}
                value={actionDetails}
                onChange={(e) => setActionDetails(e.target.value)}
              />
            </label>

            <button className="primary-button" disabled={saving}>
              {saving ? "Saving..." : "Assign Consequence"}
            </button>
          </form>

          <h2 style={{ marginTop: 28 }}>Assigned consequences</h2>
          {actions.map((action) => (
            <div key={action.id} style={recordStyle}>
              <strong>{studentName(studentMap.get(action.student_id))}</strong>
              <p>{readable(action.action_type)}</p>
              <p style={{ color: "#64748b" }}>
                {action.details || "No additional details"}
              </p>
              <p>Status: {readable(action.status)}</p>
              {action.starts_at && (
                <p>Starts: {localDateTime(action.starts_at)}</p>
              )}
              {action.ends_at && (
                <p>Ends: {localDateTime(action.ends_at)}</p>
              )}
              {!isAdmin && action.assigned_by === profileId && (
                <label style={fieldStyle}>
                  Update status
                  <select
                    style={inputStyle}
                    value={action.status}
                    onChange={(e) =>
                      updateAction(action, { status: e.target.value })
                    }
                  >
                    {["assigned", "scheduled", "completed", "missed", "excused", "cancelled"].map(
                      (status) => (
                        <option key={status} value={status}>
                          {readable(status)}
                        </option>
                      )
                    )}
                  </select>
                </label>
              )}
              {isAdmin && (
                <label style={fieldStyle}>
                  Update status
                  <select
                    style={inputStyle}
                    value={action.status}
                    onChange={(e) =>
                      updateAction(action, { status: e.target.value })
                    }
                  >
                    {["assigned", "scheduled", "completed", "missed", "excused", "cancelled"].map(
                      (status) => (
                        <option key={status} value={status}>
                          {readable(status)}
                        </option>
                      )
                    )}
                  </select>
                </label>
              )}
            </div>
          ))}
          {actions.length === 0 && <p>No consequences have been assigned.</p>}
        </>
      )}

      {tab === "detention" && (
        <>
          <h2>After-school detention</h2>
          <p style={{ color: "#64748b" }}>
            Review scheduled detentions and record attendance.
          </p>

          {detentionActions.map((action) => (
            <div key={action.id} style={recordStyle}>
              <strong>{studentName(studentMap.get(action.student_id))}</strong>
              <p>Start: {localDateTime(action.starts_at)}</p>
              <p>End: {localDateTime(action.ends_at)}</p>
              <p>Status: {readable(action.status)}</p>
              <p>Attendance: {readable(action.attendance_status)}</p>

              <div style={fieldGrid}>
                <label style={fieldStyle}>
                  Detention status
                  <select
                    style={inputStyle}
                    value={action.status}
                    onChange={(e) =>
                      updateAction(action, { status: e.target.value })
                    }
                  >
                    {["scheduled", "completed", "missed", "excused", "cancelled"].map(
                      (status) => (
                        <option key={status} value={status}>
                          {readable(status)}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label style={fieldStyle}>
                  Attendance
                  <select
                    style={inputStyle}
                    value={action.attendance_status}
                    onChange={(e) =>
                      updateAction(action, {
                        attendance_status: e.target.value,
                      })
                    }
                  >
                    {["not_applicable", "present", "absent", "excused"].map(
                      (status) => (
                        <option key={status} value={status}>
                          {readable(status)}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>
            </div>
          ))}

          {detentionActions.length === 0 && (
            <p>No after-school detentions are scheduled.</p>
          )}
        </>
      )}

      {tab === "reviews" && isAdmin && (
        <>
          <h2>Administrative reviews</h2>

          <label style={fieldStyle}>
            Select referral
            <select
              style={inputStyle}
              value={selectedReferral}
              onChange={(e) => setSelectedReferral(e.target.value)}
            >
              <option value="">Select referral</option>
              {referrals
                .filter((item) =>
                  ["submitted", "under_review"].includes(item.status)
                )
                .map((referral) => (
                  <option key={referral.id} value={referral.id}>
                    {studentName(studentMap.get(referral.student_id))} ·{" "}
                    {readable(referral.category)}
                  </option>
                ))}
            </select>
          </label>

          {selected && (
            <div style={recordStyle}>
              <strong>
                {studentName(studentMap.get(selected.student_id))}
              </strong>
              <p>{selected.description}</p>
              <p>Recommended: {readable(selected.recommended_consequence)}</p>
              <form onSubmit={submitReview}>
                <label style={fieldStyle}>
                  Decision
                  <select
                    style={inputStyle}
                    value={reviewDecision}
                    onChange={(e) => setReviewDecision(e.target.value)}
                  >
                    <option value="approved">Approve</option>
                    <option value="returned">Return for more information</option>
                    <option value="dismissed">Dismiss</option>
                  </select>
                </label>

                <label style={fieldStyle}>
                  Administrative notes
                  <textarea
                    style={inputStyle}
                    rows={3}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                  />
                </label>

                <button className="primary-button" disabled={saving}>
                  {saving ? "Saving..." : "Save Review"}
                </button>
              </form>
            </div>
          )}

          {!selected && <p>Select a referral to review.</p>}
        </>
      )}

      {tab === "profiles" && isAdmin && (
        <>
          <h2>Student behavior profiles</h2>

          <form onSubmit={submitSummary}>
            <label style={fieldStyle}>
              Related referral
              <select
                style={inputStyle}
                value={summaryReferral}
                onChange={(e) => setSummaryReferral(e.target.value)}
                required
              >
                <option value="">Select referral</option>
                {referrals.map((referral) => (
                  <option key={referral.id} value={referral.id}>
                    {studentName(studentMap.get(referral.student_id))} ·{" "}
                    {readable(referral.category)}
                  </option>
                ))}
              </select>
            </label>

            <label style={fieldStyle}>
              Student-visible summary *
              <textarea
                style={inputStyle}
                rows={3}
                value={publicSummary}
                onChange={(e) => setPublicSummary(e.target.value)}
                required
              />
            </label>

            <label style={fieldStyle}>
              Consequence summary
              <textarea
                style={inputStyle}
                rows={2}
                value={consequenceSummary}
                onChange={(e) => setConsequenceSummary(e.target.value)}
              />
            </label>

            <label style={{ ...fieldStyle, flexDirection: "row", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={summaryVisible}
                onChange={(e) => setSummaryVisible(e.target.checked)}
              />
              Make this summary visible to the student and verified family
            </label>

            <button className="primary-button" disabled={saving}>
              Save Student Summary
            </button>
          </form>

          <h2 style={{ marginTop: 26 }}>Saved summaries</h2>
          {summaries.map((summary) => (
            <div key={summary.id} style={recordStyle}>
              <strong>
                {studentName(studentMap.get(summary.student_id))}
              </strong>
              <p>{summary.public_summary}</p>
              <p>{summary.consequence_summary}</p>
              <p>
                Visibility: {summary.is_visible ? "Visible" : "Hidden"}
              </p>
            </div>
          ))}
        </>
      )}

      {tab === "notes" && (
        <>
          <h2>Confidential staff notes</h2>
          <p style={{ color: "#64748b" }}>
            These notes are not displayed in student or family portals.
          </p>

          <form onSubmit={submitPrivateNote}>
            <label style={fieldStyle}>
              Related referral
              <select
                style={inputStyle}
                value={noteReferral}
                onChange={(e) => setNoteReferral(e.target.value)}
                required
              >
                <option value="">Select referral</option>
                {studentReferrals.map((referral) => (
                  <option key={referral.id} value={referral.id}>
                    {studentName(studentMap.get(referral.student_id))} ·{" "}
                    {readable(referral.category)}
                  </option>
                ))}
              </select>
            </label>

            <label style={fieldStyle}>
              Confidential note
              <textarea
                style={inputStyle}
                rows={4}
                value={privateNote}
                onChange={(e) => setPrivateNote(e.target.value)}
                required
              />
            </label>

            <button className="primary-button" disabled={saving}>
              Save Confidential Note
            </button>
          </form>
        </>
      )}
    </div>
  );
}

const fieldGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 14,
  marginBottom: 14,
};

const fieldStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 7,
  marginBottom: 14,
  fontWeight: 600,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "11px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  background: "#fff",
  color: "#1e293b",
  font: "inherit",
};

const recordStyle: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  padding: 15,
  marginTop: 13,
};

const recordHeader: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 10,
  flexWrap: "wrap",
};

const statusStyle: React.CSSProperties = {
  display: "inline-block",
  borderRadius: 20,
  padding: "5px 10px",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontSize: 12,
  fontWeight: 700,
};
