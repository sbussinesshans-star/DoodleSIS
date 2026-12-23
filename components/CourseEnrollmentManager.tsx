
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";

type Props = {
  isAdmin: boolean;
};

type Choice = {
  id: string;
  label: string;
};

type StudentRelation = {
  first_name: string | null;
  last_name: string | null;
  student_number: string | null;
} | null;

type CourseRelation = {
  course_code: string | null;
  name: string;
} | null;

type TermRelation = {
  name: string;
} | null;

type StaffRelation = {
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
} | null;

type Enrollment = {
  id: string;
  student_id: string;
  course_id: string;
  term_id: string | null;
  staff_id: string | null;
  section: string | null;
  students?: StudentRelation;
  courses?: CourseRelation;
  academic_terms?: TermRelation;
  staff?: StaffRelation;
};

type EnrollmentQueryRow = Omit<
  Enrollment,
  "students" | "courses" | "academic_terms" | "staff"
> & {
  students?: StudentRelation | StudentRelation[];
  courses?: CourseRelation | CourseRelation[];
  academic_terms?: TermRelation | TermRelation[];
  staff?: StaffRelation | StaffRelation[];
};

function normalizeRelation<T>(
  relation: T | T[] | null | undefined
): T | null {
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }

  return relation ?? null;
}

