
"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type CSSProperties } from "react";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck,
  ClipboardList, Megaphone, Settings, LogOut, Menu, X, Mail,
  School, RefreshCw, Plus, Search, Pencil, Trash2, Save, ShieldCheck, Link2,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import StudentPortal from "../components/StudentPortal";
import StaffConnectionForm from "../components/StaffConnectionForm";
import AdminConnectionRequests from "../components/AdminConnectionRequests";
import AdminStaffConnectionRequests from "../components/AdminStaffConnectionRequests";
import EmailCenter from "../components/EmailCenter";
import BehaviorDiscipline from "../components/BehaviorDiscipline";
import CourseEnrollmentManager from "../components/CourseEnrollmentManager";
import CourseAttendanceManager from "../components/CourseAttendanceManager";

type Role = "student" | "family" | "staff" | "admin";
type AccountType = "student" | "staff" | null;

type Profile = {
  id: string;
  username: string | null;
  full_name: string | null;
  role: Role;
  account_type: AccountType;
};

type Section = {
  id: string;
  label: string;
  icon: any;
};

type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "datetime-local" | "textarea" | "select" | "checkbox" | "multi-number";
  required?: boolean;
  options?: { value: string; label: string }[];
  source?: "students" | "courses" | "terms";
};

const adminSections: Section[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "connections", label: "Connection Requests", icon: Link2 },
  { id: "staff", label: "Staff", icon: Users },
  { id: "academics", label: "Courses", icon: BookOpen },
  { id: "enrollments", label: "Course Enrollments", icon: Users },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grade Records", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "behavior", label: "Behavior & Discipline", icon: ShieldCheck },
  { id: "email", label: "Email Center", icon: Mail },
  { id: "settings", label: "School Settings", icon: Settings },
];

const staffSections: Section[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "academics", label: "Courses", icon: BookOpen },
  { id: "enrollments", label: "Course Enrollments", icon: Users },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grade Records", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "behavior", label: "Behavior & Discipline", icon: ShieldCheck },
];

const instructorSections: Section[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "academics", label: "Courses", icon: BookOpen },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grade Records", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "behavior", label: "Behavior & Discipline", icon: ShieldCheck },
];

const tableForSection: Record<string, string> = {
  students: "students",
  staff: "staff",
  academics: "courses",
  grades: "grade_records",
  announcements: "announcements",
  settings: "school_settings",
};

const displayColumns: Record<string, { key: string; label: string }[]> = {
  students: [
    { key: "student_number", label: "Student #" },
    { key: "first_name", label: "First name" },
    { key: "last_name", label: "Last name" },
    { key: "grade_level", label: "Grade" },
    { key: "homeroom", label: "Homeroom" },
    { key: "enrollment_status", label: "Status" },
  ],
  staff: [
    { key: "first_name", label: "First name" },
    { key: "last_name", label: "Last name" },
    { key: "employee_number", label: "Employee #" },
    { key: "job_title", label: "Job title" },
    { key: "department", label: "Department" },
    { key: "employment_status", label: "Status" },
  ],
  academics: [
    { key: "course_code", label: "Course code" },
    { key: "name", label: "Course name" },
    { key: "department", label: "Department" },
    { key: "credits", label: "Credits" },
    { key: "is_active", label: "Active" },
  ],
  attendance: [
    { key: "attendance_date", label: "Date" },
    { key: "student_id", label: "Student ID" },
    { key: "course_id", label: "Course ID" },
    { key: "status", label: "Status" },
    { key: "notes", label: "Notes" },
  ],
  grades: [
    { key: "assignment_name", label: "Assignment" },
    { key: "student_id", label: "Student ID" },
    { key: "course_id", label: "Course ID" },
    { key: "category", label: "Category" },
    { key: "score", label: "Score" },
    { key: "points_possible", label: "Points possible" },
  ],
  announcements: [
    { key: "title", label: "Title" },
    { key: "audience", label: "Audience" },
    { key: "is_published", label: "Published" },
    { key: "published_at", label: "Published date" },
  ],
  settings: [
    { key: "school_name", label: "School name" },
    { key: "school_motto", label: "School motto" },
    { key: "school_year", label: "School year" },
    { key: "timezone", label: "Timezone" },
  ],
};

