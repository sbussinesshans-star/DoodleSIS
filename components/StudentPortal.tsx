
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Student = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  student_number: string | null;
  grade_level: string | number | null;
};

export default function StudentPortal({
  profileId,
}: {
  profileId: string;
}) {
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadStudent() {
      const { data, error } = await supabase
        .from("students")
        .select("id, first_name, last_name, student_number, grade_level")
        .eq("profile_id", profileId)
        .maybeSingle();

      if (error) {
        setError(error.message);
      } else {
        setStudent(data);
      }

      setLoading(false);
    }

    loadStudent();
  }, [profileId]);

  if (loading) {
    return <main>Loading your student portal...</main>;
  }

  if (error) {
    return <main>Unable to load student information: {error}</main>;
  }

  if (!student) {
    return <main>No student record is linked to this account.</main>;
  }

  return (
    <main style={{ padding: 24 }}>
      <h1>
        Welcome, {student.first_name || "Student"}!
      </h1>

      <p>Stone Bridge High School</p>

      <section>
        <h2>My Information</h2>
        <p>
          Name: {student.first_name} {student.last_name}
        </p>
        <p>Student Number: {student.student_number || "Not assigned"}</p>
        <p>Grade: {student.grade_level ?? "Not assigned"}</p>
      </section>

      <section>
        <h2>Student Dashboard</h2>
        <p>Your courses, grades, attendance, and school announcements will appear here.</p>
      </section>
    </main>
  );
}
