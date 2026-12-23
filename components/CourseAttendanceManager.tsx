
"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import { supabase } from "../lib/supabase";

type Props = {
  profileId: string;
  isAdmin: boolean;
};

type Course = {
  id: string;
  course_code: string | null;
  name: string;
};

type Student = {
  id: string;
  student_number: string | null;
  first_name: string | null;
  last_name: string | null;
  preferred_name: string | null;
};

type AttendanceEntry = {
  status: "present" | "absent" | "tardy" | "excused";
  notes: string;
};

function localDateValue() {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function CourseAttendanceManager({
  profileId,
  isAdmin,
}: Props) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [staffId, setStaffId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(localDateValue());
  const [roster, setRoster] = useState<Student[]>([]);
  const [entries, setEntries] = useState<Record<string, AttendanceEntry>>({});
  const [busy, setBusy] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadCourses = useCallback(async () => {
    setLoadingCourses(true);
    setError("");

    try {
      if (isAdmin) {
        const { data, error: queryError } = await supabase
          .from("courses")
          .select("id,course_code,name")
          .eq("is_active", true)
          .order("name");

        if (queryError) throw queryError;

        setCourses(data || []);
        setStaffId("");
        return;
      }

      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("profile_id", profileId)
        .eq("employment_status", "active")
        .eq("account_link_status", "linked")
        .maybeSingle();

      if (staffError) throw staffError;

      if (!staffRecord) {
        setCourses([]);
        setStaffId("");
        throw new Error("Your active staff record could not be found.");
      }

      setStaffId(staffRecord.id);

      const { data: enrollmentData, error: enrollmentError } = await supabase
        .from("student_courses")
        .select("course_id,courses!inner(id,course_code,name,is_active)")
        .eq("staff_id", staffRecord.id)
        .eq("courses.is_active", true);

      if (enrollmentError) throw enrollmentError;

      const uniqueCourses = new Map<string, Course>();

      for (const enrollment of (enrollmentData || []) as any[]) {
        const relation = Array.isArray(enrollment.courses)
          ? enrollment.courses[0]
          : enrollment.courses;

        if (relation?.id) {
          uniqueCourses.set(relation.id, {
            id: relation.id,
            course_code: relation.course_code,
            name: relation.name,
          });
        }
      }

      const assignedCourses = Array.from(uniqueCourses.values()).sort(
        (a, b) => a.name.localeCompare(b.name)
      );

      setCourses(assignedCourses);

      if (!assignedCourses.some((course) => course.id === courseId)) {
        setCourseId("");
        setRoster([]);
        setEntries({});
      }
    } finally {
      setLoadingCourses(false);
    }
  }, [isAdmin, profileId, courseId]);

  const loadRoster = useCallback(async () => {
    if (!courseId || !attendanceDate) {
      setRoster([]);
      setEntries({});
      return;
    }

    if (!isAdmin && !staffId) {
      setRoster([]);
      setEntries({});
      return;
    }

    setLoadingRoster(true);
    setError("");
    setSuccess("");

    try {
      let enrollmentQuery = supabase
        .from("student_courses")
        .select(
          "student_id,students!inner(id,student_number,first_name,last_name,preferred_name)"
        )
        .eq("course_id", courseId);

      if (!isAdmin) {
        enrollmentQuery = enrollmentQuery.eq("staff_id", staffId);
      }

      const [enrollmentResult, attendanceResult] = await Promise.all([
        enrollmentQuery,
        supabase
          .from("attendance")
          .select("id,student_id,status,notes")
          .eq("course_id", courseId)
          .eq("attendance_date", attendanceDate),
      ]);

      if (enrollmentResult.error) throw enrollmentResult.error;
      if (attendanceResult.error) throw attendanceResult.error;

      const unique = new Map<string, Student>();

      for (const enrollment of (enrollmentResult.data || []) as any[]) {
        const student = Array.isArray(enrollment.students)
          ? enrollment.students[0]
          : enrollment.students;

        if (student?.id) {
          unique.set(student.id, student as Student);
        }
      }

      const nextRoster = Array.from(unique.values()).sort((a, b) =>
        `${a.last_name || ""} ${a.first_name || ""}`.localeCompare(
          `${b.last_name || ""} ${b.first_name || ""}`
        )
      );

      const nextEntries: Record<string, AttendanceEntry> = {};

      for (const student of nextRoster) {
        const existing = (attendanceResult.data || []).find(
          (row: any) => row.student_id === student.id
        ) as any;

        nextEntries[student.id] = {
          status: existing?.status || "present",
          notes: existing?.notes || "",
        };
      }

      setRoster(nextRoster);
      setEntries(nextEntries);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the course roster."
      );
      setRoster([]);
      setEntries({});
    } finally {
      setLoadingRoster(false);
    }
  }, [courseId, attendanceDate, staffId, isAdmin]);

  useEffect(() => {
    loadCourses().catch((err) => {
      setError(err.message || "Unable to load courses.");
      setLoadingCourses(false);
    });
  }, [loadCourses]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  function updateEntry(
    studentId: string,
    patch: Partial<AttendanceEntry>
  ) {
    setEntries((current) => ({
      ...current,
      [studentId]: {
        ...current[studentId],
        ...patch,
      },
    }));
  }

  async function saveAttendance() {
    if (!courseId || !attendanceDate || roster.length === 0) return;
    if (!isAdmin && !staffId) return;

    setBusy(true);
    setError("");
    setSuccess("");

    const payload = roster.map((student) => ({
      student_id: student.id,
      course_id: courseId,
      attendance_date: attendanceDate,
      status: entries[student.id]?.status || "present",
      notes: entries[student.id]?.notes.trim() || null,
      recorded_by: profileId,
    }));

    try {
      const { error: saveError } = await supabase
        .from("attendance")
        .upsert(payload, {
          onConflict: "student_id,course_id,attendance_date",
        });

      if (saveError) throw saveError;

      setSuccess(
        `Attendance saved for ${roster.length} student${
          roster.length === 1 ? "" : "s"
        }.`
      );

      await loadRoster();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save attendance."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="records-card" style={{ padding: 22 }}>
      <div className="section-heading">
        <div>
          <h1>Course Attendance</h1>
          <p>
            {isAdmin
              ? "Select a course to load its enrolled students and record attendance."
              : "Select one of your assigned courses to record attendance."}
          </p>
        </div>

        <button
          className="refresh-button"
          onClick={() => {
            loadCourses();
            loadRoster();
          }}
          disabled={loadingCourses || loadingRoster || busy}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <p
          role="alert"
          style={{
            color: "#b91c1c",
            background: "#fef2f2",
            padding: 12,
            borderRadius: 8,
          }}
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          style={{
            color: "#047857",
            background: "#ecfdf5",
            padding: 12,
            borderRadius: 8,
          }}
        >
          {success}
        </p>
      )}

      <div className="attendance-controls">
        <label>
          <span>Course</span>

          <select
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            disabled={loadingCourses}
          >
            <option value="">
              {loadingCourses ? "Loading courses..." : "Select course"}
            </option>

            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.course_code || "Course"} — {course.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Attendance date</span>
          <input
            type="date"
            value={attendanceDate}
            onChange={(event) => setAttendanceDate(event.target.value)}
          />
        </label>
      </div>

      {!loadingCourses && !isAdmin && courses.length === 0 ? (
        <div className="empty-state">
          You do not currently have any assigned courses.
        </div>
      ) : !courseId ? (
        <div className="empty-state">
          Choose a course to load its roster.
        </div>
      ) : loadingRoster ? (
        <div className="empty-state">
          Loading course roster...
        </div>
      ) : roster.length === 0 ? (
        <div className="empty-state">
          No students are assigned to this course yet. Add students in Course
          Enrollments first.
        </div>
      ) : (
        <>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student #</th>
                  <th>Status</th>
                  <th>Notes</th>
                </tr>
              </thead>

              <tbody>
                {roster.map((student) => (
                  <tr key={student.id}>
                    <td>
                      {student.preferred_name || student.first_name}{" "}
                      {student.last_name}
                    </td>

                    <td>{student.student_number || "—"}</td>

                    <td>
                      <select
                        aria-label={`Attendance status for ${student.first_name} ${student.last_name}`}
                        value={entries[student.id]?.status || "present"}
                        onChange={(event) =>
                          updateEntry(student.id, {
                            status: event.target.value as AttendanceEntry["status"],
                          })
                        }
                      >
                        <option value="present">Present</option>
                        <option value="absent">Absent</option>
                        <option value="tardy">Tardy</option>
                        <option value="excused">Excused</option>
                      </select>
                    </td>

                    <td>
                      <input
                        aria-label={`Attendance notes for ${student.first_name} ${student.last_name}`}
                        value={entries[student.id]?.notes || ""}
                        onChange={(event) =>
                          updateEntry(student.id, {
                            notes: event.target.value,
                          })
                        }
                        placeholder="Optional note"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="attendance-footer">
            <span>{roster.length} enrolled students</span>

            <button
              className="primary-button"
              onClick={saveAttendance}
              disabled={busy}
            >
              <Save size={16} />
              {busy ? "Saving..." : "Save Attendance"}
            </button>
          </div>
        </>
      )}

      <style jsx>{`
        .attendance-controls {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 12px;
          margin: 18px 0;
        }

        .attendance-controls label {
          display: flex;
          flex-direction: column;
          gap: 7px;
          font-size: 13px;
          font-weight: 600;
        }

        .attendance-controls input,
        .attendance-controls select,
        .data-table select,
        .data-table input {
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 9px;
          background: #fff;
          color: #1e293b;
          font: inherit;
        }

        .attendance-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          margin-top: 16px;
          color: #64748b;
          font-size: 13px;
        }
      `}</style>
    </section>
  );
}
