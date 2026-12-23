"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type CSSProperties } from "react";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck,
  ClipboardList, Megaphone, Settings, LogOut, Menu, X, Mail,
  School, RefreshCw, Plus, Search, Pencil, Trash2, Save, ShieldCheck, Link2,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import StudentPortal from "../components/StudentPortal";
import AdminConnectionRequests from "../components/AdminConnectionRequests";
import EmailCenter from "../components/EmailCenter";
import BehaviorDiscipline from "../components/BehaviorDiscipline";
import BehaviorPortal from "../components/BehaviorPortal";

type Role = "student" | "family" | "staff" | "admin";

type Profile = {
  id: string;
  username: string | null;
  full_name: string | null;
  role: Role;
};

type Section = {
  id: string;
  label: string;
  icon: any;
};

type StaffAccess = {
  job_title: string;
  employment_status: string;
  account_link_status: string;
  assigned_grade_levels: number[] | null;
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
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grade Records", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "behavior", label: "Behavior & Discipline", icon: ShieldCheck },
  { id: "email", label: "Email Center", icon: Mail },
  { id: "settings", label: "School Settings", icon: Settings },
];

const sectionCatalog: Record<string, Section> = {
  overview: { id: "overview", label: "Overview", icon: LayoutDashboard },
  students: { id: "students", label: "Students", icon: GraduationCap },
  staff: { id: "staff", label: "Staff", icon: Users },
  academics: { id: "academics", label: "Courses", icon: BookOpen },
  attendance: { id: "attendance", label: "Attendance", icon: CalendarCheck },
  grades: { id: "grades", label: "Grade Records", icon: ClipboardList },
  announcements: { id: "announcements", label: "Announcements", icon: Megaphone },
  behavior: { id: "behavior", label: "Behavior & Discipline", icon: ShieldCheck },
  email: { id: "email", label: "Email Center", icon: Mail },
  settings: { id: "settings", label: "School Settings", icon: Settings },
  connections: { id: "connections", label: "Connection Requests", icon: Link2 },
  workspace: { id: "workspace", label: "Department Workspace", icon: ClipboardList },
};