export default function CourseEnrollmentManager({ isAdmin }: Props) {
  const [students, setStudents] = useState<Choice[]>([]);
  const [courses, setCourses] = useState<Choice[]>([]);
  const [terms, setTerms] = useState<Choice[]>([]);
  const [staff, setStaff] = useState<Choice[]>([]);
  const [rows, setRows] = useState<Enrollment[]>([]);
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [termId, setTermId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [section, setSection] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    if (!isAdmin) {
      setRows([]);
      setStudents([]);
      setCourses([]);
      setTerms([]);
      setStaff([]);
      return;
    }

    setError("");

    const [
      studentResult,
      courseResult,
      termResult,
      staffResult,
      enrollmentResult,
    ] = await Promise.all([
      supabase
        .from("students")
        .select("id,student_number,first_name,last_name")
        .eq("enrollment_status", "active")
        .order("last_name"),

      supabase
        .from("courses")
        .select("id,course_code,name")
        .eq("is_active", true)
        .order("name"),

      supabase
        .from("academic_terms")
        .select("id,name,is_current")
        .order("starts_on", { ascending: false }),

      supabase
        .from("staff")
        .select("id,first_name,last_name,job_title")
        .eq("employment_status", "active")
        .order("last_name"),

      supabase
        .from("student_courses")
        .select(
          "id,student_id,course_id,term_id,staff_id,section,students(first_name,last_name,student_number),courses(course_code,name),academic_terms(name),staff(first_name,last_name,job_title)"
        )
        .order("created_at", { ascending: false }),
    ]);

    const failed = [
      studentResult,
      courseResult,
      termResult,
      staffResult,
      enrollmentResult,
    ].find((result) => result.error);

    if (failed?.error) {
      throw failed.error;
    }

    setStudents(
      (studentResult.data || []).map((student: any) => ({
        id: student.id,
        label: `${student.first_name || ""} ${
          student.last_name || ""
        } (${student.student_number || "No student #"})`.trim(),
      }))
    );

    setCourses(
      (courseResult.data || []).map((course: any) => ({
        id: course.id,
        label: `${course.course_code || "Course"} — ${course.name}`,
      }))
    );

    setTerms(
      (termResult.data || []).map((term: any) => ({
        id: term.id,
        label: `${term.name}${term.is_current ? " (Current)" : ""}`,
      }))
    );

    setStaff(
      (staffResult.data || []).map((member: any) => ({
        id: member.id,
        label: `${member.first_name || ""} ${
          member.last_name || ""
        }${member.job_title ? ` — ${member.job_title}` : ""}`.trim(),
      }))
    );

    const normalizedRows: Enrollment[] = (
      (enrollmentResult.data || []) as EnrollmentQueryRow[]
    ).map((row) => ({
      id: row.id,
      student_id: row.student_id,
      course_id: row.course_id,
      term_id: row.term_id,
      staff_id: row.staff_id,
      section: row.section,
      students: normalizeRelation(row.students),
      courses: normalizeRelation(row.courses),
      academic_terms: normalizeRelation(row.academic_terms),
      staff: normalizeRelation(row.staff),
    }));

    setRows(normalizedRows);
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;

    load().catch((err) =>
      setError(err.message || "Unable to load course enrollments.")
    );
  }, [isAdmin, load]);

  async function addEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isAdmin || !studentId || !courseId) return;

    setBusy(true);
    setError("");
    setSuccess("");

    const { error: insertError } = await supabase
      .from("student_courses")
      .insert({
        student_id: studentId,
        course_id: courseId,
        term_id: termId || null,
        staff_id: staffId || null,
        section: section.trim() || null,
      });

    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "This student is already enrolled in that course, term, and section."
          : insertError.message
      );
    } else {
      setSuccess("Student assigned to the course successfully.");

      setStudentId("");
      setCourseId("");
      setTermId("");
      setStaffId("");
      setSection("");
      setShowForm(false);

      try {
        await load();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Enrollment saved, but the list could not refresh."
        );
      }
    }

    setBusy(false);
  }

  async function removeEnrollment(row: Enrollment) {
    if (!isAdmin) return;

    if (!window.confirm("Remove this student from the selected course?")) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("student_courses")
      .delete()
      .eq("id", row.id);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setSuccess("Course enrollment removed.");

      try {
        await load();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Enrollment removed, but the list could not refresh."
        );
      }
    }

    setBusy(false);
  }

  if (!isAdmin) {
    return (
      <section className="records-card" style={{ padding: 22 }}>
        <h1>Course Enrollments</h1>
        <p>You do not have permission to manage course enrollments.</p>
      </section>
    );
  }

  return (
    <section className="records-card" style={{ padding: 22 }}>
      <div className="section-heading">
        <div>
          <h1>Course Enrollments</h1>
          <p>Assign students to courses and instructors.</p>
        </div>

        <div className="section-actions">
          <button
            className="refresh-button"
            onClick={() => load()}
            disabled={busy}
          >
            <RefreshCw size={16} /> Refresh
          </button>

          <button
            className="primary-button"
            onClick={() => setShowForm((value) => !value)}
          >
            <Plus size={17} /> Assign Student
          </button>
        </div>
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

      {showForm && (
        <form onSubmit={addEnrollment} className="management-form">
          <div className="form-heading">
            <h2>Assign a student to a course</h2>

            <button
              type="button"
              className="icon-button"
              onClick={() => setShowForm(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="management-fields">
            <label>
              <span>Student *</span>
              <select
                required
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
              >
                <option value="">Select student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Course *</span>
              <select
                required
                value={courseId}
                onChange={(event) => setCourseId(event.target.value)}
              >
                <option value="">Select course</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Academic term</span>
              <select
                value={termId}
                onChange={(event) => setTermId(event.target.value)}
              >
                <option value="">No term selected</option>
                {terms.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Instructor</span>
              <select
                value={staffId}
                onChange={(event) => setStaffId(event.target.value)}
              >
                <option value="">No instructor assigned</option>
                {staff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Section</span>
              <input
                value={section}
                onChange={(event) => setSection(event.target.value)}
                placeholder="Example: A or Period 2"
              />
            </label>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="refresh-button"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

            <button
              className="primary-button"
              disabled={busy || !students.length || !courses.length}
            >
              {busy ? "Saving..." : "Save Enrollment"}
            </button>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <div className="empty-state">
          No course enrollments yet. Use “Assign Student” to create the first
          enrollment.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Student #</th>
                <th>Course</th>
                <th>Term</th>
                <th>Instructor</th>
                <th>Section</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    {`${row.students?.first_name || ""} ${
                      row.students?.last_name || ""
                    }`.trim() || "Unknown student"}
                  </td>

                  <td>{row.students?.student_number || "—"}</td>

                  <td>
                    {`${row.courses?.course_code || ""} — ${
                      row.courses?.name || "Unknown course"
                    }`}
                  </td>

                  <td>{row.academic_terms?.name || "—"}</td>

                  <td>
                    {`${row.staff?.first_name || ""} ${
                      row.staff?.last_name || ""
                    }`.trim() || "—"}
                  </td>

                  <td>{row.section || "—"}</td>

                  <td>
                    <button
                      className="row-action-button"
                      onClick={() => removeEnrollment(row)}
                      disabled={busy}
                      aria-label="Remove enrollment"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <style jsx>{`
        .row-action-button {
          border: 1px solid #dbe2ea;
          background: #fff;
          border-radius: 7px;
          padding: 7px;
          cursor: pointer;
        }
      `}</style>
    </section>
  );
}
