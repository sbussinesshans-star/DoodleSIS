
"use client";

import { useEffect, useState } from "react";
import {
  LayoutDashboard, GraduationCap, Users, BookOpen, CalendarCheck,
  ClipboardList, Megaphone, Settings, LogOut, Menu, X, Search,
  School, ArrowUpRight, Database, Plus, Pencil, Trash2, RefreshCw,
  Save, XCircle
} from "lucide-react";
import { supabase } from "../lib/supabase";

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "staff", label: "Staff", icon: Users },
  { id: "courses", label: "Courses", icon: BookOpen },
  { id: "academics", label: "Academics", icon: ClipboardList },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grades", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "settings", label: "Settings", icon: Settings },
];

const tables: Record<string, string> = {
  students: "students",
  staff: "staff",
  courses: "courses",
  academics: "academic_terms",
  attendance: "attendance",
  grades: "grade_records",
  announcements: "announcements",
  settings: "school_settings",
};

type Field = {
  name: string;
  label: string;
  type?: string;
  options?: string[];
};

const fields: Record<string, Field[]> = {
  students: [
    { name: "first_name", label: "First name" },
    { name: "last_name", label: "Last name" },
    { name: "preferred_name", label: "Preferred name" },
    { name: "student_number", label: "Student number" },
    { name: "grade_level", label: "Grade level", type: "number" },
    { name: "homeroom", label: "Homeroom" },
    { name: "enrollment_status", label: "Enrollment status", type: "select", options: ["active", "inactive", "withdrawn"] },
    { name: "graduation_year", label: "Graduation year", type: "number" },
    { name: "entry_date", label: "Entry date", type: "date" },
  ],
  staff: [
    { name: "employee_number", label: "Employee number" },
    { name: "department", label: "Department" },
    { name: "job_title", label: "Job title" },
    { name: "employment_status", label: "Employment status", type: "select", options: ["active", "on_leave", "inactive"] },
  ],
  courses: [
    { name: "course_code", label: "Course code" },
    { name: "name", label: "Course name" },
    { name: "department", label: "Department" },
    { name: "grade_levels", label: "Grade levels (comma separated)", type: "array" },
    { name: "credits", label: "Credits", type: "number" },
    { name: "description", label: "Description", type: "textarea" },
    { name: "is_active", label: "Active course", type: "checkbox" },
  ],
  academics: [
    { name: "name", label: "Academic term name" },
    { name: "starts_on", label: "Start date", type: "date" },
    { name: "ends_on", label: "End date", type: "date" },
    { name: "is_current", label: "Current term", type: "checkbox" },
  ],
  attendance: [
    { name: "student_id", label: "Student record ID" },
    { name: "course_id", label: "Course ID (optional)" },
    { name: "attendance_date", label: "Attendance date", type: "date" },
    { name: "status", label: "Attendance status", type: "select", options: ["present", "absent", "tardy", "excused"] },
    { name: "notes", label: "Notes", type: "textarea" },
  ],
  grades: [
    { name: "student_id", label: "Student record ID" },
    { name: "course_id", label: "Course ID" },
    { name: "assignment_name", label: "Assignment name" },
    { name: "category", label: "Category" },
    { name: "score", label: "Score", type: "number" },
    { name: "points_possible", label: "Points possible", type: "number" },
  ],
  announcements: [
    { name: "title", label: "Announcement title" },
    { name: "body", label: "Announcement message", type: "textarea" },
    { name: "audience", label: "Audience", type: "select", options: ["everyone", "students", "staff", "families"] },
    { name: "is_published", label: "Publish announcement", type: "checkbox" },
  ],
  settings: [
    { name: "school_name", label: "School name" },
    { name: "school_motto", label: "School motto" },
    { name: "school_year", label: "School year" },
    { name: "timezone", label: "Timezone" },
  ],
};

const stats = [
  { label: "Total Students", key: "students", icon: GraduationCap },
  { label: "Staff Members", key: "staff", icon: Users },
  { label: "Courses", key: "courses", icon: BookOpen },
  { label: "Attendance Records", key: "attendance", icon: CalendarCheck },
];

