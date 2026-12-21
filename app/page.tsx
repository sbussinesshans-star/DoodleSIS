"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "students", label: "Students" },
  { id: "staff", label: "Staff" },
  { id: "academics", label: "Academics" },
  { id: "attendance", label: "Attendance" },
  { id: "grades", label: "Grades" },
  { id: "announcements", label: "Announcements" },
  { id: "settings", label: "Settings" },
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

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [active, setActive] = useState("overview");
  const [records, setRecords] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function start() {
      const { data } = await supabase.auth.getSession();

      if (!data.session) {
        setLoading(false);
        return;
      }

      setUser(data.session.user);

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.session.user.id)
        .single();

      setProfile(profileData);
      setLoading(false);
    }

    start();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        if (!session) setProfile(null);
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

      if (error) {
        setError(error.message);
      } else {
        setRecords(data || []);
      }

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
      options: {
        redirectTo: window.location.origin,
      },
    });
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }

  if (loading && !user) {
    return <main className="page"><h2>Loading DoodleSIS...</h2></main>;
  }

  if (!user) {
    return (
      <main className="page">
        <section className="panel">
          <h1>DoodleSIS</h1>
          <p>Stone Bridge High School</p>
          <p>Student Information System</p>
          <button onClick={signIn}>Sign in with Discord</button>
        </section>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="page">
        <h2>Loading your account...</h2>
        <p>If this continues, contact your system administrator.</p>
        <button onClick={signOut}>Sign out</button>
      </main>
    );
  }

  const isAdmin = profile.role === "admin" || profile.role === "staff";

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <h2>SB</h2>
          <strong>STONE BRIDGE HIGH</strong>
          <small>DoodleSIS</small>
        </div>

        <nav>
          {sections.map((section) => (
            <button
              key={section.id}
              className={active === section.id ? "nav-active" : "nav-button"}
              onClick={() => setActive(section.id)}
            >
              {section.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <p>{profile.username || "User"}</p>
          <small>{profile.role}</small>
          <button onClick={signOut}>Sign out</button>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <h1>{sections.find((s) => s.id === active)?.label}</h1>
            <p>Stone Bridge High School · DoodleSIS</p>
          </div>
          <span className="account">{profile.username || "Account"}</span>
        </header>

        {active === "overview" ? (
          <>
            <section className="welcome">
              <h2>Welcome, {profile.username || "User"}</h2>
              <p>Your school information dashboard.</p>
            </section>

            <div className="stats-grid">
              {[
                ["Students", counts.students],
                ["Staff", counts.staff],
                ["Courses", counts.courses],
                ["Attendance Records", counts.attendance],
                ["Announcements", counts.announcements],
              ].map(([label, value]) => (
                <article className="stat-card" key={String(label)}>
                  <p>{label}</p>
                  <h2>{value ?? "—"}</h2>
                </article>
              ))}
            </div>

            <section className="panel">
              <h2>School Administration</h2>
              <p>Choose a section from the left menu to get started.</p>
            </section>
          </>
        ) : (
          <section className="panel">
            <h2>{sections.find((s) => s.id === active)?.label}</h2>

            {loading ? (
              <p>Loading records...</p>
            ) : error ? (
              <p className="error">Unable to load records: {error}</p>
            ) : records.length === 0 ? (
              <p>No records found in this section yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {Object.keys(records[0])
                        .filter((key) => key !== "created_at" && key !== "updated_at")
                        .slice(0, 6)
                        .map((key) => (
                          <th key={key}>{key.replaceAll("_", " ")}</th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record, index) => (
                      <tr key={record.id || index}>
                        {Object.keys(records[0])
                          .filter((key) => key !== "created_at" && key !== "updated_at")
                          .slice(0, 6)
                          .map((key) => (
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

        <footer>
          © Stone Bridge High School · DoodleSIS
        </footer>
      </section>
    </main>
  );
}