const fieldsForSection: Record<string, Field[]> = {
  students: [
    { name: "student_number", label: "Student number", required: true },
    { name: "first_name", label: "First name", required: true },
    { name: "last_name", label: "Last name", required: true },
    { name: "preferred_name", label: "Preferred name" },
    { name: "grade_level", label: "Grade level", type: "number", required: true },
    { name: "homeroom", label: "Homeroom" },
    { name: "enrollment_status", label: "Enrollment status", type: "select", options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
      { value: "graduated", label: "Graduated" },
      { value: "withdrawn", label: "Withdrawn" },
    ] },
    { name: "graduation_year", label: "Graduation year", type: "number" },
    { name: "entry_date", label: "Entry date", type: "date" },
  ],
  staff: [
    { name: "first_name", label: "First name", required: true },
    { name: "last_name", label: "Last name", required: true },
    { name: "employee_number", label: "Employee number", required: true },
    { name: "job_title", label: "Job title", required: true },
    { name: "department", label: "Department" },
    { name: "employment_status", label: "Employment status", type: "select", options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
      { value: "on_leave", label: "On leave" },
    ] },
  ],
  academics: [
    { name: "course_code", label: "Course code", required: true },
    { name: "name", label: "Course name", required: true },
    { name: "department", label: "Department" },
    { name: "grade_levels", label: "Grade levels (comma-separated)", type: "multi-number" },
    { name: "credits", label: "Credits", type: "number" },
    { name: "description", label: "Description", type: "textarea" },
    { name: "is_active", label: "Active course", type: "checkbox" },
  ],
  attendance: [
    { name: "student_id", label: "Student", type: "select", source: "students", required: true },
    { name: "course_id", label: "Course", type: "select", source: "courses" },
    { name: "attendance_date", label: "Attendance date", type: "date", required: true },
    { name: "status", label: "Status", type: "select", options: [
      { value: "present", label: "Present" },
      { value: "absent", label: "Absent" },
      { value: "tardy", label: "Tardy" },
      { value: "excused", label: "Excused" },
    ] },
    { name: "notes", label: "Notes", type: "textarea" },
  ],
  grades: [
    { name: "student_id", label: "Student", type: "select", source: "students", required: true },
    { name: "course_id", label: "Course", type: "select", source: "courses", required: true },
    { name: "term_id", label: "Academic term", type: "select", source: "terms" },
    { name: "assignment_name", label: "Assignment name", required: true },
    { name: "category", label: "Category" },
    { name: "score", label: "Score", type: "number", required: true },
    { name: "points_possible", label: "Points possible", type: "number", required: true },
  ],
  announcements: [
    { name: "title", label: "Title", required: true },
    { name: "body", label: "Announcement", type: "textarea", required: true },
    { name: "audience", label: "Audience", type: "select", options: [
      { value: "everyone", label: "Everyone" },
      { value: "students", label: "Students" },
      { value: "staff", label: "Staff" },
      { value: "families", label: "Families" },
    ] },
    { name: "is_published", label: "Publish announcement", type: "checkbox" },
  ],
  settings: [
    { name: "school_name", label: "School name", required: true },
    { name: "school_motto", label: "School motto" },
    { name: "school_year", label: "School year" },
    { name: "timezone", label: "Timezone" },
  ],
};