const staffDashboardByTitle: Record<string, { label: string; sections: string[]; description: string }> = {
  "deputy superintendent": {
    label: "Deputy Superintendent",
    sections: ["overview", "students", "connections", "staff", "academics", "attendance", "grades", "announcements", "behavior", "email", "settings"],
    description: "Full school-wide oversight and system administration.",
  },
  "building principal": {
    label: "Building Principal",
    sections: ["overview", "students", "staff", "academics", "attendance", "grades", "announcements", "behavior", "settings"],
    description: "School-wide leadership and building operations. School settings are view-only.",
  },
  "vice principal": {
    label: "Vice Principal",
    sections: ["overview", "students", "academics", "attendance", "grades", "announcements", "behavior", "workspace"],
    description: "Student management, attendance oversight, discipline and school operations.",
  },
  "assistant principal": {
    label: "Assistant Principal",
    sections: ["overview", "students", "attendance", "behavior", "announcements", "workspace"],
    description: "Assigned administrative responsibilities and student support.",
  },
  "assistant principals": {
    label: "Assistant Principal",
    sections: ["overview", "students", "attendance", "behavior", "announcements", "workspace"],
    description: "Assigned administrative responsibilities and student support.",
  },
  "office of deans": {
    label: "Office of Deans",
    sections: ["overview", "students", "behavior", "workspace"],
    description: "Student conduct, referrals, discipline actions and behavior reviews.",
  },
  "lead counselor": {
    label: "Lead Counselor",
    sections: ["overview", "students", "grades", "attendance", "announcements", "workspace"],
    description: "Counseling department oversight and student academic support.",
  },
  "9th & 10th grade counselor": {
    label: "9th & 10th Grade Counselor",
    sections: ["overview", "students", "grades", "attendance", "workspace"],
    description: "Counseling access for assigned 9th and 10th grade students.",
  },
  "9th & 10th counselor": {
    label: "9th & 10th Grade Counselor",
    sections: ["overview", "students", "grades", "attendance", "workspace"],
    description: "Counseling access for assigned 9th and 10th grade students.",
  },
  "11th & 12th grade counselor": {
    label: "11th & 12th Grade Counselor",
    sections: ["overview", "students", "grades", "attendance", "workspace"],
    description: "Counseling access for assigned 11th and 12th grade students.",
  },
  "11th & 12th counselor": {
    label: "11th & 12th Grade Counselor",
    sections: ["overview", "students", "grades", "attendance", "workspace"],
    description: "Counseling access for assigned 11th and 12th grade students.",
  },
  "guidance counselor": {
    label: "Guidance Counselor",
    sections: ["overview", "students", "grades", "attendance", "workspace"],
    description: "Student guidance and permitted academic records.",
  },
  "lead sro": {
    label: "Lead SRO",
    sections: ["overview", "behavior", "workspace"],
    description: "School safety oversight and SRO team workspace.",
  },
  "sro": {
    label: "SRO",
    sections: ["overview", "behavior", "workspace"],
    description: "School safety reporting and permitted behavior records.",
  },
  "school nurse": {
    label: "School Nurse",
    sections: ["overview", "workspace"],
    description: "Health services workspace. Health-record tools are not connected yet.",
  },
  "health services staff": {
    label: "Health Services Staff",
    sections: ["overview", "workspace"],
    description: "Health services operations workspace. Health-record tools are not connected yet.",
  },
  "instructor": {
    label: "Instructor",
    sections: ["overview", "students", "academics", "attendance", "grades", "announcements"],
    description: "Assigned classes, attendance, student information and grade entry.",
  },
  "teacher": {
    label: "Instructor",
    sections: ["overview", "students", "academics", "attendance", "grades", "announcements"],
    description: "Assigned classes, attendance, student information and grade entry.",
  },
  "substitute instructor": {
    label: "Substitute Instructor",
    sections: ["overview", "students", "academics", "attendance", "announcements"],
    description: "Limited access to assigned classes and attendance.",
  },
  "activities coordinator": {
    label: "Activities Coordinator",
    sections: ["overview", "workspace"],
    description: "Activities and events workspace. Event-management tools are not connected yet.",
  },
  "athletics coordinator": {
    label: "Athletics Coordinator",
    sections: ["overview", "workspace"],
    description: "Athletics department workspace. Athletics-management tools are not connected yet.",
  },
  "club advisor": {
    label: "Club Advisor",
    sections: ["overview", "workspace"],
    description: "Assigned club workspace. Club-management tools are not connected yet.",
  },
  "coach": {
    label: "Coach",
    sections: ["overview", "workspace"],
    description: "Athletics and team workspace. Team-management tools are not connected yet.",
  },
  "bus driver": {
    label: "Bus Driver",
    sections: ["overview", "workspace"],
    description: "Transportation workspace. Transportation tools are not connected yet.",
  },
  "maintenance": {
    label: "Maintenance Staff",
    sections: ["overview", "workspace"],
    description: "Facilities operations workspace. Maintenance-request tools are not connected yet.",
  },
  "maintenance staff": {
    label: "Maintenance Staff",
    sections: ["overview", "workspace"],
    description: "Facilities operations workspace. Maintenance-request tools are not connected yet.",
  },
  "cafeteria": {
    label: "Cafeteria Staff",
    sections: ["overview", "workspace"],
    description: "Cafeteria operations workspace. Meal and service tools are not connected yet.",
  },
  "cafeteria staff": {
    label: "Cafeteria Staff",
    sections: ["overview", "workspace"],
    description: "Cafeteria operations workspace. Meal and service tools are not connected yet.",
  },
};

