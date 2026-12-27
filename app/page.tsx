"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type CSSProperties } from "react";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen,
  ClipboardList, Megaphone, Settings, LogOut, Menu, X, Mail,
  School, RefreshCw, Plus, Search, Pencil, Trash2, Save, ShieldCheck, Link2,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import StudentPortal from "../components/StudentPortal";
import AdminConnectionRequests from "../components/AdminConnectionRequests";
import EmailCenter from "../components/EmailCenter";
import BehaviorDiscipline from "../components/BehaviorDiscipline";
import CourseEnrollmentManager from "../components/CourseEnrollmentManager";
import StudentDashboardUpdates from "../components/StudentDashboardUpdates";
import CourseAttendanceManager from "../components/CourseAttendanceManager";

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
      { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" },
      { value: "graduated", label: "Graduated" }, { value: "withdrawn", label: "Withdrawn" },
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
      { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" },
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
      { value: "everyone", label: "Everyone" }, { value: "students", label: "Students" },
      { value: "staff", label: "Staff" }, { value: "families", label: "Families" },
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
  function setField(name: string, value: any) {
    setFormValues((current) => ({ ...current, [name]: value }));
  }

  async function saveRecord(event: FormEvent) {
    event.preventDefault();
    if (!tableName) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const payload: Record<string, any> = { ...formValues };
      (fieldsForSection[activeSection] || []).forEach((field) => {
        if (field.type === "multi-number") {
          payload[field.name] = String(payload[field.name] || "")
            .split(",")
            .map((value: string) => Number(value.trim()))
            .filter((value: number) => Number.isFinite(value));
        }
        if (field.type === "number" && payload[field.name] !== "") {
          payload[field.name] = Number(payload[field.name]);
        }
        if (payload[field.name] === "") payload[field.name] = null;
      });

      if (activeSection === "announcements" && payload.is_published) {
        payload.published_at = new Date().toISOString();
      }

      const result = editing
        ? await supabase.from(tableName).update(payload).eq("id", editing.id)
        : await supabase.from(tableName).insert(payload);

      if (result.error) throw result.error;

      setSuccess(editing ? "Record updated." : "Record created.");
      setShowForm(false);
      setEditing(null);
      await Promise.all([loadRecords(activeSection), loadCounts()]);
    } catch (err: any) {
      setError(err.message || "Unable to save this record.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecord(record: Record<string, any>) {
    if (!tableName) return;
    const label = record.first_name
      ? `${record.first_name} ${record.last_name || ""}`.trim()
      : record.name || record.title || "this record";

    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      if (activeSection === "students") {
        // Remove dependent records first so foreign-key constraints do not
        // prevent deletion of the student record.
        const dependentTables = [
          "student_courses",
          "attendance",
          "grade_records",
        ];

        for (const dependentTable of dependentTables) {
          const { error: dependentError } = await supabase
            .from(dependentTable)
            .delete()
            .eq("student_id", record.id);

          if (dependentError) throw dependentError;
        }
      }

      const { error: deleteError } = await supabase
        .from(tableName)
        .delete()
        .eq("id", record.id);

      if (deleteError) throw deleteError;

      setSuccess("Record deleted.");
      await Promise.all([loadRecords(activeSection), loadCounts()]);
    } catch (err: any) {
      setError(err.message || "Unable to delete this record.");
    } finally {
      setBusy(false);
    }
  }

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return records;

    return records.filter((record) =>
      Object.values(record).some((value) =>
        String(value ?? "").toLowerCase().includes(term)
      )
    );
  }, [records, search]);

  if (loading) {
    return (
      <div style={centerStyle}>
        <RefreshCw className="spin" size={20} />
        Loading DoodleSIS...
      </div>
    );
  }

  if (!profile) {
    return (
      <main style={loginPageStyle}>
        <div style={loginCardStyle}>
          <div style={logoStyle}><School size={28} /></div>
          <h1>DoodleSIS</h1>
          <p>Stone Bridge High School</p>
          {error && <div style={errorStyle}>{error}</div>}
          <button className="primary-button" onClick={signIn}>
            Sign in with Discord
          </button>
        </div>
        <style jsx>{`
          .primary-button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 12px 18px;
            border: 0;
            border-radius: 9px;
            background: #172554;
            color: white;
            font-weight: 700;
            cursor: pointer;
          }
        `}</style>
      </main>
    );
  }

  if (profile.role === "student" || profile.role === "family") {
    return (
      <div>
        <StudentPortal profile={profile} />
        <StudentDashboardUpdates profile={profile} />
      </div>
    );
  }

  return (
    <div className="dashboard-shell">
      {menuOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${menuOpen ? "menu-open" : ""}`}>
        <div className="sidebar-heading">
          <div className="brand-mark"><School size={23} /></div>
          <div>
            <strong>DoodleSIS</strong>
            <small>Stone Bridge High</small>
          </div>
          <button className="mobile-close" onClick={() => setMenuOpen(false)}>
            <X size={19} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <button
                key={section.id}
                className={`nav-item ${activeSection === section.id ? "active" : ""}`}
                onClick={() => navigate(section.id)}
              >
                <Icon size={18} />
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">
              {(profile.full_name || profile.username || "U").slice(0, 1).toUpperCase()}
            </div>
            <div className="user-info">
              <strong>{profile.full_name || profile.username || "User"}</strong>
              <small>{profile.role}</small>
            </div>
          </div>
          <button className="nav-item signout" onClick={signOut}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button
            className="mobile-menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>
          <div>
            <strong>{schoolName}</strong>
            <small>Student Information System</small>
          </div>
          <div className="topbar-user">
            {profile.full_name || profile.username || "Staff"}
          </div>
        </header>

        <div className="content-area">
          <StudentDashboardUpdates profile={profile} />

          {error && <div style={errorStyle}>{error}</div>}
          {success && <div style={successStyle}>{success}</div>}

          {activeSection === "overview" ? (
            <section>
              <div className="welcome-banner">
                <div>
                  <h1>Welcome, {profile.full_name || profile.username || "Staff"}</h1>
                  <p>Here is what's happening at Stone Bridge High School.</p>
                </div>
                <School size={42} />
              </div>

              <div className="stats-grid">
                {[
                  ["Students", counts.students || 0],
                  ["Staff", counts.staff || 0],
                  ["Courses", counts.courses || 0],
                  ["Announcements", counts.announcements || 0],
                ].map(([label, count]) => (
                  <div className="stat-card" key={label}>
                    <span>{label}</span>
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>

              <div className="quick-links">
                {sections.filter((section) => section.id !== "overview").map((section) => {
                  const Icon = section.icon;
                  return (
                    <button key={section.id} onClick={() => navigate(section.id)}>
                      <Icon size={18} />
                      {section.label}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : activeSection === "connections" ? (
            <AdminConnectionRequests />
          ) : activeSection === "email" ? (
            <EmailCenter />
          ) : activeSection === "behavior" ? (
            <BehaviorDiscipline />
          ) : activeSection === "enrollments" ? (
            <CourseEnrollmentManager />
          ) : !tableName ? (
            <div className="empty-state">Select a dashboard section.</div>
          ) : (
            <section className="management-panel">
              <div className="section-heading">
                <div>
                  <h1>{currentSection?.label}</h1>
                  <p>Manage {currentSection?.label.toLowerCase()}.</p>
                </div>
                <div className="section-actions">
                  <button
                    className="refresh-button"
                    onClick={() => refreshAll()}
                    disabled={busy}
                  >
                    <RefreshCw size={16} /> Refresh
                  </button>
                  {activeSection !== "settings" && canManageCurrent && (
                    <button className="primary-button" onClick={openCreate}>
                      <Plus size={17} /> Add New
                    </button>
                  )}
                  {activeSection === "settings" && !records.length && (
                    <span style={{ color: "#64748b", fontSize: 13 }}>
                      Settings row not found.
                    </span>
                  )}
                </div>
              </div>

              <div className="table-toolbar">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search records..."
                  />
                </div>
                <span>{filteredRecords.length} records</span>
              </div>

              {showForm && (
                <form onSubmit={saveRecord} className="management-form">
                  <div className="form-heading">
                    <h2>
                      {editing
                        ? "Edit record"
                        : activeSection === "settings"
                          ? "Update school settings"
                          : "Add new record"}
                    </h2>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => setShowForm(false)}
                    >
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
                            onChange={(event) => setField(field.name, event.target.value)}
                            rows={3}
                          />
                        ) : field.type === "checkbox" ? (
                          <input
                            type="checkbox"
                            checked={Boolean(formValues[field.name])}
                            onChange={(event) => setField(field.name, event.target.checked)}
                          />
                        ) : field.type === "select" ? (
                          <select
                            required={field.required}
                            value={formValues[field.name] ?? ""}
                            onChange={(event) => setField(field.name, event.target.value)}
                          >
                            <option value="">Select {field.label.toLowerCase()}</option>
                            {(field.options ||
                              (field.source === "students"
                                ? students.map((student) => ({
                                    value: student.id,
                                    label: `${student.first_name} ${student.last_name} (${student.student_number})`,
                                  }))
                                : field.source === "courses"
                                  ? courses.map((course) => ({
                                      value: course.id,
                                      label: `${course.course_code} — ${course.name}`,
                                    }))
                                  : field.source === "terms"
                                    ? terms.map((term) => ({
                                        value: term.id,
                                        label: `${term.name}${term.is_current ? " (Current)" : ""}`,
                                      }))
                                    : [])
                            ).map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type === "multi-number" ? "text" : field.type || "text"}
                            required={field.required}
                            value={formValues[field.name] ?? ""}
                            onChange={(event) => setField(field.name, event.target.value)}
                            placeholder={field.type === "multi-number" ? "9, 10, 11, 12" : ""}
                          />
                        )}
                      </label>
                    ))}
                  </div>

                  <div className="form-actions">
                    <button
                      type="button"
                      className="refresh-button"
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </button>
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
                              {activeSection === "academics" && (
                                <button
                                  className="open-course-button"
                                  onClick={() =>
                                    setSelectedCourseAttendanceId(
                                      selectedCourseAttendanceId === record.id ? "" : record.id
                                    )
                                  }
                                >
                                  {selectedCourseAttendanceId === record.id ? "Close course" : "Open course"}
                                </button>
                              )}
                              {canManageCurrent && (
                                <button aria-label="Edit record" onClick={() => openEdit(record)}>
                                  <Pencil size={16} />
                                </button>
                              )}
                              {isAdmin && activeSection !== "settings" && (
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

              {activeSection === "academics" && selectedCourseAttendanceId && (
                <CourseAttendanceManager
                  key={selectedCourseAttendanceId}
                  profileId={profile.id}
                  initialCourseId={selectedCourseAttendanceId}
                />
              )}
            </section>
          )}
        </div>
      </main>
            <style jsx global>{`
        .dashboard-shell {
          min-height: 100vh;
          display: flex;
          background: #f1f5f9;
          color: #0f172a;
        }
        .sidebar {
          width: 260px;
          flex-shrink: 0;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: #0f172a;
          color: white;
        }
        .sidebar-heading {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 22px 17px;
          border-bottom: 1px solid #263449;
        }
        .sidebar-heading strong,
        .sidebar-heading small {
          display: block;
        }
        .sidebar-heading small {
          margin-top: 3px;
          color: #94a3b8;
          font-size: 11px;
        }
        .brand-mark {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: #f97316;
          color: white;
        }
        .sidebar-nav {
          display: grid;
          gap: 5px;
          padding: 15px 10px;
        }
        .nav-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 11px 12px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: #cbd5e1;
          text-align: left;
          cursor: pointer;
          font: inherit;
          font-size: 13px;
        }
        .nav-item:hover,
        .nav-item.active {
          background: #263449;
          color: white;
        }
        .nav-item.active {
          box-shadow: inset 3px 0 #f97316;
        }
        .sidebar-bottom {
          margin-top: auto;
          padding: 12px;
          border-top: 1px solid #263449;
        }
        .user-card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px;
        }
        .avatar {
          width: 34px;
          height: 34px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 50%;
          background: #e0e7ff;
          color: #1e3a8a;
          font-weight: 700;
        }
        .user-info {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .user-info strong {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 12px;
        }
        .user-info small {
          color: #94a3b8;
          font-size: 11px;
          text-transform: capitalize;
        }
        .signout {
          color: #fca5a5;
        }
        .main-area {
          min-width: 0;
          flex: 1;
        }
        .topbar {
          min-height: 68px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 12px 25px;
          border-bottom: 1px solid #e2e8f0;
          background: white;
        }
        .topbar strong,
        .topbar small {
          display: block;
        }
        .topbar small {
          margin-top: 3px;
          color: #64748b;
          font-size: 11px;
        }
        .topbar-user {
          color: #475569;
          font-size: 13px;
        }
        .content-area {
          max-width: 1500px;
          margin: 0 auto;
          padding: 25px;
        }
        .welcome-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 25px;
          border-radius: 14px;
          background: #172554;
          color: white;
        }
        .welcome-banner h1 {
          margin: 0 0 7px;
          font-size: 24px;
        }
        .welcome-banner p {
          margin: 0;
          color: #cbd5e1;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: 13px;
          margin: 20px 0;
        }
        .stat-card {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 19px;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: white;
        }
        .stat-card span {
          color: #64748b;
          font-size: 13px;
        }
        .stat-card strong {
          font-size: 27px;
        }
        .quick-links {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: 10px;
        }
        .quick-links button {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 14px;
          border: 1px solid #e2e8f0;
          border-radius: 9px;
          background: white;
          text-align: left;
          cursor: pointer;
        }
        .management-panel {
          padding: 20px;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: white;
        }
        .section-heading,
        .table-toolbar,
        .form-heading,
        .form-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }
        .section-heading {
          margin-bottom: 18px;
        }
        .section-heading h1 {
          margin: 0 0 5px;
        }
        .section-heading p {
          margin: 0;
          color: #64748b;
        }
        .section-actions,
        .row-actions {
          display: flex;
          gap: 8px;
          align-items: center;
        }
        .table-toolbar {
          margin: 14px 0;
          color: #64748b;
          font-size: 13px;
        }
        .search-box {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: min(100%, 280px);
          padding: 8px 11px;
          border: 1px solid #dbe2ea;
          border-radius: 8px;
        }
        .search-box input {
          width: 100%;
          min-width: 0;
          border: 0;
          outline: 0;
        }
        .table-scroll {
          width: 100%;
          overflow-x: auto;
        }
        .data-table {
          width: 100%;
          min-width: 650px;
          border-collapse: collapse;
        }
        .data-table th,
        .data-table td {
          padding: 12px 10px;
          border-bottom: 1px solid #e2e8f0;
          text-align: left;
          font-size: 13px;
        }
        .data-table th {
          background: #f8fafc;
          color: #64748b;
        }
        .row-actions button,
        .icon-button,
        .open-course-button,
        .refresh-button {
          padding: 7px;
          border: 1px solid #dbe2ea;
          border-radius: 7px;
          background: white;
          cursor: pointer;
        }
        .primary-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 14px;
          border: 0;
          border-radius: 8px;
          background: #172554;
          color: white;
          font-weight: 700;
          cursor: pointer;
        }
        .refresh-button {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 9px 12px;
        }
        .management-form {
          margin: 16px 0;
          padding: 16px;
          border: 1px solid #dbe2ea;
          border-radius: 12px;
          background: #f8fafc;
        }
        .management-fields {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 12px;
          margin: 15px 0;
        }
        .management-fields label {
          display: flex;
          flex-direction: column;
          gap: 7px;
          font-size: 13px;
          font-weight: 600;
        }
        .management-fields input:not([type=checkbox]),
        .management-fields select,
        .management-fields textarea {
          width: 100%;
          padding: 10px;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          background: white;
          color: #1e293b;
          font: inherit;
        }
        .management-fields input[type=checkbox] {
          width: 18px;
          height: 18px;
        }
        .empty-state {
          padding: 35px 15px;
          color: #64748b;
          text-align: center;
        }
        .mobile-menu-button,
        .mobile-close,
        .mobile-overlay {
          display: none;
        }
        @media (max-width: 800px) {
          .sidebar {
            position: fixed !important;
            inset: 0 auto 0 0;
            z-index: 1002;
            width: min(290px, 84vw) !important;
            transform: translateX(-105%);
            transition: transform .22s ease;
          }
          .sidebar.menu-open {
            transform: translateX(0);
          }
          .mobile-overlay {
            position: fixed;
            inset: 0;
            z-index: 1001;
            display: block;
            border: 0;
            background: rgba(15, 23, 42, .48);
          }
          .mobile-close {
            display: inline-flex;
            margin-left: auto;
            border: 0;
            background: transparent;
            color: inherit;
          }
          .mobile-menu-button {
            display: inline-flex;
            border: 0;
            background: transparent;
          }
          .main-area {
            width: 100% !important;
            margin-left: 0 !important;
          }
          .topbar {
            gap: 10px;
          }
          .topbar-user {
            display: none;
          }
          .content-area {
            padding: 14px !important;
          }
          .welcome-banner {
            gap: 10px;
          }
          .welcome-banner > svg {
            display: none;
          }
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
export default function HomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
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
  const [selectedCourseAttendanceId, setSelectedCourseAttendanceId] = useState("");

  const isAdmin = profile?.role === "admin";
  const sections = profile?.role === "admin" ? adminSections : staffSections;
  const currentSection = sections.find((item) => item.id === activeSection);
  const tableName = tableForSection[activeSection];
  const canManageCurrent = isAdmin || activeSection === "grades";

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, full_name, role")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!data) throw new Error("Your account profile was not found.");
    setProfile(data as Profile);
    if (data.full_name) setSchoolName("Stone Bridge High School");
  }, []);

  const loadCounts = useCallback(async () => {
    const names = ["students", "staff", "courses", "grade_records", "announcements"];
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
    if (section === "announcements") query = query.order("created_at", { ascending: false });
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
      options: { redirectTo: window.location.origin },
    });
    if (authError) setError(authError.message);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
    setActiveSection("overview");
  }

  function navigate(section: string) {
    setActiveSection(section);
    setMenuOpen(false);
    setSearch("");
    setError("");
    setSuccess("");
    setShowForm(false);
    setEditing(null);
    setSelectedCourseAttendanceId("");
  }

  function openCreate() {
    setEditing(null);
    const initial: Record<string, any> = {};
    (fieldsForSection[activeSection] || []).forEach((field) => {
      if (field.type === "checkbox") initial[field.name] = field.name === "is_active" ? true : false;
      else if (field.type === "attendance_date") initial[field.name] = new Date().toISOString().slice(0, 10);
      else if (field.name === "is_published") initial[field.name] = false;
      else initial[field.name] = "";
    });
    setFormValues(initial);
    setShowForm(true);
  }

  function openEdit(record: Record<string, any>) {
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
    if (!tableName || !profile) return;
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
    if (!tableName || activeSection === "settings") return;
    const confirmed = window.confirm("Are you sure you want to delete this record? This cannot be undone.");
    if (!confirmed) return;

    setBusy(true);
    setError("");
    setSuccess("");
    try {
      // Remove known student-owned records first so course enrollments and
      // academic records do not block removal of the student row.
      if (activeSection === "students") {
        for (const childTable of ["student_courses", "attendance", "grade_records"]) {
          const { error: childError } = await supabase.from(childTable).delete().eq("student_id", record.id);
          if (childError) throw new Error(`Could not remove related ${childTable} records: ${childError.message}`);
        }
      }
      const { error: deleteError } = await supabase.from(tableName).delete().eq("id", record.id);
      if (deleteError) throw deleteError;
      setSuccess("Record deleted.");
      await Promise.all([loadRecords(activeSection), loadCounts(), loadLookups()]);
    } catch (err: any) {
      setError(err.message || "Unable to delete this record.");
    } finally {
      setBusy(false);
    }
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

  if (profile.role === "student") {
    return (
      <div>
        <StudentPortal profileId={profile.id} />
        <StudentDashboardUpdates profileId={profile.id} role="student" />
        <div style={{ padding: 16, textAlign: "right" }}>
          <button className="refresh-button" onClick={signOut}><LogOut size={16} /> Sign out</button>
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
            <div className="user-info"><strong>{displayName}</strong><small>{profile.role.toUpperCase()}</small></div>
          </div>
          <button className="nav-item logout-item" onClick={signOut}><LogOut size={18} /><span>Sign out</span></button>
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
            <button className="refresh-button" onClick={refreshAll} disabled={busy}><RefreshCw size={16} /></button>
          </div>
        </header>
                <div className="content-area">
          {error && <div style={errorStyle}>{error}</div>}
          {success && <div style={successStyle}>{success}</div>}

          {activeSection === "overview" && (
            <>
              <div className="welcome-banner">
                <div><p>WELCOME BACK</p><h1>{displayName}</h1><span>Here is what's happening at Stone Bridge High School.</span></div>
                <School size={54} />
              </div>

              <div className="stats-grid">
                {[
                  ["Students", counts.students || 0, GraduationCap],
                  ["Staff", counts.staff || 0, Users],
                  ["Courses", counts.courses || 0, BookOpen],
                  ["Announcements", counts.announcements || 0, Megaphone],
                ].map(([label, value, StatIcon]: any) => (
                  <div className="stat-card" key={label}><StatIcon size={22} /><span>{label}</span><strong>{value}</strong></div>
                ))}
              </div>

              <StudentDashboardUpdates profileId={profile.id} role="staff" />

              <div className="records-card">
                <h2>Quick access</h2>
                <div className="quick-links">
                  {sections.filter((item) => item.id !== "overview").map((item) => {
                    const QuickIcon = item.icon;
                    return <button key={item.id} onClick={() => navigate(item.id)}><QuickIcon size={20} /><span>{item.label}</span></button>;
                  })}
                </div>
              </div>
            </>
          )}

          {activeSection === "behavior" && (profile.role === "admin" || profile.role === "staff") && (
            <BehaviorDiscipline profileId={profile.id} role={profile.role} />
          )}

          {activeSection === "email" && isAdmin && <EmailCenter profileId={profile.id} />}

          {activeSection === "connections" && isAdmin && (
            <AdminConnectionRequests />
          )}

          {activeSection === "enrollments" && (profile.role === "admin" || profile.role === "staff") && (
            <CourseEnrollmentManager profileId={profile.id} />
          )}

          {tableName && (
            <div className="records-card">
              <div className="section-heading">
                <div><h1>{currentSection?.label}</h1><p>Manage {currentSection?.label.toLowerCase()} records.</p></div>
                <div className="section-actions">
                  {activeSection !== "settings" && canManageCurrent && (
                    <button className="primary-button" onClick={openCreate}><Plus size={17} /> Add New</button>
                  )}
                  {activeSection === "settings" && !records.length && (
                    <span style={{ color: "#64748b", fontSize: 13 }}>Settings row not found.</span>
                  )}
                </div>
              </div>

              <div className="table-toolbar">
                <div className="search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search records..." /></div>
                <span>{filteredRecords.length} records</span>
              </div>

              {showForm && (
                <form onSubmit={saveRecord} className="management-form">
                  <div className="form-heading"><h2>{editing ? "Edit record" : activeSection === "settings" ? "Update school settings" : "Add new record"}</h2><button type="button" className="icon-button" onClick={() => setShowForm(false)}><X size={18} /></button></div>
                  <div className="management-fields">
                    {(fieldsForSection[activeSection] || []).map((field) => (
                      <label key={field.name}>
                        <span>{field.label}{field.required ? " *" : ""}</span>
                        {field.type === "textarea" ? (
                          <textarea required={field.required} value={formValues[field.name] ?? ""} onChange={(e) => setField(field.name, e.target.value)} rows={3} />
                        ) : field.type === "checkbox" ? (
                          <input type="checkbox" checked={Boolean(formValues[field.name])} onChange={(e) => setField(field.name, e.target.checked)} />
                        ) : field.type === "select" ? (
                          <select required={field.required} value={formValues[field.name] ?? ""} onChange={(e) => setField(field.name, e.target.value)}>
                            <option value="">Select {field.label.toLowerCase()}</option>
                            {(field.options || (field.source === "students" ? students.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name} (${s.student_number})` })) : field.source === "courses" ? courses.map((c) => ({ value: c.id, label: `${c.course_code} — ${c.name}` })) : field.source === "terms" ? terms.map((t) => ({ value: t.id, label: `${t.name}${t.is_current ? " (Current)" : ""}` })) : [])).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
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
                  <div className="form-actions"><button type="button" className="refresh-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={busy}><Save size={16} /> {busy ? "Saving..." : "Save"}</button></div>
                </form>
              )}

              {filteredRecords.length === 0 ? (
                <div className="empty-state"><ClipboardList size={32} /><p>No records found.</p></div>
              ) : (
                <div className="table-scroll"><table className="data-table">
                  <thead><tr>{(displayColumns[activeSection] || []).map((column) => <th key={column.key}>{column.label}</th>)}<th>Actions</th></tr></thead>
                  <tbody>
                    {filteredRecords.map((record) => (
                      <tr key={record.id}>
                        {(displayColumns[activeSection] || []).map((column) => <td key={column.key}>{nice(record[column.key])}</td>)}
                        <td><div className="row-actions">
                          {activeSection === "academics" && <button className="open-course-button" onClick={() => setSelectedCourseAttendanceId(selectedCourseAttendanceId === record.id ? "" : record.id)}>{selectedCourseAttendanceId === record.id ? "Close course" : "Open course"}</button>}
                          {canManageCurrent && <button aria-label="Edit record" onClick={() => openEdit(record)}><Pencil size={16} /></button>}
                          {isAdmin && activeSection !== "settings" && <button aria-label="Delete record" onClick={() => deleteRecord(record)}><Trash2 size={16} /></button>}
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              )}
              {activeSection === "academics" && selectedCourseAttendanceId && (
                <CourseAttendanceManager key={selectedCourseAttendanceId} profileId={profile.id} initialCourseId={selectedCourseAttendanceId} />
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
        .row-actions button, .icon-button, .open-course-button { border: 1px solid #dbe2ea; background: white; border-radius: 7px; padding: 7px; cursor: pointer; }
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
  minHeight: "100vh", display: "flex", alignItems: "center",
  justifyContent: "center", gap: 12, color: "#334155",
};

const loginPageStyle: CSSProperties = {
  minHeight: "100vh", display: "grid", placeItems: "center",
  padding: 20, background: "#f1f5f9",
};

const loginCardStyle: CSSProperties = {
  width: "100%", maxWidth: 420, background: "#fff", borderRadius: 18,
  padding: 32, textAlign: "center", boxShadow: "0 15px 45px rgba(15,23,42,.08)",
};

const logoStyle: CSSProperties = {
  width: 58, height: 58, margin: "0 auto 14px", display: "grid",
  placeItems: "center", borderRadius: 16, background: "#172554", color: "#fff",
};

const errorStyle: CSSProperties = {
  background: "#fef2f2", color: "#b91c1c", padding: 12,
  borderRadius: 9, marginBottom: 14,
};

const successStyle: CSSProperties = {
  background: "#ecfdf5", color: "#047857", padding: 12,
  borderRadius: 9, marginBottom: 14,
};
