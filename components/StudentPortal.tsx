
"use client";

import { useEffect, useState, type FormEvent } from "react";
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

  const [fullName, setFullName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requestSuccess, setRequestSuccess] = useState(false);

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

  async function submitConnectionRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSubmitting(true);
    setRequestMessage("");
    setRequestSuccess(false);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Please sign in again before submitting.");
      }

      const response = await fetch("/api/connection-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          fullName,
          studentNumber,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to submit your request.");
      }

      setRequestSuccess(true);
      setRequestMessage(
        result.message || "Your request was submitted successfully."
      );
    } catch (err) {
      setRequestMessage(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <main>Loading your student portal...</main>;
  }

  if (error) {
    return <main>Unable to load student information: {error}</main>;
  }

  if (!student) {
    return (
      <main style={{ padding: 24, maxWidth: 600, margin: "0 auto" }}>
        <h1>Connect Your Student Account</h1>

        <p>Stone Bridge High School</p>

        <p>
          Your login is not connected to a student record yet.
          Submit your information below so a school administrator
          can review your connection request.
        </p>

        <form
          onSubmit={submitConnectionRequest}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            marginTop: 24,
          }}
        >
          <label htmlFor="connection-full-name">
            Full Name
          </label>

          <input
            id="connection-full-name"
            type="text"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Enter your first and last name"
            maxLength={150}
            required
            disabled={submitting || requestSuccess}
            style={{
              padding: 12,
              border: "1px solid #ccc",
              borderRadius: 8,
            }}
          />

          <label htmlFor="connection-student-number">
            Student Number
          </label>

          <input
            id="connection-student-number"
            type="text"
            value={studentNumber}
            onChange={(event) => setStudentNumber(event.target.value)}
            placeholder="Enter your SHS student number"
            maxLength={50}
            required
            disabled={submitting || requestSuccess}
            style={{
              padding: 12,
              border: "1px solid #ccc",
              borderRadius: 8,
            }}
          />

          <button
            type="submit"
            disabled={submitting || requestSuccess}
            style={{
              padding: 12,
              border: "none",
              borderRadius: 8,
              cursor: submitting || requestSuccess ? "not-allowed" : "pointer",
              opacity: submitting || requestSuccess ? 0.6 : 1,
            }}
          >
            {submitting ? "Submitting..." : "Submit Connection Request"}
          </button>
        </form>

        {requestMessage && (
          <p
            role="status"
            style={{
              marginTop: 18,
              color: requestSuccess ? "green" : "crimson",
            }}
          >
            {requestMessage}
          </p>
        )}

        <p style={{ marginTop: 24, fontSize: 13, opacity: 0.7 }}>
          Your request must be reviewed by a school administrator
          before your student account is connected.
        </p>
      </main>
    );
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
        <p>
          Your courses, grades, attendance, and school announcements
          will appear here.
        </p>
      </section>
    </main>
  );
}
