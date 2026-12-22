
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
    } else if (section === "grades") {
      query = query.order("created_at", { ascending: false });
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

  if (loading && !user) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p>Loading DoodleSIS...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border p-8 text-center shadow-lg">
          <div className="flex justify-center mb-5">
            <School size={48} />
          </div>

          <h1 className="text-3xl font-bold">DoodleSIS</h1>
          <p className="mt-2 mb-8">
            Stone Bridge High School
          </p>

          <button
            onClick={signIn}
            className="w-full rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white"
          >
            Sign in with Discord
          </button>

          {error && (
            <p className="mt-4 text-red-600">{error}</p>
          )}
        </div>
      </main>
    );
  }

  if (loading || !profile) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div>
          <p>Loading your school profile...</p>
          {error && <p className="mt-3 text-red-600">{error}</p>}
        </div>
      </main>
    );
  }

  if (profile.role === "student") {
    return <StudentPortal profileId={user.id} />;
  }

  if (profile.role === "family") {
    return (
      <main className="min-h-screen p-8">
        <h1 className="text-2xl font-bold">
          Welcome, {displayName}
        </h1>
        <p>Family Portal</p>
        <p className="mt-4">
          Your family account is signed in. A linked student record is
          needed before family information can be displayed.
        </p>
        <button onClick={signOut} className="mt-6 underline">
          Sign out
        </button>
      </main>
    );
  }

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

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      {menuOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-gray-950 text-white transition-transform lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 p-6">
          <School size={30} className="text-orange-500" />
          <div>
            <h1 className="text-xl font-bold">DoodleSIS</h1>
            <p className="text-xs text-gray-400">Stone Bridge High</p>
          </div>
        </div>

        <div className="border-b border-white/10 p-5">
          <p className="font-semibold">{displayName}</p>
          <p className="mt-1 text-sm text-orange-400">{roleLabel}</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {sections.map((section) => {
            const Icon = section.icon;

            return (
              <button
                key={section.id}
                onClick={() => navigate(section.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition ${
                  active === section.id
                    ? "bg-orange-600 text-white"
                    : "text-gray-300 hover:bg-white/10"
                }`}
              >
                <Icon size={19} />
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-gray-300 hover:bg-white/10"
          >
            <LogOut size={19} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-white px-5 py-4 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation"
            >
              {menuOpen ? <X /> : <Menu />}
            </button>

            <div>
              <h2 className="text-lg font-bold">
                {sections.find((item) => item.id === active)?.label}
              </h2>
              <p className="text-xs text-gray-500">
                Stone Bridge High School
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{displayName}</p>
              <p className="text-xs text-gray-500">{roleLabel}</p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 font-bold text-orange-700">
              {displayName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-5 md:p-8">
          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {active === "overview" && (
            <div className="space-y-7">
              <section className="rounded-2xl bg-gray-950 p-7 text-white shadow-lg">
                <p className="mb-2 text-sm text-orange-400">
                  SCHOOL MANAGEMENT SYSTEM
                </p>

                <h1 className="text-3xl font-bold">
                  Welcome back, {displayName}!
                </h1>

                <p className="mt-3 text-gray-300">
                  Welcome to the Stone Bridge High School dashboard.
                  Manage school information from one place.
                </p>
              </section>

              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div
                      key={stat.label}
                      className="rounded-2xl border bg-white p-5 shadow-sm"
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <p className="text-sm text-gray-500">
                          {stat.label}
                        </p>
                        <Icon className="text-orange-600" size={22} />
                      </div>

                      <p className="text-3xl font-bold">{stat.value}</p>
                    </div>
                  );
                })}
              </section>

              <section className="rounded-2xl border bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-xl font-bold">Quick Access</h2>
                  <button
                    onClick={refreshDashboard}
                    className="flex items-center gap-2 text-sm text-orange-700"
                  >
                    <RefreshCw size={16} />
                    Refresh
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {sections
                    .filter((section) => section.id !== "overview")
                    .map((section) => {
                      const Icon = section.icon;

                      return (
                        <button
                          key={section.id}
                          onClick={() => navigate(section.id)}
                          className="flex items-center gap-3 rounded-xl border p-4 text-left transition hover:border-orange-400 hover:bg-orange-50"
                        >
                          <Icon className="text-orange-600" />
                          <span className="font-semibold">
                            {section.label}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>
            </div>
          )}

          {active === "email" && isAdmin && <EmailCenter />}

          {active !== "overview" && active !== "email" && (
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h1 className="text-2xl font-bold">
                    {sections.find((item) => item.id === active)?.label}
                  </h1>
                  <p className="mt-1 text-sm text-gray-500">
                    Manage and review school records.
                  </p>
                </div>

                <button
                  onClick={() => loadRecords(active)}
                  className="flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm hover:bg-gray-50"
                >
                  <RefreshCw size={16} />
                  Refresh
                </button>
              </div>

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search records..."
                className="mb-5 w-full rounded-xl border px-4 py-3 outline-none focus:border-orange-500"
              />

              {loading ? (
                <p className="py-8 text-center text-gray-500">
                  Loading records...
                </p>
              ) : filteredRecords.length === 0 ? (
                <p className="py-8 text-center text-gray-500">
                  No records found.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        {columns[active]?.map((column) => (
                          <th
                            key={column}
                            className="px-4 py-3 font-semibold capitalize"
                          >
                            {column.replaceAll("_", " ")}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRecords.map((record, index) => (
                        <tr
                          key={record.id || index}
                          className="border-b last:border-0 hover:bg-gray-50"
                        >
                          {columns[active]?.map((column) => (
                            <td
                              key={column}
                              className="max-w-xs truncate px-4 py-3"
                            >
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
        </main>
      </div>
    </div>
  );
}
