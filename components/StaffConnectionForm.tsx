
"use client";

import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function StaffConnectionForm() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    let currentStep = "Checking your login session";

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) {
        throw new Error(sessionError.message);
      }

      if (!session?.access_token) {
        throw new Error("Please sign in again before submitting.");
      }

      currentStep = "Preparing your staff request";

      const requestBody = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        employee_number: employeeNumber.trim(),
        job_title: jobTitle.trim(),
        department: department.trim(),
      };

      if (
        !requestBody.first_name ||
        !requestBody.last_name ||
        !requestBody.employee_number ||
        !requestBody.job_title ||
        !requestBody.department
      ) {
        throw new Error("Please complete all five fields.");
      }

      currentStep = "Sending your staff request";

      const endpoint =
        `${window.location.origin}/api/staff-connection-requests`;

      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(requestBody),
      });

      currentStep = "Reading the server response";

      const responseText = await response.text();

      let result: { error?: string } = {};

      try {
        result = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(
          `The server returned an invalid response (HTTP ${response.status}).`
        );
      }

      if (!response.ok) {
        throw new Error(
          result.error || `Request failed with status ${response.status}.`
        );
      }

      setMessage(
        "Your staff account request has been submitted. An administrator must approve it before you can access the Staff Dashboard."
      );

      setFirstName("");
      setLastName("");
      setEmployeeNumber("");
      setJobTitle("");
      setDepartment("");
    } catch (err) {
      const details =
        err instanceof Error ? err.message : String(err);

      setError(`${currentStep}: ${details}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-2xl font-bold text-gray-900">
        Staff Account Linking
      </h2>

      <p className="mt-2 text-sm text-gray-600">
        Enter your official SHS staff information. Your details will be
        reviewed by an administrator before your Staff Dashboard is enabled.
      </p>

      <form onSubmit={submitRequest} className="mt-6 space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            First Name
          </label>
          <input
            required
            type="text"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            placeholder="Enter your first name"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Last Name
          </label>
          <input
            required
            type="text"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            placeholder="Enter your last name"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Employee Number
          </label>
          <input
            required
            type="text"
            value={employeeNumber}
            onChange={(event) => setEmployeeNumber(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            placeholder="Enter your employee number"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Job Title
          </label>
          <input
            required
            type="text"
            value={jobTitle}
            onChange={(event) => setJobTitle(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            placeholder="Enter your official job title"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Department
          </label>
          <input
            required
            type="text"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            placeholder="Enter your department"
          />
        </div>

        {error && (
          <p className="break-words rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {message && (
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-orange-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Submitting..." : "Submit Staff Request"}
        </button>
      </form>
    </div>
  );
}