const emptyValues = (section: string) =>
  Object.fromEntries(
    (fields[section] || []).map((field) => [
      field.name,
      field.type === "checkbox" ? false :
      field.name === "grade_levels" ? "9, 10, 11, 12" : "",
    ])
  );

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [active, setActive] = useState("overview");
  const [records, setRecords] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [formValues, setFormValues] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const isAdmin = profile?.role === "admin";
  const isStaff = profile?.role === "staff";
  const canManage: Record<string, boolean> = {
    students: isAdmin,
    staff: isAdmin,
    courses: isAdmin,
    academics: isAdmin,
    attendance: isAdmin || isStaff,
    grades: isAdmin || isStaff,
    announcements: isAdmin,
    settings: isAdmin,
  };

  useEffect(() => {
    let alive = true;

    async function loadProfile(currentUser: any) {
      if (!alive) return;
      setUser(currentUser);

      if (!currentUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .single();

      if (!alive) return;
      if (error) setError(error.message);
      setProfile(data);
      setLoading(false);
    }

    async function start() {
      const { data } = await supabase.auth.getSession();
      await loadProfile(data.session?.user ?? null);
    }

    start();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        loadProfile(session?.user ?? null);
      }
    );

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function loadCounts() {
    const results = await Promise.all(
      ["students", "staff", "courses", "attendance", "announcements"].map(
        async (table) => {
          const { count, error } = await supabase
            .from(table)
            .select("*", { count: "exact", head: true });

          return [table, error ? 0 : count || 0] as const;
        }
      )
    );
    setCounts(Object.fromEntries(results));
  }

  async function loadSection(section = active) {
    if (!user || !profile || section === "overview") return;

    setLoading(true);
    setError("");
    setNotice("");

    const table = tables[section];
    if (!table) {
      setLoading(false);
      return;
    }

    let query = supabase.from(table).select("*");

    if (section === "settings") query = query.eq("id", 1);

    const { data, error } = await query.limit(200);

    if (error) {
      setError(error.message);
      setRecords([]);
    } else {
      setRecords(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (user && profile) {
      loadCounts();
      if (active !== "overview") loadSection(active);
    }
  }, [active, user, profile]);

  async function signIn() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: window.location.origin },
    });
    if (error) setError(error.message);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }

  function navigate(id: string) {
    setActive(id);
    setMenuOpen(false);
    setSearch("");
    setEditing(null);
    setNotice("");
  }

  function openNew() {
    setEditing(null);
    setFormValues(emptyValues(active));
    setError("");
    setNotice("");
  }

  function openEdit(record: any) {
    const values: any = {};
    (fields[active] || []).forEach((field) => {
      const value = record[field.name];
      values[field.name] = field.type === "array"
        ? Array.isArray(value) ? value.join(", ") : ""
        : value ?? (field.type === "checkbox" ? false : "");
    });
    setFormValues(values);
    setEditing(record);
    setError("");
    setNotice("");
  }

  async function saveRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage[active]) return;

    setSaving(true);
    setError("");
    setNotice("");

    const payload: any = {};

    for (const field of fields[active]) {
      const value = formValues[field.name];

      if (field.type === "array") {
        payload[field.name] = String(value || "")
          .split(",")
          .map((item: string) => Number(item.trim()))
          .filter((item: number) => Number.isInteger(item));
      } else if (field.type === "number") {
        payload[field.name] = value === "" ? null : Number(value);
      } else {
        payload[field.name] = value === "" ? null : value;
      }
    }

    if (active === "announcements" && payload.is_published && !editing?.published_at) {
      payload.published_at = new Date().toISOString();
    }

    let result;

    if (active === "settings") {
      payload.id = 1;
      result = await supabase.from("school_settings").upsert(payload).select();
    } else if (editing) {
      result = await supabase
        .from(tables[active])
        .update(payload)
        .eq("id", editing.id)
        .select();
    } else {
      result = await supabase.from(tables[active]).insert(payload).select();
    }

    if (result.error) {
      setError(result.error.message);
    } else {
      setNotice(editing ? "Record updated successfully." : "Record created successfully.");
      setEditing(null);
      setFormValues({});
      await loadSection(active);
      await loadCounts();
    }

    setSaving(false);
  }

  async function deleteRecord(record: any) {
    if (!canManage[active] || active === "settings") return;
    if (!window.confirm("Are you sure you want to delete this record? This cannot be undone.")) return;

    setError("");
    setNotice("");

    const { error } = await supabase
      .from(tables[active])
      .delete()
      .eq("id", record.id);

    if (error) setError(error.message);
    else {
      setNotice("Record deleted.");
      await loadSection(active);
      await loadCounts();
    }
  }

  const currentSection = sections.find((s) => s.id === active);
  const columns = records.length
    ? Object.keys(records[0]).filter(
        (key) => !["created_at", "updated_at"].includes(key)
      ).slice(0, 7)
    : [];

  const filteredRecords = records.filter((record) =>
    Object.values(record).some((value) =>
      String(Array.isArray(value) ? value.join(", ") : value ?? "")
        .toLowerCase().includes(search.toLowerCase())
    )
  );

  if (loading && !user) {
    return (
      <main className="auth-screen">
        <div className="loading-card">
          <div className="school-mark">SB</div>
          <h2>Loading DoodleSIS</h2>
          <p>Preparing your school workspace...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <div className="school-mark">SB</div>
          <span className="eyebrow">STONE BRIDGE HIGH SCHOOL</span>
          <h1>Welcome to<br /><span>DoodleSIS.</span></h1>
          <p className="auth-description">
            Your school information system. One place for school operations,
            academics, and administration.
          </p>
          <button className="login-button" onClick={signIn}>
            Continue with Discord <ArrowUpRight size={18} />
          </button>
          <div className="auth-footer">
            <School size={16} />
            <span>Stone Bridge High School</span>
          </div>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="auth-screen">
        <div className="loading-card">
          <div className="school-mark">SB</div>
          <h2>Account not ready</h2>
          <p>{error || "Your profile could not be loaded. Please contact your administrator."}</p>
          <button className="login-button" onClick={signOut}>Sign out</button>
        </div>
      </main>
    );
  }

  return (
    <main className="sis-shell">
      {menuOpen && (
        <button className="mobile-overlay" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />
      )}

      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">SB</div>
          <div><strong>STONE BRIDGE</strong><span>HIGH SCHOOL</span></div>
          <button className="close-menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <button key={section.id} onClick={() => navigate(section.id)}
                className={`nav-item ${active === section.id ? "nav-item-active" : ""}`}>
                <Icon size={19} />
                <span>{section.label}</span>
                {active === section.id && <span className="active-indicator" />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-card">
            <div className="avatar">{(profile.username || "U").charAt(0).toUpperCase()}</div>
            <div className="profile-info">
              <strong>{profile.username || "User"}</strong>
              <span>{profile.role || "Member"}</span>
            </div>
            <button className="logout-button" onClick={signOut} title="Sign out"><LogOut size={18} /></button>
          </div>
          <div className="sidebar-version">DOODLESIS · SCHOOL PORTAL</div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-toggle" onClick={() => setMenuOpen(true)}><Menu size={22} /></button>
            <div>
              <div className="breadcrumb">DoodleSIS / {currentSection?.label}</div>
              <h1>{currentSection?.label}</h1>
            </div>
          </div>
          <div className="topbar-right">
            <div className="school-status"><span className="status-dot" /> School workspace</div>
            <div className="topbar-avatar">{(profile.username || "U").charAt(0).toUpperCase()}</div>
          </div>
        </header>

        <div className="content-area">
          {active === "overview" ? (
            <>
              <section className="welcome-banner">
                <div className="welcome-copy">
                  <span className="eyebrow">SCHOOL ADMINISTRATION</span>
                  <h2>Welcome back, {profile.username || "User"}.</h2>
                  <p>Here is what's happening across Stone Bridge High School.</p>
                </div>
                <div className="welcome-symbol"><School size={76} strokeWidth={1.2} /></div>
              </section>

              <div className="section-heading">
                <div><span className="eyebrow">AT A GLANCE</span><h2>School overview</h2></div>
                <span className="updated-label"><span className="status-dot" /> Live database totals</span>
              </div>

              <div className="stats-grid">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <article className="stat-card" key={stat.key}>
                      <div className="stat-top">
                        <div className="stat-icon"><Icon size={21} /></div>
                        <span className="stat-arrow"><ArrowUpRight size={17} /></span>
                      </div>
                      <div className="stat-value">{counts[stat.key] ?? "—"}</div>
                      <div className="stat-label">{stat.label}</div>
                    </article>
                  );
                })}
              </div>

              <div className="overview-grid">
                <section className="content-card quick-card">
                  <div className="card-heading"><div><span className="eyebrow">NAVIGATION</span><h3>Quick access</h3></div></div>
                  <div className="quick-links">
                    {sections.slice(1, 6).map((section) => {
                      const Icon = section.icon;
                      return (
                        <button key={section.id} className="quick-link" onClick={() => navigate(section.id)}>
                          <span className="quick-icon"><Icon size={19} /></span>
                          <span>{section.label}</span>
                          <ArrowUpRight size={17} className="quick-arrow" />
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="content-card system-card">
                  <div className="card-heading">
                    <div><span className="eyebrow">SYSTEM</span><h3>Workspace information</h3></div>
                    <Database size={21} className="muted-icon" />
                  </div>
                  <div className="system-row"><span>School</span><strong>Stone Bridge High</strong></div>
                  <div className="system-row"><span>Platform</span><strong>DoodleSIS</strong></div>
                  <div className="system-row"><span>Account role</span><strong className="role-pill">{profile.role || "Member"}</strong></div>
                  <div className="system-note"><span className="status-dot" /> Connected to school workspace</div>
                </section>
              </div>
            </>
          ) : (
            <section className="content-card records-card">
              <div className="records-heading">
                <div>
                  <span className="eyebrow">SCHOOL DATABASE</span>
                  <h2>{currentSection?.label}</h2>
                  <p>Manage records stored in this section.</p>
                </div>
                <div className="record-count">{records.length} loaded records</div>
              </div>

              {notice && <p style={{ color: "#18794e", margin: "12px 0" }}>{notice}</p>}
              {error && <p className="error" style={{ margin: "12px 0" }}>{error}</p>}

              <div className="table-toolbar" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <div className="search-box">
                  <Search size={18} />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search records..." />
                </div>
                <button className="login-button" style={{ padding: "10px 16px" }} onClick={() => loadSection(active)}>
                  <RefreshCw size={16} /> Refresh
                </button>
                {canManage[active] && (
                  <button className="login-button" style={{ padding: "10px 16px" }} onClick={openNew}>
                    <Plus size={17} /> Add {active === "academics" ? "Term" : active === "grades" ? "Grade" : active === "attendance" ? "Record" : active === "settings" ? "Settings" : active === "announcements" ? "Announcement" : active.slice(0, -1)}
                  </button>
                )}
              </div>

              {editing !== null || (Object.keys(formValues).length > 0 && canManage[active]) ? (
                <form onSubmit={saveRecord} style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 18, margin: "18px 0", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
                  <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3>{editing ? "Edit record" : "Add new record"}</h3>
                    <button type="button" onClick={() => { setEditing(null); setFormValues({}); }}><XCircle size={20} /></button>
                  </div>

                  {fields[active]?.map((field) => (
                    <label key={field.name} style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                      {field.label}
                      {field.type === "checkbox" ? (
                        <input type="checkbox" checked={!!formValues[field.name]} onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.checked })} />
                      ) : field.type === "select" ? (
                        <select required value={formValues[field.name] ?? ""} onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}>
                          <option value="">Choose...</option>
                          {field.options?.map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}
                        </select>
                      ) : field.type === "textarea" ? (
                        <textarea required={["body"].includes(field.name)} rows={3} value={formValues[field.name] ?? ""} onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })} />
                      ) : (
                        <input
                          required={["name", "first_name", "last_name", "title", "body", "student_id", "assignment_name"].includes(field.name)}
                          type={field.type === "array" ? "text" : field.type || "text"}
                          value={formValues[field.name] ?? ""}
                          onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}
                          placeholder={field.type === "array" ? "9, 10, 11, 12" : field.name.endsWith("_id") ? "Paste the record UUID" : ""}
                        />
                      )}
                    </label>
                  ))}

                  <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10 }}>
                    <button className="login-button" type="submit" disabled={saving}>
                      <Save size={16} /> {saving ? "Saving..." : "Save record"}
                    </button>
                    <button type="button" onClick={() => { setEditing(null); setFormValues({}); }}>Cancel</button>
                  </div>
                </form>
              ) : null}

              {loading ? (
                <div className="empty-state"><div className="empty-icon"><Database size={25} /></div><h3>Loading records</h3><p>Please wait while the database is being loaded.</p></div>
              ) : records.length === 0 ? (
                <div className="empty-state"><div className="empty-icon"><Database size={25} /></div><h3>No records yet</h3><p>Add a record to get started.</p></div>
              ) : filteredRecords.length === 0 ? (
                <div className="empty-state"><h3>No matching records</h3><p>Try another search term.</p></div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {columns.map((key) => <th key={key}>{key.replaceAll("_", " ")}</th>)}
                        {canManage[active] && <th>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecords.map((record, index) => (
                        <tr key={record.id || index}>
                          {columns.map((key) => (
                            <td key={key}>
                              {Array.isArray(record[key]) ? record[key].join(", ") : String(record[key] ?? "—")}
                            </td>
                          ))}
                          {canManage[active] && (
                            <td>
                              <div style={{ display: "flex", gap: 8 }}>
                                <button title="Edit" onClick={() => openEdit(record)}><Pencil size={16} /></button>
                                {active !== "settings" && (
                                  <button title="Delete" onClick={() => deleteRecord(record)}><Trash2 size={16} /></button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <footer className="page-footer">
            <span>© {new Date().getFullYear()} Stone Bridge High School</span>
            <span>DoodleSIS · Student Information System</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