function nice(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string" && value.includes("T")) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

export default function HomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffJobTitle, setStaffJobTitle] = useState<string | null>(null);
  const [accountType, setAccountType] = useState<AccountType>(null);
  const [accountTypeBusy, setAccountTypeBusy] = useState(false);

  const [activeSection, setActiveSection] = useState("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [records, setRecords] = useState<Record<string, any>[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Record<string, any> | null>(null);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [schoolName, setSchoolName] = useState("Stone Bridge High School");

  const isAdmin = profile?.role === "admin";

  const normalizedJobTitle = (staffJobTitle || "").trim().toLowerCase();

  const isInstructor =
    profile?.role === "staff" &&
    ["instructor", "teacher"].includes(normalizedJobTitle);

  const sections = isAdmin
    ? adminSections
    : isInstructor
      ? instructorSections
      : staffSections;

  const currentSection = sections.find((item) => item.id === activeSection);
  const tableName = tableForSection[activeSection];

  const canManageCurrent =
    isAdmin ||
    (isInstructor &&
      (activeSection === "attendance" || activeSection === "grades"));

  const canDeleteCurrent =
    isAdmin || (isInstructor && activeSection === "grades");

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, full_name, role, account_type")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!data) throw new Error("Your account profile was not found.");

    const nextProfile = data as Profile;

    setProfile(nextProfile);
    setAccountType(nextProfile.account_type ?? null);

    if (nextProfile.role === "staff") {
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("job_title")
        .eq("profile_id", userId)
        .eq("employment_status", "active")
        .eq("account_link_status", "linked")
        .maybeSingle();

      if (staffError) throw staffError;

      setStaffJobTitle(staffRecord?.job_title ?? null);
    } else {
      setStaffJobTitle(null);
    }

    if (data.full_name) setSchoolName("Stone Bridge High School");
  }, []);

  const loadCounts = useCallback(async () => {
    const names = ["students", "staff", "courses", "attendance", "grade_records", "announcements"];
    const results = await Promise.all(
      names.map((name) => supabase.from(name).select("*", { count: "exact", head: true }))
    );
    const next: Record<string, number> = {};
    names.forEach((name, index) => {
      next[name] = results[index].count || 0;
    });
    setCounts(next);
  }, []);

  const loadLookups = useCallback(async () => {
    const [studentResult, courseResult, termResult] = await Promise.all([
      supabase.from("students").select("id, student_number, first_name, last_name, preferred_name").order("last_name"),
      supabase.from("courses").select("id, course_code, name").order("name"),
      supabase.from("academic_terms").select("id, name, is_current").order("starts_on", { ascending: false }),
    ]);
    setStudents(studentResult.data || []);
    setCourses(courseResult.data || []);
    setTerms(termResult.data || []);
  }, []);

  const loadRecords = useCallback(async (section = activeSection) => {
    const table = tableForSection[section];
    if (!table) {
      setRecords([]);
      return;
    }

    let query = supabase.from(table).select("*");

    if (section === "attendance") query = query.order("attendance_date", { ascending: false });
    else if (section === "announcements") query = query.order("created_at", { ascending: false });
    else if (section === "settings") query = query.order("updated_at", { ascending: false });
    else query = query.order("created_at", { ascending: false });

    const { data, error: queryError } = await query.limit(250);
    if (queryError) throw queryError;
    setRecords(data || []);
  }, [activeSection]);

  const refreshAll = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      await Promise.all([loadCounts(), loadLookups()]);
      if (tableForSection[activeSection]) await loadRecords(activeSection);
    } catch (err: any) {
      setError(err.message || "Unable to refresh dashboard.");
    } finally {
      setBusy(false);
    }
  }, [activeSection, loadCounts, loadLookups, loadRecords]);

  useEffect(() => {
    let alive = true;

    async function start() {
      setLoading(true);
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!alive) return;

      if (sessionError) {
        setError(sessionError.message);
        setLoading(false);
        return;
      }

      if (data.session?.user) {
        try {
          await loadProfile(data.session.user.id);
          await Promise.all([loadCounts(), loadLookups()]);
        } catch (err: any) {
          setError(err.message || "Unable to load your account.");
        }
      }

      if (alive) setLoading(false);
    }

    start();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setTimeout(() => {
          loadProfile(session.user.id).catch((err) => setError(err.message));
          loadCounts();
          loadLookups();
        }, 0);
      } else {
        setProfile(null);
        setStaffJobTitle(null);
        setAccountType(null);
      }
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile, loadCounts, loadLookups]);

  useEffect(() => {
    if (profile && tableForSection[activeSection]) {
      loadRecords(activeSection).catch((err) => setError(err.message));
    }
  }, [profile, activeSection, loadRecords]);

  async function signIn() {
    setError("");
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: "https://doodlesis.vercel.app/",
      },
    });
    if (authError) setError(authError.message);
  }

  async function chooseAccountType(type: "student" | "staff") {
    setAccountTypeBusy(true);
    setError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Please sign in again.");
      }

      const response = await fetch("/api/account-type", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ accountType: type }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to select your account type.");
      }

      setAccountType(type);
    } catch (err: any) {
      setError(err.message || "Unable to select your account type.");
    } finally {
      setAccountTypeBusy(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
    setStaffJobTitle(null);
    setAccountType(null);
    setActiveSection("overview");
  }

  function navigate(section: string) {
    if (!sections.some((item) => item.id === section)) return;

    setActiveSection(section);
    setMenuOpen(false);
    setSearch("");
    setError("");
    setSuccess("");
    setShowForm(false);
    setEditing(null);
  }

  function openCreate() {
    if (!canManageCurrent || !tableName) return;

    setEditing(null);
    const initial: Record<string, any> = {};

    (fieldsForSection[activeSection] || []).forEach((field) => {
      if (field.type === "checkbox") initial[field.name] = field.name === "is_active" ? true : false;
      else if (field.name === "attendance_date") initial[field.name] = new Date().toISOString().slice(0, 10);
      else if (field.name === "is_published") initial[field.name] = false;
      else initial[field.name] = "";
    });

    setFormValues(initial);
    setShowForm(true);
  }

  function openEdit(record: Record<string, any>) {
    if (!canManageCurrent) return;

    setEditing(record);
    const values: Record<string, any> = {};

    (fieldsForSection[activeSection] || []).forEach((field) => {
      const value = record[field.name];
      values[field.name] = field.type === "multi-number" && Array.isArray(value)
        ? value.join(", ")
        : value ?? (field.type === "checkbox" ? false : "");
    });

    setFormValues(values);
    setShowForm(true);
  }

  function setField(name: string, value: any) {
    setFormValues((previous) => ({ ...previous, [name]: value }));
  }

  async function saveRecord(event: FormEvent) {
    event.preventDefault();

    if (!tableName || !profile || !canManageCurrent) return;

    setBusy(true);
    setError("");
    setSuccess("");

    const payload: Record<string, any> = {};

    for (const field of fieldsForSection[activeSection] || []) {
      let value = formValues[field.name];

      if (field.type === "multi-number") {
        value = String(value || "")
          .split(",")
          .map((part: string) => Number(part.trim()))
          .filter((number: number) => Number.isFinite(number) && number > 0);
      } else if (field.type === "number") {
        value = value === "" || value === null ? null : Number(value);
      } else if (field.type === "checkbox") {
        value = Boolean(value);
      } else if (typeof value === "string") {
        value = value.trim() === "" ? null : value.trim();
      }

      payload[field.name] = value;
    }

    if (activeSection === "grades") {
      payload.recorded_by = profile.id;
    }

    if (activeSection === "announcements" && payload.is_published && !editing?.published_at) {
      payload.published_at = new Date().toISOString();
      payload.created_by = profile.id;
    }

    try {
      let result;

      if (activeSection === "settings") {
        result = await supabase.from("school_settings").update({
          ...payload,
          updated_at: new Date().toISOString(),
        }).eq("id", 1);
      } else if (editing) {
        result = await supabase.from(tableName).update(payload).eq("id", editing.id);
      } else {
        result = await supabase.from(tableName).insert(payload);
      }

      if (result.error) throw result.error;

      setSuccess(editing ? "Record updated successfully." : "Record added successfully.");
      setShowForm(false);
      setEditing(null);

      await Promise.all([loadRecords(activeSection), loadCounts(), loadLookups()]);
    } catch (err: any) {
      setError(err.message || "Unable to save this record.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecord(record: Record<string, any>) {
    if (!tableName || activeSection === "settings" || !canDeleteCurrent) return;

    const confirmed = window.confirm("Are you sure you want to delete this record? This cannot be undone.");
    if (!confirmed) return;

    setBusy(true);
    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase.from(tableName).delete().eq("id", record.id);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setSuccess("Record deleted.");
      await Promise.all([loadRecords(activeSection), loadCounts(), loadLookups()]);
    }

    setBusy(false);
  }

  const filteredRecords = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return records;

    return records.filter((record) =>
      (displayColumns[activeSection] || [])
        .some(({ key }) => String(record[key] ?? "").toLowerCase().includes(term))
    );
  }, [records, search, activeSection]);

  if (loading) {
    return <main style={centerStyle}><RefreshCw className="spin" /> Loading DoodleSIS...</main>;
  }

  if (!profile) {
    return (
      <main style={loginPageStyle}>
        <div style={loginCardStyle}>
          <div style={logoStyle}><School size={30} /></div>
          <h1>DoodleSIS</h1>
          <p>Stone Bridge High School Student Information System</p>
          {error && <p style={errorStyle}>{error}</p>}
          <button className="primary-button" onClick={signIn}>Continue with Discord</button>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: 18 }}>
            Sign in with your school-approved Discord account.
          </p>
        </div>
      </main>
    );
  }

  if (profile.role === "student" && !accountType) {
    return (
      <main style={loginPageStyle}>
        <section style={{ ...loginCardStyle, maxWidth: 480 }}>
          <div style={logoStyle}><School size={30} /></div>
          <h1>Welcome to DoodleSIS</h1>
          <p>Are you a student or staff?</p>

          {error && <p style={errorStyle}>{error}</p>}

          <div style={{ display: "grid", gap: 12, marginTop: 24 }}>
            <button
              className="primary-button"
              disabled={accountTypeBusy}
              onClick={() => chooseAccountType("student")}
            >
              <GraduationCap size={18} /> I am a Student
            </button>

            <button
              className="refresh-button"
              disabled={accountTypeBusy}
              onClick={() => chooseAccountType("staff")}
            >
              <Users size={18} /> I am Staff
            </button>
          </div>

          {accountTypeBusy && <p style={{ color: "#64748b", marginTop: 14 }}>Saving your selection...</p>}

          <button className="refresh-button" style={{ marginTop: 20 }} onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </section>
      </main>
    );
  }

  if (profile.role === "student" && accountType === "staff") {
    return (
      <div>
        <StaffConnectionForm />
        <div style={{ padding: 16, textAlign: "right" }}>
          <button className="refresh-button" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>
    );
  }

  if (profile.role === "student" && accountType === "student") {
    return (
      <div>
        <StudentPortal profileId={profile.id} />
        <div style={{ padding: 16, textAlign: "right" }}>
          <button className="refresh-button" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>
    );
  }

  if (profile.role === "family") {
    return (
      <main style={{ ...loginPageStyle, background: "#f8fafc" }}>
        <section style={{ ...loginCardStyle, maxWidth: 520 }}>
          <div style={logoStyle}><School size={30} /></div>
          <h1>Family Portal</h1>
          <p>Welcome to Stone Bridge High School. Family accounts do not have access to staff Behavior &amp; Discipline tools.</p>
          <button className="refresh-button" onClick={signOut}><LogOut size={16} /> Sign out</button>
        </section>
      </main>
    );
  }

  const displayName = profile.full_name || profile.username || "School staff";
  const Icon = currentSection?.icon || LayoutDashboard;

  return (
    <div className="sis-shell">
      {menuOpen && <button aria-label="Close menu" className="mobile-overlay" onClick={() => setMenuOpen(false)} />}

      <aside className={`sidebar ${menuOpen ? "menu-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo"><School size={23} /></div>
          <div><strong>DoodleSIS</strong><small>Stone Bridge High</small></div>
          <button className="mobile-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
        </div>

        <div className="sidebar-label">MAIN MENU</div>

        <nav className="sidebar-nav">
          {sections.map((section) => {
            const ItemIcon = section.icon;

            return (
              <button
                key={section.id}
                className={`nav-item ${activeSection === section.id ? "active" : ""}`}
                onClick={() => navigate(section.id)}
              >
                <ItemIcon size={19} />
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{displayName.charAt(0).toUpperCase()}</div>
            <div className="user-info">
              <strong>{displayName}</strong>
              <small>{isAdmin ? "ADMINISTRATOR" : staffJobTitle || profile.role.toUpperCase()}</small>
            </div>
          </div>

          <button className="nav-item logout-item" onClick={signOut}>
            <LogOut size={18} /><span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu-button" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={22} /></button>

          <div className="topbar-heading">
            <span>Stone Bridge High School</span>
            <strong>{currentSection?.label || "Dashboard"}</strong>
          </div>

          <div className="topbar-right">
            <span className="topbar-user">{displayName}</span>
            <button className="refresh-button" onClick={refreshAll} disabled={busy}>
              <RefreshCw size={16} />
            </button>
          </div>
        </header>

        <div className="content-area">
          {error && <div style={errorStyle}>{error}</div>}
          {success && <div style={successStyle}>{success}</div>}

          {activeSection === "overview" && (
            <>
              <div className="welcome-banner">
                <div>
                  <p>WELCOME BACK</p>
                  <h1>{displayName}</h1>
                  <span>Here is what's happening at Stone Bridge High School.</span>
                </div>
                <School size={54} />
              </div>

              <div className="stats-grid">
                {[
                  ["Students", counts.students || 0, GraduationCap],
                  ["Staff", counts.staff || 0, Users],
                  ["Courses", counts.courses || 0, BookOpen],
                  ["Announcements", counts.announcements || 0, Megaphone],
                ].map(([label, value, StatIcon]: any) => (
                  <div className="stat-card" key={label}>
                    <StatIcon size={22} />
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>

              <div className="records-card">
                <h2>Quick access</h2>
                <div className="quick-links">
                  {sections.filter((item) => item.id !== "overview").map((item) => {
                    const QuickIcon = item.icon;
                    return (
                      <button key={item.id} onClick={() => navigate(item.id)}>
                        <QuickIcon size={20} /><span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeSection === "behavior" && (profile.role === "admin" || profile.role === "staff") && (
            <BehaviorDiscipline profileId={profile.id} role={profile.role} />
          )}

          {activeSection === "email" && isAdmin && (
            <EmailCenter profileId={profile.id} />
          )}

          {activeSection === "connections" && isAdmin && (
            <>
              <AdminConnectionRequests />
              <div style={{ marginTop: 32 }}>
                <AdminStaffConnectionRequests />
              </div>
            </>
          )}

          {activeSection === "enrollments" && isAdmin && (
            <CourseEnrollmentManager isAdmin={true} />
          )}

          {activeSection === "attendance" && (isAdmin || isInstructor) && (
            <CourseAttendanceManager profileId={profile.id} isAdmin={isAdmin} />
          )}

          {tableName && (
            <div className="records-card">
              <div className="section-heading">
                <div>
                  <h1>{currentSection?.label}</h1>
                  <p>Manage {currentSection?.label.toLowerCase()} records.</p>
                </div>

                <div className="section-actions">
                  {activeSection !== "settings" && canManageCurrent && (
                    <button className="primary-button" onClick={openCreate}>
                      <Plus size={17} /> Add New
                    </button>
                  )}

                  {activeSection === "settings" && !records.length && (
                    <span style={{ color: "#64748b", fontSize: 13 }}>Settings row not found.</span>
                  )}
                </div>
              </div>

              <div className="table-toolbar">
                <div className="search-box">
                  <Search size={17} />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search records..." />
                </div>
                <span>{filteredRecords.length} records</span>
              </div>

              {showForm && (
                <form onSubmit={saveRecord} className="management-form">
                  <div className="form-heading">
                    <h2>{editing ? "Edit record" : activeSection === "settings" ? "Update school settings" : "Add new record"}</h2>
                    <button type="button" className="icon-button" onClick={() => setShowForm(false)}>
                      <X size={18} />
                    </button>
                  </div>

                  <div className="management-fields">
                    {(fieldsForSection[activeSection] || []).map((field) => (
                      <label key={field.name}>
                        <span>{field.label}{field.required ? " *" : ""}</span>

                        {field.type === "textarea" ? (
                          <textarea
                            required={field.required}
                            value={formValues[field.name] ?? ""}
                            onChange={(e) => setField(field.name, e.target.value)}
                            rows={3}
                          />
                        ) : field.type === "checkbox" ? (
                          <input
                            type="checkbox"
                            checked={Boolean(formValues[field.name])}
                            onChange={(e) => setField(field.name, e.target.checked)}
                          />
                        ) : field.type === "select" ? (
                          <select
                            required={field.required}
                            value={formValues[field.name] ?? ""}
                            onChange={(e) => setField(field.name, e.target.value)}
                          >
                            <option value="">Select {field.label.toLowerCase()}</option>
                            {(field.options || (
                              field.source === "students"
                                ? students.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name} (${s.student_number})` }))
                                : field.source === "courses"
                                  ? courses.map((c) => ({ value: c.id, label: `${c.course_code} — ${c.name}` }))
                                  : field.source === "terms"
                                    ? terms.map((t) => ({ value: t.id, label: `${t.name}${t.is_current ? " (Current)" : ""}` }))
                                    : []
                            )).map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type === "multi-number" ? "text" : field.type || "text"}
                            required={field.required}
                            value={formValues[field.name] ?? ""}
                            onChange={(e) => setField(field.name, e.target.value)}
                            placeholder={field.type === "multi-number" ? "9, 10, 11, 12" : ""}
                          />
                        )}
                      </label>
                    ))}
                  </div>

                  <div className="form-actions">
                    <button type="button" className="refresh-button" onClick={() => setShowForm(false)}>Cancel</button>
                    <button className="primary-button" disabled={busy}>
                      <Save size={16} /> {busy ? "Saving..." : "Save"}
                    </button>
                  </div>
                </form>
              )}

              {filteredRecords.length === 0 ? (
                <div className="empty-state">
                  <ClipboardList size={32} />
                  <p>No records found.</p>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {(displayColumns[activeSection] || []).map((column) => (
                          <th key={column.key}>{column.label}</th>
                        ))}
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRecords.map((record) => (
                        <tr key={record.id}>
                          {(displayColumns[activeSection] || []).map((column) => (
                            <td key={column.key}>{nice(record[column.key])}</td>
                          ))}

                          <td>
                            <div className="row-actions">
                              {canManageCurrent && (
                                <button aria-label="Edit record" onClick={() => openEdit(record)}>
                                  <Pencil size={16} />
                                </button>
                              )}

                              {canDeleteCurrent && activeSection !== "settings" && (
                                <button aria-label="Delete record" onClick={() => deleteRecord(record)}>
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <style jsx global>{`
        .mobile-overlay { display: none; }
        .mobile-close { display: none; }
        .section-heading, .table-toolbar, .form-heading, .form-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .section-heading { margin-bottom: 18px; }
        .section-heading h1 { margin: 0 0 5px; }
        .section-heading p { margin: 0; color: #64748b; }
        .section-actions, .row-actions { display: flex; gap: 8px; align-items: center; }
        .table-toolbar { margin: 14px 0; color: #64748b; font-size: 13px; }
        .search-box { display: flex; align-items: center; gap: 8px; border: 1px solid #dbe2ea; border-radius: 8px; padding: 8px 11px; min-width: min(100%, 280px); }
        .search-box input { border: 0; outline: 0; width: 100%; min-width: 0; }
        .table-scroll { width: 100%; overflow-x: auto; }
        .data-table { width: 100%; border-collapse: collapse; min-width: 650px; }
        .data-table th, .data-table td { text-align: left; padding: 12px 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
        .data-table th { color: #64748b; background: #f8fafc; }
        .row-actions button, .icon-button { border: 1px solid #dbe2ea; background: white; border-radius: 7px; padding: 7px; cursor: pointer; }
        .management-form { border: 1px solid #dbe2ea; border-radius: 12px; padding: 16px; margin: 16px 0; background: #f8fafc; }
        .management-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
        .management-fields label { display: flex; flex-direction: column; gap: 7px; font-size: 13px; font-weight: 600; }
        .management-fields input:not([type=checkbox]), .management-fields select, .management-fields textarea { width: 100%; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: white; color: #1e293b; font: inherit; }
        .management-fields input[type=checkbox] { width: 18px; height: 18px; }
        .empty-state { text-align: center; padding: 35px 15px; color: #64748b; }
        .quick-links { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
        .quick-links button { display: flex; align-items: center; gap: 10px; text-align: left; padding: 14px; border: 1px solid #e2e8f0; border-radius: 9px; background: white; cursor: pointer; }
        .user-card { display: flex; align-items: center; gap: 10px; padding: 12px; }
        .avatar { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 50%; background: #e0e7ff; color: #1e3a8a; font-weight: 700; }
        .user-info { display: flex; flex-direction: column; min-width: 0; }
        .user-info small { color: #94a3b8; }
        @media (max-width: 800px) {
          .sidebar { position: fixed !important; inset: 0 auto 0 0; width: min(290px, 84vw) !important; z-index: 1002; transform: translateX(-105%); transition: transform .22s ease; }
          .sidebar.menu-open { transform: translateX(0); }
          .mobile-overlay { display: block; position: fixed; inset: 0; z-index: 1001; border: 0; background: rgba(15,23,42,.48); }
          .mobile-close { display: inline-flex; margin-left: auto; border: 0; background: transparent; color: inherit; }
          .mobile-menu-button { display: inline-flex !important; }
          .main-area { width: 100% !important; margin-left: 0 !important; }
          .topbar { gap: 10px; }
          .topbar-user { display: none; }
          .content-area { padding: 14px !important; }
          .welcome-banner { gap: 10px; }
          .welcome-banner > svg { display: none; }
        }
      `}</style>
    </div>
  );
}

const centerStyle: CSSProperties = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 12,
  color: "#334155",
};

const loginPageStyle: CSSProperties = {
  minHeight: "100vh",
  display: "grid",
  placeItems: "center",
  padding: 20,
  background: "#f1f5f9",
};

const loginCardStyle: CSSProperties = {
  width: "100%",
  maxWidth: 420,
  background: "#fff",
  borderRadius: 18,
  padding: 32,
  textAlign: "center",
  boxShadow: "0 15px 45px rgba(15,23,42,.08)",
};

const logoStyle: CSSProperties = {
  width: 58,
  height: 58,
  margin: "0 auto 14px",
  display: "grid",
  placeItems: "center",
  borderRadius: 16,
  background: "#172554",
  color: "#fff",
};

const errorStyle: CSSProperties = {
  background: "#fef2f2",
  color: "#b91c1c",
  padding: 12,
  borderRadius: 9,
  marginBottom: 14,
};

const successStyle: CSSProperties = {
  background: "#ecfdf5",
  color: "#047857",
  padding: 12,
  borderRadius: 9,
  marginBottom: 14,
};