const fieldDefinitions: Record<string, Field[]> = {
  students: [
    { name: "student_number", label: "Student number", required: true },
    { name: "first_name", label: "First name", required: true },
    { name: "last_name", label: "Last name", required: true },
    { name: "preferred_name", label: "Preferred name" },
    { name: "grade_level", label: "Grade level", type: "number", required: true },
    { name: "homeroom", label: "Homeroom" },
    {
      name: "enrollment_status",
      label: "Enrollment status",
      type: "select",
      options: [
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
        { value: "graduated", label: "Graduated" },
        { value: "withdrawn", label: "Withdrawn" },
      ],
    },
    { name: "graduation_year", label: "Graduation year", type: "number" },
    { name: "entry_date", label: "Entry date", type: "date" },
  ],
  staff: [
    { name: "employee_number", label: "Employee number", required: true },
    { name: "job_title", label: "Job title", required: true },
    { name: "department", label: "Department" },
    {
      name: "employment_status",
      label: "Employment status",
      type: "select",
      options: [
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
        { value: "on_leave", label: "On leave" },
      ],
    },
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
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [
        { value: "present", label: "Present" },
        { value: "absent", label: "Absent" },
        { value: "tardy", label: "Tardy" },
        { value: "excused", label: "Excused" },
      ],
    },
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
    {
      name: "audience",
      label: "Audience",
      type: "select",
      options: [
        { value: "everyone", label: "Everyone" },
        { value: "students", label: "Students" },
        { value: "staff", label: "Staff" },
        { value: "families", label: "Families" },
      ],
    },
    { name: "is_published", label: "Publish announcement", type: "checkbox" },
  ],
  settings: [
    { name: "school_name", label: "School name", required: true },
    { name: "school_motto", label: "School motto" },
    { name: "school_year", label: "School year" },
    { name: "timezone", label: "Timezone" },
  ],
};

const tableBySection: Record<string, string> = {
  students: "students",
  staff: "staff",
  academics: "courses",
  attendance: "attendance",
  grades: "grade_records",
  announcements: "announcements",
  settings: "school_settings",
};

const titleCase = (value: string) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

const normalizeTitle = (value: string | null | undefined) =>
  (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

const formatValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
};

const styles: Record<string, CSSProperties> = {
  app: {
    minHeight: "100vh",
    display: "flex",
    background: "#f5f7fb",
    color: "#172033",
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
  },
  sidebar: {
    width: 260,
    background: "#111827",
    color: "#fff",
    display: "flex",
    flexDirection: "column",
    padding: 18,
    flexShrink: 0,
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 6px 22px",
    fontWeight: 800,
    fontSize: 19,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    background: "#f97316",
    display: "grid",
    placeItems: "center",
    color: "#111827",
  },
  nav: {
    display: "grid",
    gap: 5,
    flex: 1,
    alignContent: "start",
  },
  navButton: {
    display: "flex",
    alignItems: "center",
    gap: 11,
    width: "100%",
    border: 0,
    borderRadius: 10,
    background: "transparent",
    color: "#cbd5e1",
    padding: "11px 12px",
    cursor: "pointer",
    textAlign: "left",
    fontSize: 14,
    fontWeight: 600,
  },
  navButtonActive: {
    background: "#f97316",
    color: "#111827",
  },
  sidebarFooter: {
    borderTop: "1px solid #334155",
    paddingTop: 14,
    marginTop: 16,
  },
  main: {
    flex: 1,
    minWidth: 0,
    padding: "26px clamp(16px, 3vw, 38px)",
  },
  topbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 14,
    marginBottom: 24,
  },
  heading: {
    fontSize: 26,
    fontWeight: 800,
    margin: 0,
    color: "#111827",
  },
  subheading: {
    color: "#64748b",
    fontSize: 14,
    marginTop: 6,
  },
  card: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: 16,
    padding: 20,
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  statValue: {
    fontSize: 30,
    fontWeight: 800,
    marginTop: 8,
  },
  statLabel: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: 600,
  },
  toolbar: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  button: {
    border: 0,
    borderRadius: 10,
    background: "#f97316",
    color: "#111827",
    padding: "10px 14px",
    fontWeight: 750,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
  },
  secondaryButton: {
    border: "1px solid #cbd5e1",
    borderRadius: 10,
    background: "#fff",
    color: "#334155",
    padding: "9px 12px",
    fontWeight: 650,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: 7,
  },
  input: {
    width: "100%",
    border: "1px solid #cbd5e1",
    borderRadius: 9,
    padding: "10px 11px",
    background: "#fff",
    color: "#0f172a",
    font: "inherit",
    boxSizing: "border-box",
  },
  label: {
    display: "grid",
    gap: 6,
    color: "#475569",
    fontSize: 13,
    fontWeight: 650,
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 13,
  },
  tableWrap: {
    overflowX: "auto",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 650,
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: "12px 13px",
    background: "#f8fafc",
    color: "#475569",
    borderBottom: "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "12px 13px",
    borderBottom: "1px solid #eef2f7",
    color: "#334155",
    verticalAlign: "top",
  },
  muted: {
    color: "#64748b",
    fontSize: 13,
  },
  error: {
    color: "#b91c1c",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    padding: "10px 12px",
    borderRadius: 10,
    fontSize: 13,
  },
  success: {
    color: "#166534",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    padding: "10px 12px",
    borderRadius: 10,
    fontSize: 13,
  },
  mobileMenu: {
    display: "none",
  },
};

