
"use client";

import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Megaphone,
  Settings,
  LogOut,
  Menu,
  X,
  Mail,
  School,
  RefreshCw,
} from "lucide-react";

import { supabase } from "../lib/supabase";
import StudentPortal from "../components/StudentPortal";
import EmailCenter from "../components/EmailCenter";

type Profile = {
  id: string;
  username: string | null;
  full_name: string;
  role: "student" | "family" | "staff" | "admin";
};

type Section = {
  id: string;
  label: string;
  icon: any;
};

const adminSections: Section[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "staff", label: "Staff", icon: Users },
  { id: "academics", label: "Academics", icon: BookOpen },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grades", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "email", label: "Email Center", icon: Mail },
  { id: "settings", label: "Settings", icon: Settings },
];

const staffSections: Section[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "academics", label: "Academics", icon: BookOpen },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grades", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
];

const tables: Record<string, string> = {
  students: "students",
  staff: "staff",
  academics: "courses",
  attendance: "attendance",
  grades: "grade_records",
  announcements: "announcements",
  settings: "school_settings",
};

const columns: Record<string, string[]> = {
  students: [
    "student_number",
    "first_name",
    "last_name",
    "grade_level",
    "homeroom",
    "enrollment_status",
  ],
  staff: [
    "employee_number",
    "department",
    "job_title",
    "employment_status",
  ],
  academics: [
    "course_code",
    "name",
    "department",
    "credits",
    "is_active",
  ],
  attendance: [
    "student_id",
    "course_id",
    "attendance_date",
    "status",
    "notes",
  ],
  grades: [
    "student_id",
    "course_id",
    "assignment_name",
    "category",
    "score",
    "points_possible",
  ],
  announcements: [
    "title",
    "audience",
    "is_published",
    "published_at",
  ],
  settings: [
    "school_name",
    "school_motto",
    "school_year",
    "timezone",
  ],
};

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [active, setActive] = useState("overview");
  const [records, setRecords] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");

  const displayName =
    profile?.full_name?.trim() ||
    profile?.username ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "User";

  const roleLabel = {
    admin: "Administrator",
    staff: "Staff",
    student: "Student",
    family: "Family",
  }[profile?.role || "student"];

  const isAdmin = profile?.role === "admin";
  const isStaff = profile?.role === "staff";

  const sections = isAdmin
    ? adminSections
    : isStaff
      ? staffSections
      : [];

  async function loadProfile(authUser: any) {
    const { data, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, full_name, role")
      .eq("id", authUser.id)
      .single();

    if (profileError) {
      setError(profileError.message);
      setProfile(null);
      return;
    }

    setProfile(data);

    if (!data.full_name?.trim()) {
      const metadataName =
        authUser.user_metadata?.full_name ||
        authUser.user_metadata?.name ||
        "";

      if (metadataName) {
        await supabase
          .from("profiles")
          .update({ full_name: metadataName })
          .eq("id", authUser.id);

        setProfile({
          ...data,
          full_name: metadataName,
        });
      }
    }
  }

  async function loadCounts() {
    const tableNames = [
      "students",
      "staff",
      "courses",
      "attendance",
      "grade_records",
      "announcements",
    ];

    const results = await Promise.all(
      tableNames.map(async (table) => {
        const { count } = await supabase
          .from(table)
          .select("*", { count: "exact", head: true });

        return [table, count || 0] as const;
      })
    );

    setCounts(Object.fromEntries(results));
  }

  async function loadRecords(section: string) {
    const table = tables[section];

    if (!table) {
      setRecords([]);
      return;
    }

    setLoading(true);
    setError("");

    let query = supabase.from(table).select("*");

    if (section === "announcements") {
      query = query.order("created_at", { ascending: false });
    } else if (section === "attendance") {
      query = query.order("attendance_date", { ascending: false });
    } else {
      query = query.order("created_at", { ascending: false });
    }

    const { data, error: queryError } = await query.limit(200);

    if (queryError) {
      setError(queryError.message);
      setRecords([]);
    } else {
      setRecords(data || []);
    }

    setLoading(false);
  }

  async function refreshDashboard() {
    setLoading(true);
    setError("");

    await loadCounts();

    if (active !== "overview" && active !== "email") {
      await loadRecords(active);
    } else {
      setLoading(false);
    }
  }

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      const { data } = await supabase.auth.getSession();

      if (!mounted) return;

      if (!data.session?.user) {
        setLoading(false);
        return;
      }

      setUser(data.session.user);
      await loadProfile(data.session.user);
      await loadCounts();

      if (!mounted) return;
      setLoading(false);
    }

    initialize();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      if (!session?.user) {
        setUser(null);
        setProfile(null);
        setLoading(false);
      } else {
        setUser(session.user);

        setTimeout(async () => {
          if (!mounted) return;
          await loadProfile(session.user);
          await loadCounts();
          if (mounted) setLoading(false);
        }, 0);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (profile && active !== "overview" && active !== "email") {
      loadRecords(active);
    }
  }, [active, profile]);

  async function signIn() {
    setError("");

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) setError(error.message);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setActive("overview");
  }

  function navigate(section: string) {
    setActive(section);
    setSearch("");
    setMenuOpen(false);
    setError("");
  }

  const filteredRecords = records.filter((record) =>
    Object.values(record).some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  );

  const stats = [
    {
      label: "Students",
      value: counts.students || 0,
      icon: GraduationCap,
    },
    {
      label: "Staff",
      value: counts.staff || 0,
      icon: Users,
    },
    {
      label: "Courses",
      value: counts.courses || 0,
      icon: BookOpen,
    },
    {
      label: "Attendance Records",
      value: counts.attendance || 0,
      icon: CalendarCheck,
    },
  ];

  if (loading && !user) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <School size={42} />
          <h1>DoodleSIS</h1>
          <p>Loading your school system...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <div className="auth-logo">
            <School size={48} />
          </div>

          <h1>DoodleSIS</h1>
          <p>Stone Bridge High School</p>

          <button className="primary-button" onClick={signIn}>
            Sign in with Discord
          </button>

          {error && <p className="error-message">{error}</p>}
        </div>
      </main>
    );
  }

  if (loading || !profile) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <School size={42} />
          <h1>DoodleSIS</h1>
          <p>Loading your school profile...</p>
          {error && <p className="error-message">{error}</p>}
        </div>
      </main>
    );
  }

  if (profile.role === "student") {
    return <StudentPortal profileId={user.id} />;
  }

  if (profile.role === "family") {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <School size={42} />
          <h1>Welcome, {displayName}</h1>
          <p>Family Portal</p>
          <p>
            Your family account is signed in. A linked student record is
            needed before family information can be displayed.
          </p>
          <button className="primary-button" onClick={signOut}>
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="sis-shell">
      {menuOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <School size={29} />
          </div>
          <div>
            <h1>DoodleSIS</h1>
            <p>Stone Bridge High</p>
          </div>
        </div>

        <div className="profile-card">
          <div className="profile-avatar">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="profile-name">{displayName}</p>
            <p className="profile-role">{roleLabel}</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <p className="nav-heading">MAIN MENU</p>

          {sections.map((section) => {
            const Icon = section.icon;

            return (
              <button
                key={section.id}
                onClick={() => navigate(section.id)}
                className={`nav-item ${
                  active === section.id ? "active" : ""
                }`}
              >
                <Icon size={19} />
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button className="logout-button" onClick={signOut}>
            <LogOut size={19} />
            <span>Sign Out</span>
          </button>
          <p className="sidebar-version">DoodleSIS • SHS</p>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation"
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <div>
              <p className="breadcrumb">
                Stone Bridge High School /{" "}
                {sections.find((item) => item.id === active)?.label}
              </p>
              <h2>
                {sections.find((item) => item.id === active)?.label}
              </h2>
            </div>
          </div>

          <div className="topbar-user">
            <div className="topbar-user-info">
              <p>{displayName}</p>
              <span>{roleLabel}</span>
            </div>
            <div className="avatar">
              {displayName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="content-area">
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          {active === "overview" && (
            <>
              <section className="welcome-banner">
                <div>
                  <p className="welcome-eyebrow">
                    SCHOOL MANAGEMENT SYSTEM
                  </p>
                  <h1>Welcome back, {displayName}!</h1>
                  <p>
                    Welcome to the Stone Bridge High School dashboard.
                    Manage school information from one place.
                  </p>
                </div>
                <div className="welcome-icon">
                  <School size={58} />
                </div>
              </section>

              <section className="stats-grid">
                {stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div className="stat-card" key={stat.label}>
                      <div className="stat-card-top">
                        <p>{stat.label}</p>
                        <Icon size={23} />
                      </div>
                      <h2>{stat.value}</h2>
                    </div>
                  );
                })}
              </section>

              <section className="overview-grid">
                <div className="overview-card">
                  <div className="section-heading">
                    <div>
                      <h2>Quick Access</h2>
                      <p>Go directly to a school management section.</p>
                    </div>

                    <button
                      className="refresh-button"
                      onClick={refreshDashboard}
                    >
                      <RefreshCw size={16} />
                      Refresh
                    </button>
                  </div>

                  <div className="quick-links">
                    {sections
                      .filter((section) => section.id !== "overview")
                      .map((section) => {
                        const Icon = section.icon;

                        return (
                          <button
                            key={section.id}
                            className="quick-link"
                            onClick={() => navigate(section.id)}
                          >
                            <Icon size={21} />
                            <span>{section.label}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </section>
            </>
          )}

          {active === "email" && isAdmin && <EmailCenter />}

          {active !== "overview" && active !== "email" && (
            <section className="records-card">
              <div className="records-header">
                <div>
                  <h1>
                    {sections.find((item) => item.id === active)?.label}
                  </h1>
                  <p>Manage and review school records.</p>
                </div>

                <button
                  className="refresh-button"
                  onClick={() => loadRecords(active)}
                >
                  <RefreshCw size={16} />
                  Refresh
                </button>
              </div>

              <div className="search-box">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search records..."
                />
              </div>

              {loading ? (
                <div className="empty-state">
                  <RefreshCw size={24} />
                  <p>Loading records...</p>
                </div>
              ) : filteredRecords.length === 0 ? (
                <div className="empty-state">
                  <ClipboardList size={28} />
                  <p>No records found.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {columns[active]?.map((column) => (
                          <th key={column}>
                            {column.replaceAll("_", " ")}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRecords.map((record, index) => (
                        <tr key={record.id || index}>
                          {columns[active]?.map((column) => (
                            <td key={column}>
                              {typeof record[column] === "boolean"
                                ? record[column]
                                  ? "Yes"
                                  : "No"
                                : record[column] == null
                                  ? "—"
                                  : String(record[column])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <footer className="footer">
            <p>
              DoodleSIS · Stone Bridge High School
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}
