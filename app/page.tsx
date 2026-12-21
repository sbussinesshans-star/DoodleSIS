
"use client";

import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Megaphone,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  Bell,
  School,
  ArrowUpRight,
  Database,
} from "lucide-react";
import { supabase } from "../lib/supabase";

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "staff", label: "Staff", icon: Users },
  { id: "academics", label: "Academics", icon: BookOpen },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "grades", label: "Grades", icon: ClipboardList },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "settings", label: "Settings", icon: Settings },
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

const stats = [
  { label: "Total Students", key: "students", icon: GraduationCap },
  { label: "Staff Members", key: "staff", icon: Users },
  { label: "Courses", key: "courses", icon: BookOpen },
  { label: "Attendance Records", key: "attendance", icon: CalendarCheck },
];

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [active, setActive] = useState("overview");
  const [records, setRecords] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function loadProfile(currentUser: any) {
      setUser(currentUser);

      if (!currentUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .single();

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

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !profile || active === "overview") return;

    async function loadSection() {
      setRecords([]);
      setError("");
      setLoading(true);

      const table = tables[active];

      if (!table) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from(table)
        .select("*")
        .limit(50);

      if (error) setError(error.message);
      else setRecords(data || []);

      setLoading(false);
    }

    loadSection();
  }, [active, user, profile]);

  useEffect(() => {
    if (!user || !profile) return;

    async function loadCounts() {
      const results = await Promise.all(
        ["students", "staff", "courses", "attendance", "announcements"].map(
          async (table) => {
            const { count } = await supabase
              .from(table)
              .select("*", { count: "exact", head: true });

            return [table, count || 0] as const;
          }
        )
      );

      setCounts(Object.fromEntries(results));
    }

    loadCounts();
  }, [user, profile]);

  async function signIn() {
    await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: window.location.origin },
    });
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
  }

  const currentSection = sections.find((s) => s.id === active);
  const columns = records.length
    ? Object.keys(records[0]).filter(
        (key) => key !== "created_at" && key !== "updated_at"
      ).slice(0, 6)
    : [];

  const filteredRecords = records.filter((record) =>
    columns.some((key) =>
      String(record[key] ?? "").toLowerCase().includes(search.toLowerCase())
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
            Continue with Discord
            <ArrowUpRight size={18} />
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
          <p>Your profile could not be loaded. Please contact your administrator.</p>
          <button className="login-button" onClick={signOut}>Sign out</button>
        </div>
      </main>
    );
  }

  return (
    <main className="sis-shell">
      {menuOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">SB</div>
          <div>
            <strong>STONE BRIDGE</strong>
            <span>HIGH SCHOOL</span>
          </div>
          <button className="close-menu" onClick={() => setMenuOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <button
                key={section.id}
                onClick={() => navigate(section.id)}
                className={`nav-item ${active === section.id ? "nav-item-active" : ""}`}
              >
                <Icon size={19} />
                <span>{section.label}</span>
                {active === section.id && <span className="active-indicator" />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-card">
            <div className="avatar">
              {(profile.username || "U").charAt(0).toUpperCase()}
            </div>
            <div className="profile-info">
              <strong>{profile.username || "User"}</strong>
              <span>{profile.role || "Member"}</span>
            </div>
            <button className="logout-button" onClick={signOut} title="Sign out">
              <LogOut size={18} />
            </button>
          </div>
          <div className="sidebar-version">DOODLESIS · SCHOOL PORTAL</div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-toggle" onClick={() => setMenuOpen(true)}>
              <Menu size={22} />
            </button>
            <div>
              <div className="breadcrumb">DoodleSIS / {currentSection?.label}</div>
              <h1>{currentSection?.label}</h1>
            </div>
          </div>
          <div className="topbar-right">
            <div className="school-status">
              <span className="status-dot" />
              School workspace
            </div>
            <div className="topbar-avatar">
              {(profile.username || "U").charAt(0).toUpperCase()}
            </div>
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
                <div className="welcome-symbol">
                  <School size={76} strokeWidth={1.2} />
                </div>
              </section>

              <div className="section-heading">
                <div>
                  <span className="eyebrow">AT A GLANCE</span>
                  <h2>School overview</h2>
                </div>
                <span className="updated-label">
                  <span className="status-dot" /> Live database totals
                </span>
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
                  <div className="card-heading">
                    <div>
                      <span className="eyebrow">NAVIGATION</span>
                      <h3>Quick access</h3>
                    </div>
                  </div>
                  <div className="quick-links">
                    {sections.slice(1, 5).map((section) => {
                      const Icon = section.icon;
                      return (
                        <button
                          key={section.id}
                          className="quick-link"
                          onClick={() => navigate(section.id)}
                        >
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
                    <div>
                      <span className="eyebrow">SYSTEM</span>
                      <h3>Workspace information</h3>
                    </div>
                    <Database size={21} className="muted-icon" />
                  </div>
                  <div className="system-row">
                    <span>School</span>
                    <strong>Stone Bridge High</strong>
                  </div>
                  <div className="system-row">
                    <span>Platform</span>
                    <strong>DoodleSIS</strong>
                  </div>
                  <div className="system-row">
                    <span>Account role</span>
                    <strong className="role-pill">{profile.role || "Member"}</strong>
                  </div>
                  <div className="system-note">
                    <span className="status-dot" />
                    Connected to school workspace
                  </div>
                </section>
              </div>
            </>
          ) : (
            <section className="content-card records-card">
              <div className="records-heading">
                <div>
                  <span className="eyebrow">SCHOOL DATABASE</span>
                  <h2>{currentSection?.label}</h2>
                  <p>Browse records stored in this section.</p>
                </div>
                <div className="record-count">
                  {records.length} loaded records
                </div>
              </div>

              <div className="table-toolbar">
                <div className="search-box">
                  <Search size={18} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search records..."
                  />
                </div>
              </div>

              {loading ? (
                <div className="empty-state">
                  <div className="empty-icon"><Database size={25} /></div>
                  <h3>Loading records</h3>
                  <p>Please wait while the database is being loaded.</p>
                </div>
              ) : error ? (
                <div className="empty-state">
                  <h3>Unable to load records</h3>
                  <p className="error">{error}</p>
                </div>
              ) : records.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Database size={25} /></div>
                  <h3>No records yet</h3>
                  <p>There are currently no records in this section.</p>
                </div>
              ) : filteredRecords.length === 0 ? (
                <div className="empty-state">
                  <h3>No matching records</h3>
                  <p>Try another search term.</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {columns.map((key) => (
                          <th key={key}>{key.replaceAll("_", " ")}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecords.map((record, index) => (
                        <tr key={record.id || index}>
                          {columns.map((key) => (
                            <td key={key}>
                              {String(record[key] ?? "—")}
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

          <footer className="page-footer">
            <span>© {new Date().getFullYear()} Stone Bridge High School</span>
            <span>DoodleSIS · Student Information System</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