export default function HomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffAccess, setStaffAccess] = useState<StaffAccess | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [counts, setCounts] = useState({
    students: 0,
    staff: 0,
    courses: 0,
    attendance: 0,
    grades: 0,
  });

  const [rowsForSelect, setRowsForSelect] = useState<{
    students: { id: string; label: string }[];
    courses: { id: string; label: string }[];
    terms: { id: string; label: string }[];
  }>({ students: [], courses: [], terms: [] });

  const normalizedRole = String(profile?.role ?? "").trim().toLowerCase();
  const isAdmin =
    normalizedRole === "admin" ||
    normalizedRole === "administrator";

  const isDeputySuperintendent =
    profile?.role === "staff" &&
    normalizeTitle(staffAccess?.job_title) === "deputy superintendent";

  const isPrincipal =
    profile?.role === "staff" &&
    normalizeTitle(staffAccess?.job_title) === "building principal";

  const isInstructor =
    profile?.role === "staff" &&
    ["instructor", "teacher"].includes(normalizeTitle(staffAccess?.job_title));

  const isSubstitute =
    profile?.role === "staff" &&
    normalizeTitle(staffAccess?.job_title) === "substitute instructor";

  const staffDashboard = useMemo(() => {
    if (
      !staffAccess ||
      staffAccess.employment_status !== "active" ||
      staffAccess.account_link_status !== "linked"
    ) {
      return null;
    }

    return staffDashboardByTitle[normalizeTitle(staffAccess.job_title)] ?? null;
  }, [staffAccess]);

  const canManageSettings = isAdmin || isDeputySuperintendent;

  const visibleSections = useMemo(() => {
    if (isAdmin) return adminSections;

    if (profile?.role === "staff") {
      if (!staffDashboard) return [];

      return staffDashboard.sections
        .map((id) => sectionCatalog[id])
        .filter(Boolean)
        .filter((section) =>
          section.id !== "settings" || canManageSettings || isPrincipal
        );
    }

    return [];
  }, [isAdmin, profile?.role, staffDashboard, canManageSettings, isPrincipal]);

  const activeTitle = useMemo(
    () =>
      visibleSections.find((section) => section.id === activeSection)?.label ??
      "Overview",
    [visibleSections, activeSection]
  );

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      setProfile(null);
      setStaffAccess(null);
      setLoading(false);
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, full_name, role")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (profileError || !profileData) {
      setError(profileError?.message ?? "Your profile could not be loaded.");
      setProfile(null);
      setStaffAccess(null);
      setLoading(false);
      return;
    }

    const nextProfile = profileData as Profile;
    setProfile(nextProfile);

    if (nextProfile.role === "staff") {
      const { data: staffData, error: staffError } = await supabase
        .from("staff")
        .select("job_title, employment_status, account_link_status, assigned_grade_levels")
        .eq("profile_id", authData.user.id)
        .maybeSingle();

      if (staffError) {
        setError(staffError.message);
        setStaffAccess(null);
      } else {
        setStaffAccess(staffData as StaffAccess | null);
      }
    } else {
      setStaffAccess(null);
    }

    setLoading(false);
  }, []);

  const loadCounts = useCallback(async () => {
    if (!profile || !(isAdmin || isDeputySuperintendent || isPrincipal)) return;

    const tables = [
      "students",
      "staff",
      "courses",
      "attendance",
      "grade_records",
    ] as const;

    const results = await Promise.all(
      tables.map((table) =>
        supabase.from(table).select("*", { count: "exact", head: true })
      )
    );

    setCounts({
      students: results[0].count ?? 0,
      staff: results[1].count ?? 0,
      courses: results[2].count ?? 0,
      attendance: results[3].count ?? 0,
      grades: results[4].count ?? 0,
    });
  }, [profile, isAdmin, isDeputySuperintendent, isPrincipal]);

  const loadRows = useCallback(async (section: string) => {
    const table = tableBySection[section];

    if (!table) {
      setRows([]);
      return;
    }

    setLoadingRows(true);
    setError("");

    let query = supabase
      .from(table)
      .select("*")
      .limit(250)
      .order("created_at", { ascending: false });

    if (section === "settings") {
      query = supabase.from(table).select("*").limit(20);
    }

    if (section === "academics") {
      query = supabase
        .from(table)
        .select("*")
        .order("course_code", { ascending: true })
        .limit(250);
    }

    if (section === "attendance") {
      query = supabase
        .from(table)
        .select("*")
        .order("attendance_date", { ascending: false })
        .limit(250);
    }

    if (section === "grades") {
      query = supabase
        .from(table)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(250);
    }

    const { data, error: queryError } = await query;

    if (queryError) {
      setError(queryError.message);
      setRows([]);
    } else {
      setRows((data ?? []) as Record<string, any>[]);
    }

    setLoadingRows(false);
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (profile && (isAdmin || isDeputySuperintendent || isPrincipal)) {
      void loadCounts();
    }
  }, [profile, isAdmin, isDeputySuperintendent, isPrincipal, loadCounts]);

  useEffect(() => {
    if (visibleSections.some((section) => section.id === activeSection)) {
      void loadRows(activeSection);
    } else if (activeSection !== "overview") {
      setActiveSection("overview");
    }
  }, [activeSection, visibleSections, loadRows]);

  useEffect(() => {
    setSearch("");
    setFormOpen(false);
    setEditingId(null);
    setFormValues({});
    setError("");
    setSuccess("");
  }, [activeSection]);

  const openCreate = () => {
    setEditingId(null);
    setFormValues({});
    setFormOpen(true);
    setError("");
    setSuccess("");
  };

  const openEdit = (row: Record<string, any>) => {
    setEditingId(String(row.id));
    setFormValues({ ...row });
    setFormOpen(true);
    setError("");
    setSuccess("");
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormValues({});
  };

  const updateFormValue = (name: string, value: any) => {
    setFormValues((current) => ({ ...current, [name]: value }));
  };

  const saveRow = async (event: FormEvent) => {
    event.preventDefault();

    const table = tableBySection[activeSection];
    if (!table) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = { ...formValues };

    delete payload.id;
    delete payload.created_at;
    delete payload.updated_at;

    if (activeSection === "attendance" && !payload.recorded_by) {
      payload.recorded_by = profile?.id;
    }

    if (activeSection === "grades" && !payload.recorded_by) {
      payload.recorded_by = profile?.id;
    }

    let result;

    if (editingId) {
      result = await supabase.from(table).update(payload).eq("id", editingId);
    } else {
      result = await supabase.from(table).insert(payload);
    }

    if (result.error) {
      setError(result.error.message);
    } else {
      setSuccess(
        editingId
          ? "Record updated successfully."
          : "Record created successfully."
      );

      closeForm();
      await loadRows(activeSection);
      await loadCounts();
    }

    setSaving(false);
  };

  const deleteRow = async (rowId: string) => {
    if (!window.confirm("Are you sure you want to delete this record?")) return;

    const table = tableBySection[activeSection];
    if (!table) return;

    const { error: deleteError } = await supabase
      .from(table)
      .delete()
      .eq("id", rowId);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setSuccess("Record deleted successfully.");
      await loadRows(activeSection);
      await loadCounts();
    }
  };

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return rows;

    return rows.filter((row) =>
      Object.values(row).some((value) =>
        formatValue(value).toLowerCase().includes(term)
      )
    );
  }, [rows, search]);

  const canEditSection = (section: string) => {
    if (isAdmin || isDeputySuperintendent) return true;
    if (isPrincipal) return section !== "settings";
    if (section === "attendance") return isInstructor || isSubstitute;
    if (section === "grades") return isInstructor;
    if (section === "behavior") return false;
    return false;
  };

  const renderField = (field: Field) => {
    const value = formValues[field.name] ?? "";

    if (field.type === "checkbox") {
      return (
        <label
          key={field.name}
          style={{
            ...styles.label,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) =>
              updateFormValue(field.name, event.target.checked)
            }
          />
          {field.label}
        </label>
      );
    }

    if (field.type === "select" && field.options) {
      return (
        <label key={field.name} style={styles.label}>
          {field.label}
          <select
            style={styles.input}
            value={String(value)}
            required={field.required}
            onChange={(event) =>
              updateFormValue(field.name, event.target.value)
            }
          >
            <option value="">Select...</option>
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (field.type === "select" && field.source) {
      const sourceRows =
        field.source === "students"
          ? rowsForSelect.students
          : field.source === "courses"
            ? rowsForSelect.courses
            : rowsForSelect.terms;

      return (
        <label key={field.name} style={styles.label}>
          {field.label}
          <select
            style={styles.input}
            value={String(value)}
            required={field.required}
            onChange={(event) =>
              updateFormValue(field.name, event.target.value)
            }
          >
            <option value="">Select...</option>
            {sourceRows.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (field.type === "textarea") {
      return (
        <label key={field.name} style={styles.label}>
          {field.label}
          <textarea
            style={{
              ...styles.input,
              minHeight: 90,
              resize: "vertical",
            }}
            value={String(value)}
            required={field.required}
            onChange={(event) =>
              updateFormValue(field.name, event.target.value)
            }
          />
        </label>
      );
    }

    if (field.type === "multi-number") {
      return (
        <label key={field.name} style={styles.label}>
          {field.label}
          <input
            style={styles.input}
            value={Array.isArray(value) ? value.join(", ") : String(value)}
            onChange={(event) =>
              updateFormValue(
                field.name,
                event.target.value
                  .split(",")
                  .map((item) => Number(item.trim()))
                  .filter(Number.isFinite)
              )
            }
          />
        </label>
      );
    }

    return (
      <label key={field.name} style={styles.label}>
        {field.label}
        <input
          style={styles.input}
          type={field.type ?? "text"}
          value={String(value)}
          required={field.required}
          onChange={(event) =>
            updateFormValue(
              field.name,
              field.type === "number"
                ? Number(event.target.value)
                : event.target.value
            )
          }
        />
      </label>
    );
  };

  const loadSelectOptions = useCallback(async () => {
    const [studentsResult, coursesResult, termsResult] = await Promise.all([
      supabase
        .from("students")
        .select("id, student_number, first_name, last_name")
        .order("student_number"),
      supabase
        .from("courses")
        .select("id, course_code, name")
        .order("course_code"),
      supabase
        .from("academic_terms")
        .select("id, name")
        .order("name"),
    ]);

    setRowsForSelect({
      students: (studentsResult.data ?? []).map((item: any) => ({
        id: item.id,
        label: `${item.student_number} - ${item.first_name} ${item.last_name}`,
      })),
      courses: (coursesResult.data ?? []).map((item: any) => ({
        id: item.id,
        label: `${item.course_code} - ${item.name}`,
      })),
      terms: (termsResult.data ?? []).map((item: any) => ({
        id: item.id,
        label: item.name,
      })),
    });
  }, []);

  useEffect(() => {
    if (formOpen) void loadSelectOptions();
  }, [formOpen, loadSelectOptions]);

  const renderOverview = () => {
    const isLeadership = isAdmin || isDeputySuperintendent || isPrincipal;

    return (
      <div style={{ display: "grid", gap: 18 }}>
        <div style={styles.card}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginBottom: 8,
            }}
          >
            <div style={styles.brandMark}>
              <School size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 20 }}>
                Stone Bridge High School
              </h2>
              <p style={{ ...styles.muted, margin: "4px 0 0" }}>
                {isAdmin
                  ? "System administrator dashboard"
                  : staffDashboard?.label ?? "School dashboard"}
              </p>
            </div>
          </div>

          <p style={styles.muted}>
            {isAdmin
              ? "Manage school records, staff, academics and platform settings."
              : staffDashboard?.description ?? "Welcome to DoodleSIS."}
          </p>
        </div>

        {isLeadership && (
          <div style={styles.grid}>
            {[
              ["Students", counts.students],
              ["Staff", counts.staff],
              ["Courses", counts.courses],
              ["Attendance Records", counts.attendance],
              ["Grade Records", counts.grades],
            ].map(([label, value]) => (
              <div key={String(label)} style={styles.card}>
                <div style={styles.statLabel}>{label}</div>
                <div style={styles.statValue}>{value}</div>
              </div>
            ))}
          </div>
        )}

        {profile?.role === "staff" && (
          <div style={styles.card}>
            <h3 style={{ marginTop: 0 }}>Your staff dashboard</h3>
            <p style={styles.muted}>
              Your available sections are based on your linked, active staff
              job title. Contact school administration if your dashboard
              access looks incorrect.
            </p>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              {visibleSections
                .filter((section) => section.id !== "overview")
                .map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    style={styles.secondaryButton}
                    onClick={() => setActiveSection(section.id)}
                  >
                    <section.icon size={15} />
                    {section.label}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderWorkspace = () => (
    <div style={styles.card}>
      <h2 style={{ marginTop: 0 }}>Department Workspace</h2>
      <p style={styles.muted}>{staffDashboard?.description}</p>
      <div
        style={{
          border: "1px dashed #cbd5e1",
          borderRadius: 12,
          padding: 18,
        }}
      >
        <strong>Department tools are being prepared.</strong>
        <p style={styles.muted}>
          This workspace is reserved for your department. Its dedicated
          records and tools will be connected when the relevant module is
          added to DoodleSIS.
        </p>
      </div>
    </div>
  );

  const renderConnections = () => <AdminConnectionRequests />;

  const renderBehavior = () => {
    if (!profile) return null;

    return (
      <BehaviorDiscipline
        profileId={profile.id}
        role={isAdmin || isDeputySuperintendent ? "admin" : "staff"}
      />
    );
  };

  const renderTableSection = () => {
    const fields = fieldDefinitions[activeSection] ?? [];
    const canEdit = canEditSection(activeSection);

    return (
      <div style={styles.card}>
        <div style={styles.toolbar}>
          <div>
            <h2 style={{ margin: 0 }}>{activeTitle}</h2>
            <p style={{ ...styles.muted, margin: "5px 0 0" }}>
              {filteredRows.length} record(s)
            </p>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <input
              style={{ ...styles.input, width: 220 }}
              placeholder="Search records..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <button
              type="button"
              style={styles.secondaryButton}
              onClick={() => loadRows(activeSection)}
            >
              <RefreshCw size={15} /> Refresh
            </button>

            {canEdit && (
              <button
                type="button"
                style={styles.button}
                onClick={openCreate}
              >
                <Plus size={16} /> Add record
              </button>
            )}
          </div>
        </div>

        {error && (
          <div style={{ ...styles.error, marginBottom: 12 }}>{error}</div>
        )}

        {success && (
          <div style={{ ...styles.success, marginBottom: 12 }}>{success}</div>
        )}

        {formOpen && canEdit && (
          <form
            onSubmit={saveRow}
            style={{
              ...styles.card,
              marginBottom: 16,
              background: "#f8fafc",
            }}
          >
            <div style={styles.toolbar}>
              <h3 style={{ margin: 0 }}>
                {editingId ? "Edit record" : "New record"}
              </h3>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={closeForm}
              >
                <X size={15} /> Cancel
              </button>
            </div>

            <div style={styles.formGrid}>{fields.map(renderField)}</div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: 16,
              }}
            >
              <button
                type="submit"
                style={styles.button}
                disabled={saving}
              >
                <Save size={15} />
                {saving ? "Saving..." : "Save record"}
              </button>
            </div>
          </form>
        )}

        {loadingRows ? (
          <p style={styles.muted}>Loading records...</p>
        ) : filteredRows.length === 0 ? (
          <p style={styles.muted}>No records found.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {Object.keys(filteredRows[0])
                    .filter((key) => key !== "profile_id")
                    .map((key) => (
                      <th key={key} style={styles.th}>
                        {titleCase(key)}
                      </th>
                    ))}
                  {canEdit && <th style={styles.th}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    {Object.entries(row)
                      .filter(([key]) => key !== "profile_id")
                      .map(([key, value]) => (
                        <td key={key} style={styles.td}>
                          {formatValue(value)}
                        </td>
                      ))}
                    {canEdit && (
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            style={styles.secondaryButton}
                            onClick={() => openEdit(row)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            style={styles.secondaryButton}
                            onClick={() => deleteRow(String(row.id))}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const signInWithDiscord = async () => {
    setError("");

    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: "https://doodlesis.vercel.app/",
      },
    });

    if (signInError) {
      setError(signInError.message);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setStaffAccess(null);
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f5f7fb",
        }}
      >
        <p style={{ color: "#64748b", fontWeight: 650 }}>
          Loading DoodleSIS...
        </p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 20,
          background: "#f5f7fb",
          fontFamily: "Inter, Arial, sans-serif",
        }}
      >
        <div
          style={{
            ...styles.card,
            maxWidth: 440,
            width: "100%",
            textAlign: "center",
          }}
        >
          <div style={{ ...styles.brandMark, margin: "0 auto 18px" }}>
            <School size={22} />
          </div>

          <h1 style={{ margin: "0 0 10px" }}>Welcome to DoodleSIS</h1>

          <p style={styles.muted}>
            Sign in with your Discord school account to access your
            student, family, or staff portal.
          </p>

          {error && (
            <div style={{ ...styles.error, marginTop: 16 }}>{error}</div>
          )}

          <button
            type="button"
            style={{
              ...styles.button,
              width: "100%",
              justifyContent: "center",
              marginTop: 20,
            }}
            onClick={signInWithDiscord}
          >
            Sign in with Discord
          </button>
        </div>
      </div>
    );
  }

  if (profile.role === "student" || profile.role === "family") {
    return <StudentPortal profileId={profile.id} />;
  }

  if (profile.role === "staff" && !staffDashboard) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 20,
          background: "#f5f7fb",
        }}
      >
        <div style={{ ...styles.card, maxWidth: 520, width: "100%" }}>
          <h2>Staff access unavailable</h2>
          <p style={styles.muted}>
            Your staff account must be linked to an active staff record with
            a recognized job title. Please contact school administration.
          </p>
          <button type="button" style={styles.button} onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>
    );
  }

  const navSections = isAdmin ? adminSections : visibleSections;

  return (
    <div style={styles.app}>
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 19,
            border: 0,
            background: "rgba(15, 23, 42, 0.5)",
          }}
        />
      )}

      <aside
        style={{
          ...styles.sidebar,
          position: "fixed",
          inset: "0 auto 0 0",
          zIndex: 20,
          transform: mobileNavOpen ? "translateX(0)" : undefined,
          transition: "transform 180ms ease",
          height: "100vh",
          boxSizing: "border-box",
        }}
        className="doodlesis-sidebar"
      >
        <div style={styles.brand}>
          <div style={styles.brandMark}>
            <School size={20} />
          </div>
          <span>DoodleSIS</span>
        </div>

        <nav style={styles.nav}>
          {navSections.map((section) => (
            <button
              key={section.id}
              type="button"
              style={{
                ...styles.navButton,
                ...(activeSection === section.id
                  ? styles.navButtonActive
                  : {}),
              }}
              onClick={() => {
                setActiveSection(section.id);
                setMobileNavOpen(false);
              }}
            >
              <section.icon size={17} />
              {section.label}
            </button>
          ))}
        </nav>

        <div style={styles.sidebarFooter}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 3,
            }}
          >
            {profile.full_name ?? profile.username ?? "DoodleSIS User"}
          </div>

          <div
            style={{
              color: "#94a3b8",
              fontSize: 11,
              marginBottom: 12,
            }}
          >
            {isAdmin
              ? "System Administrator"
              : staffDashboard?.label ?? "Staff"}
          </div>

          <button
            type="button"
            style={{ ...styles.navButton, paddingLeft: 0 }}
            onClick={signOut}
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <main style={{ ...styles.main, marginLeft: 260 }}>
        <div style={styles.topbar}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <button
              type="button"
              aria-label="Open navigation"
              style={{
                ...styles.secondaryButton,
                display: "none",
              }}
              className="doodlesis-mobile-menu"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={18} />
            </button>

            <div>
              <h1 style={styles.heading}>{activeTitle}</h1>
              <div style={styles.subheading}>
                Stone Bridge High School · DoodleSIS
              </div>
            </div>
          </div>

          <button
            type="button"
            style={styles.secondaryButton}
            onClick={loadProfile}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {activeSection === "overview"
          ? renderOverview()
          : activeSection === "workspace"
            ? renderWorkspace()
            : activeSection === "connections"
              ? renderConnections()
              : activeSection === "behavior"
                ? renderBehavior()
                : renderTableSection()}
      </main>

      <style jsx global>{`
        @media (max-width: 760px) {
          .doodlesis-sidebar {
            transform: translateX(-100%);
          }

          .doodlesis-sidebar:has(+ main) {
            transform: translateX(-100%);
          }

          .doodlesis-mobile-menu {
            display: inline-flex !important;
          }

          main {
            margin-left: 0 !important;
            padding: 18px 14px !important;
          }
        }
      `}</style>
    </div>
  );
}
