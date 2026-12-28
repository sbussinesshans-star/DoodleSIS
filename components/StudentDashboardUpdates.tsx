"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Megaphone } from "lucide-react";
import { supabase } from "../lib/supabase";

type Props = { profileId: string; role: "student" | "staff"; view?: "overview" | "courses" | "announcements" };
type Announcement = { id: string; title: string; body: string; published_at: string | null; audience: string | null };
type Course = {
  id: string;
  section: string | null;
  staff?: { first_name: string | null; last_name: string | null } | null;
  courses?: { course_code: string | null; name: string; description?: string | null } | null;
  academic_terms?: { name: string } | null;
};

export default function StudentDashboardUpdates({ profileId, role, view = "overview" }: Props) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const audiences = role === "student" ? ["everyone", "students"] : ["everyone", "staff"];
    const announcementResult = await supabase
      .from("announcements")
      .select("id,title,body,published_at,audience")
      .eq("is_published", true)
      .in("audience", audiences)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(8);
    if (announcementResult.error) throw announcementResult.error;
    setAnnouncements((announcementResult.data || []) as Announcement[]);

    if (role === "student") {
      const studentResult = await supabase.from("students").select("id").eq("profile_id", profileId).maybeSingle();
      if (studentResult.error) throw studentResult.error;
      if (!studentResult.data) {
        setCourses([]);
        return;
      }
      const courseResult = await supabase
        .from("student_courses")
        .select("id,section,staff(first_name,last_name),courses(id,course_code,name,description),academic_terms(name)")
        .eq("student_id", studentResult.data.id)
        .order("created_at", { ascending: false });
      if (courseResult.error) throw courseResult.error;
      setCourses((courseResult.data || []) as unknown as Course[]);
    }
  }, [profileId, role]);

  useEffect(() => {
    load().catch((e) => setError(e.message || "Unable to load dashboard updates."));
  }, [load]);

  return (
    <div className="dashboard-updates">
      {role === "student" && view === "courses" && (
        <section className="updates-card">
          <div className="updates-heading"><BookOpen size={20} /><h2>My Courses</h2></div>
          {courses.length === 0 ? <p className="updates-empty">You are not enrolled in any courses yet.</p> : (
            <div className="course-list">{courses.map((item) => (
              <article className="course-item" key={item.id}>
                <strong>{item.courses?.name || "Course"}</strong>
                <span>{item.courses?.course_code || "No course code"}{item.section ? ` · Section ${item.section}` : ""}</span>
                <small>{item.staff ? `Instructor: ${[item.staff.first_name, item.staff.last_name].filter(Boolean).join(" ")}` : "Instructor not assigned"}{item.academic_terms?.name ? ` · ${item.academic_terms.name}` : ""}</small>
              </article>
            ))}</div>
          )}
        </section>
      )}

      {(role === "staff" || view === "announcements") && <section className="updates-card">
        <div className="updates-heading"><Megaphone size={20} /><h2>Announcements</h2></div>
        {announcements.length === 0 ? <p className="updates-empty">There are no new announcements.</p> : (
          <div className="announcement-list">{announcements.map((item) => (
            <article className="announcement-item" key={item.id}>
              <strong>{item.title}</strong>
              <p>{item.body}</p>
              {item.published_at && <small>{new Date(item.published_at).toLocaleString()}</small>}
            </article>
          ))}</div>
        )}
      </section>}
      {error && <p role="alert" className="updates-error">{error}</p>}
      <style jsx>{`
        .dashboard-updates{display:grid;gap:16px;margin:18px 0}
        .updates-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px}
        .updates-heading{display:flex;align-items:center;gap:9px;margin-bottom:12px;color:#1e293b}
        .updates-heading h2{font-size:18px;margin:0}
        .course-list,.announcement-list{display:grid;gap:10px}
        .course-item,.announcement-item{padding:12px;border:1px solid #edf0f4;border-radius:9px;display:grid;gap:5px}
        .course-item span,.course-item small,.announcement-item small{color:#64748b;font-size:13px}
        .announcement-item p{margin:0;white-space:pre-wrap;color:#334155;font-size:14px}
        .updates-empty{color:#64748b;margin:0;font-size:14px}
        .updates-error{color:#b91c1c;background:#fef2f2;padding:10px;border-radius:8px}
      `}</style>
    </div>
  );
}
