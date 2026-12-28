"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import StudentDashboardUpdates from "./StudentDashboardUpdates";

type Student = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  student_number: string | null;
  grade_level: string | number | null;
};

const sections = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "profile", label: "My Profile", icon: "◉" },
  { id: "courses", label: "My Courses", icon: "▤" },
  { id: "grades", label: "Grades", icon: "▥" },
  { id: "attendance", label: "Attendance", icon: "◷" },
  { id: "announcements", label: "Announcements", icon: "◉" },
];

export default function StudentPortal({
  profileId,
}: {
  profileId: string;
}) {
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("overview");

  const [fullName, setFullName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requestSuccess, setRequestSuccess] = useState(false);

  useEffect(() => {
    async function loadStudent() {
      setLoading(true);
      setError("");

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

  async function submitConnectionRequest(
    event: FormEvent<HTMLFormElement>
  ) {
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
        body: JSON.stringify({ fullName, studentNumber }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Unable to submit your request."
        );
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

  const firstName = student?.first_name || "Student";
  const fullStudentName =
    `${student?.first_name || ""} ${student?.last_name || ""}`.trim();

  if (loading) {
    return (
      <div className="ds-loading">
        <div className="ds-spinner" />
        <p>Loading your DoodleSIS portal...</p>
        <style jsx>{`
          .ds-loading {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            gap: 14px;
            background: #f8f7fc;
            color: #625c7b;
            font-family: Inter, Arial, sans-serif;
          }
          .ds-spinner {
            width: 34px;
            height: 34px;
            border: 4px solid #e9e4f7;
            border-top-color: #6951b8;
            border-radius: 50%;
            animation: spin .8s linear infinite;
          }
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ds-error">
        <div className="ds-error-card">
          <div className="ds-error-icon">!</div>
          <h2>Unable to load your portal</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
        <style jsx>{`
          .ds-error {
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 24px;
            background: #f8f7fc;
            font-family: Inter, Arial, sans-serif;
          }
          .ds-error-card {
            max-width: 440px;
            width: 100%;
            padding: 32px;
            background: white;
            border: 1px solid #ece8f4;
            border-radius: 20px;
            text-align: center;
          }
          .ds-error-icon {
            margin: auto;
            width: 44px;
            height: 44px;
            display: grid;
            place-items: center;
            border-radius: 50%;
            background: #fff0f0;
            color: #c43c50;
            font-size: 24px;
          }
          button {
            border: 0;
            border-radius: 10px;
            padding: 12px 20px;
            background: #6951b8;
            color: white;
            cursor: pointer;
          }
        `}</style>
      </div>
    );
  }

  if (!student) {
    return (
      <main className="connect-page">
        <div className="connect-brand">
          <div className="connect-logo">d</div>
          <span>doodle<span>SIS</span></span>
        </div>

        <div className="connect-card">
          <div className="connect-icon">↗</div>
          <p className="eyebrow">STUDENT ACCOUNT SETUP</p>
          <h1>Connect your account</h1>
          <p className="connect-description">
            Your DoodleSIS account isn't connected to a student
            record yet. Submit your information for administrator
            review.
          </p>

          <form onSubmit={submitConnectionRequest}>
            <label htmlFor="connection-full-name">Full name</label>
            <input
              id="connection-full-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Enter your first and last name"
              maxLength={150}
              required
              disabled={submitting || requestSuccess}
            />

            <label htmlFor="connection-student-number">
              Student number
            </label>
            <input
              id="connection-student-number"
              value={studentNumber}
              onChange={(event) => setStudentNumber(event.target.value)}
              placeholder="Enter your student number"
              maxLength={50}
              required
              disabled={submitting || requestSuccess}
            />

            <button
              type="submit"
              disabled={submitting || requestSuccess}
            >
              {submitting
                ? "Submitting..."
                : requestSuccess
                  ? "Request submitted"
                  : "Submit connection request"}
            </button>
          </form>

          {requestMessage && (
            <div
              className={`request-message ${
                requestSuccess ? "success" : "failure"
              }`}
            >
              {requestMessage}
            </div>
          )}

          <div className="connect-footer">
            <span>◈</span>
            Your information will be reviewed by a school administrator.
          </div>
        </div>

        <style jsx>{`
          .connect-page {
            min-height: 100vh;
            padding: 35px 20px 60px;
            background: #f8f7fc;
            color: #29243b;
            font-family: Inter, Arial, sans-serif;
          }
          .connect-brand {
            max-width: 1050px;
            margin: auto;
            display: flex;
            align-items: center;
            gap: 10px;
            font-size: 23px;
            font-weight: 800;
            color: #30264f;
          }
          .connect-brand span span { color: #8a71d1; }
          .connect-logo {
            width: 39px;
            height: 39px;
            display: grid;
            place-items: center;
            background: #6951b8;
            color: white;
            border-radius: 12px;
            font-size: 27px;
          }
          .connect-card {
            max-width: 470px;
            margin: 75px auto 0;
            padding: 38px;
            background: white;
            border: 1px solid #eeeaf5;
            border-radius: 22px;
            box-shadow: 0 14px 45px rgba(55, 39, 93, .07);
          }
          .connect-icon {
            width: 48px;
            height: 48px;
            display: grid;
            place-items: center;
            background: #f0ebff;
            color: #6951b8;
            border-radius: 14px;
            font-size: 25px;
          }
          .eyebrow {
            margin-top: 25px;
            color: #8978b9;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 1.5px;
          }
          h1 { margin: 8px 0 12px; font-size: 30px; }
          .connect-description {
            color: #777287;
            line-height: 1.65;
            font-size: 14px;
            margin-bottom: 27px;
          }
          form { display: flex; flex-direction: column; gap: 10px; }
          label {
            margin-top: 8px;
            font-size: 13px;
            font-weight: 700;
          }
          input {
            width: 100%;
            box-sizing: border-box;
            padding: 14px;
            border: 1px solid #e5e1ed;
            border-radius: 10px;
            background: #fcfbfe;
            color: #302b3e;
            font-size: 14px;
            outline: none;
          }
          input:focus {
            border-color: #8a71d1;
            box-shadow: 0 0 0 3px #eee9fb;
          }
          button {
            margin-top: 13px;
            padding: 15px;
            border: 0;
            border-radius: 10px;
            background: #6951b8;
            color: white;
            font-size: 14px;
            font-weight: 700;
            cursor: pointer;
          }
          button:disabled { opacity: .6; cursor: not-allowed; }
          .request-message {
            margin-top: 18px;
            padding: 13px;
            border-radius: 10px;
            font-size: 13px;
            line-height: 1.5;
          }
          .success { background: #edf8f1; color: #247342; }
          .failure { background: #fff0f1; color: #a52d40; }
          .connect-footer {
            display: flex;
            gap: 9px;
            margin-top: 26px;
            padding-top: 20px;
            border-top: 1px solid #f0edf5;
            color: #8a8597;
            font-size: 12px;
            line-height: 1.5;
          }
          .connect-footer span { color: #8069c4; }
          @media(max-width: 500px) {
            .connect-card { margin-top: 45px; padding: 25px; }
            h1 { font-size: 26px; }
          }
        `}</style>
      </main>
    );
  }

  return (
    <div className="portal">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">d</div>
          <div className="brand-name">
            doodle<span>SIS</span>
            <small>STUDENT INFORMATION SYSTEM</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {sections.map((section) => (
            <button
              key={section.id}
              className={`nav-item ${
                activeSection === section.id ? "active" : ""
              }`}
              onClick={() => setActiveSection(section.id)}
            >
              <span className="nav-icon">{section.icon}</span>
              {section.label}
              {activeSection === section.id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">?</div>
            <div>
              <strong>Need help?</strong>
              <small>Contact your school office.</small>
            </div>
          </div>
          <div className="sidebar-version">DoodleSIS Student Portal</div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="breadcrumb">
              Student Portal / {sections.find((s) => s.id === activeSection)?.label}
            </div>
            <h2>{sections.find((s) => s.id === activeSection)?.label}</h2>
          </div>
          <div className="top-profile">
            <div className="avatar">
              {firstName.charAt(0).toUpperCase()}
            </div>
            <div className="top-profile-text">
              <strong>{fullStudentName || "Student"}</strong>
              <span>Student account</span>
            </div>
          </div>
        </header>

        {activeSection === "overview" && (
          <>
            <section className="welcome-banner">
              <div className="welcome-content">
                <div className="welcome-tag">YOUR STUDENT SPACE</div>
                <h1>Welcome back, {firstName}!</h1>
                <p>
                  Your school information, all in one place.
                  Here's your student dashboard.
                </p>
              </div>
              <div className="welcome-decoration">d</div>
            </section>

            <div className="section-heading">
              <div>
                <h3>Your overview</h3>
                <p>A quick look at your student account.</p>
              </div>
            </div>

            <section className="stats-grid">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Student number</span>
                  <div className="stat-icon purple">#</div>
                </div>
                <strong className="stat-value">
                  {student.student_number || "—"}
                </strong>
                <small>Your school identification</small>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Grade level</span>
                  <div className="stat-icon blue">▤</div>
                </div>
                <strong className="stat-value">
                  {student.grade_level != null
                    ? `Grade ${student.grade_level}`
                    : "—"}
                </strong>
                <small>Your current grade</small>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Account status</span>
                  <div className="stat-icon green">✓</div>
                </div>
                <strong className="stat-value">Connected</strong>
                <small>Your student record is linked</small>
              </div>
            </section>

            <div className="dashboard-grid">
              <section className="content-card">
                <div className="card-heading">
                  <div>
                    <h3>Quick access</h3>
                    <p>Navigate to your school information.</p>
                  </div>
                </div>
                <div className="quick-grid">
                  {sections
                    .filter((s) => s.id !== "overview")
                    .map((section) => (
                      <button
                        className="quick-item"
                        key={section.id}
                        onClick={() => setActiveSection(section.id)}
                      >
                        <span className="quick-icon">{section.icon}</span>
                        <strong>{section.label}</strong>
                        <span className="quick-arrow">↗</span>
                      </button>
                    ))}
                </div>
              </section>

              <section className="content-card profile-summary">
                <div className="card-heading">
                  <div>
                    <h3>My profile</h3>
                    <p>Your student information.</p>
                  </div>
                  <button
                    className="text-action"
                    onClick={() => setActiveSection("profile")}
                  >
                    View profile ↗
                  </button>
                </div>
                <div className="profile-person">
                  <div className="large-avatar">
                    {firstName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <strong>{fullStudentName || "Student"}</strong>
                    <span>Grade {student.grade_level ?? "Not assigned"}</span>
                  </div>
                </div>
                <div className="profile-detail">
                  <span>Student number</span>
                  <strong>{student.student_number || "Not assigned"}</strong>
                </div>
                <div className="profile-detail">
                  <span>Record status</span>
                  <strong className="connected">● Connected</strong>
                </div>
              </section>
            </div>
          </>
        )}

        {activeSection === "profile" && (
          <section className="content-card detail-page">
            <div className="detail-banner">
              <div className="large-avatar">
                {firstName.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2>{fullStudentName || "Student"}</h2>
                <p>Student profile</p>
              </div>
            </div>
            <h3>Personal school information</h3>
            <div className="detail-grid">
              <div>
                <span>First name</span>
                <strong>{student.first_name || "—"}</strong>
              </div>
              <div>
                <span>Last name</span>
                <strong>{student.last_name || "—"}</strong>
              </div>
              <div>
                <span>Student number</span>
                <strong>{student.student_number || "—"}</strong>
              </div>
              <div>
                <span>Grade level</span>
                <strong>{student.grade_level ?? "—"}</strong>
              </div>
              <div>
                <span>Account status</span>
                <strong className="connected">Connected</strong>
              </div>
            </div>
          </section>
        )}

        {activeSection === "courses" && (
          <StudentDashboardUpdates profileId={profileId} role="student" view="courses" />
        )}

        {activeSection === "announcements" && (
          <StudentDashboardUpdates profileId={profileId} role="student" view="announcements" />
        )}

        {(activeSection === "grades" || activeSection === "attendance") && (
          <section className="content-card empty-section">
            <div className="empty-icon">
              {sections.find((s) => s.id === activeSection)?.icon}
            </div>
            <h3>{sections.find((s) => s.id === activeSection)?.label}</h3>
            <p>
              Your {activeSection} records will appear here when they are available.
            </p>
            <button onClick={() => setActiveSection("overview")}>
              Return to overview
            </button>
          </section>
        )}

        <footer className="portal-footer">
          <span>© DoodleSIS</span>
          <span>Student Information System</span>
        </footer>
      </main>

      <nav className="mobile-nav">
        {sections.slice(0, 5).map((section) => (
          <button
            key={section.id}
            className={
              activeSection === section.id ? "mobile-active" : ""
            }
            onClick={() => setActiveSection(section.id)}
          >
            <span>{section.icon}</span>
            <small>
              {section.label === "Overview" ? "Home" : section.label}
            </small>
          </button>
        ))}
      </nav>

      <style jsx>{`
        .portal {
          min-height: 100vh;
          display: flex;
          background: #f7f6fb;
          color: #29253a;
          font-family: Inter, Arial, sans-serif;
        }
        .sidebar {
          width: 255px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          min-height: 100vh;
          padding: 27px 17px;
          box-sizing: border-box;
          background: #fff;
          border-right: 1px solid #ece9f3;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 3px 9px 38px;
        }
        .brand-mark {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          background: #6951b8;
          border-radius: 13px;
          color: white;
          font-size: 30px;
          font-weight: 800;
        }
        .brand-name {
          color: #352a57;
          font-size: 22px;
          font-weight: 850;
          letter-spacing: -1px;
        }
        .brand-name span { color: #9077d4; }
        .brand-name small {
          display: block;
          margin-top: 3px;
          color: #9690a6;
          font-size: 8px;
          letter-spacing: 1px;
          font-weight: 700;
        }
        .nav-label {
          padding: 0 12px 12px;
          color: #a19bad;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.4px;
        }
        nav:not(.mobile-nav) {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .nav-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 13px 12px;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: #777186;
          text-align: left;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }
        .nav-item.active {
          background: #f0ecfa;
          color: #654eae;
          font-weight: 750;
        }
        .nav-icon {
          width: 20px;
          text-align: center;
          font-size: 18px;
        }
        .nav-dot {
          width: 6px;
          height: 6px;
          margin-left: auto;
          border-radius: 50%;
          background: #8067c6;
        }
        .sidebar-bottom { margin-top: auto; }
        .sidebar-help {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 14px 10px;
          border: 1px solid #eeeaf5;
          border-radius: 12px;
        }
        .help-icon {
          width: 30px;
          height: 30px;
          display: grid;
          place-items: center;
          border-radius: 9px;
          background: #f0ecfa;
          color: #6951b8;
          font-weight: 800;
        }
        .sidebar-help strong, .sidebar-help small { display: block; }
        .sidebar-help strong { font-size: 11px; }
        .sidebar-help small {
          margin-top: 4px;
          color: #9892a5;
          font-size: 9px;
        }
        .sidebar-version {
          margin-top: 20px;
          color: #aaa5b4;
          font-size: 10px;
          text-align: center;
        }
        .main {
          min-width: 0;
          flex: 1;
          padding: 29px 42px 25px;
        }
        .topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 27px;
        }
        .breadcrumb {
          color: #9b95a9;
          font-size: 11px;
          margin-bottom: 7px;
        }
        .topbar h2 {
          margin: 0;
          font-size: 23px;
          letter-spacing: -.5px;
        }
        .top-profile {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .avatar, .large-avatar {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          background: #eee8fc;
          color: #674fb2;
          font-weight: 800;
          border-radius: 50%;
        }
        .avatar { width: 39px; height: 39px; }
        .top-profile-text strong, .top-profile-text span { display: block; }
        .top-profile-text strong { font-size: 12px; }
        .top-profile-text span {
          margin-top: 4px;
          color: #9993a7;
          font-size: 10px;
        }
        .welcome-banner {
          position: relative;
          overflow: hidden;
          display: flex;
          justify-content: space-between;
          align-items: center;
          min-height: 175px;
          padding: 30px 35px;
          border-radius: 17px;
          background: linear-gradient(115deg, #51408d, #8068c6);
          color: white;
        }
        .welcome-content { position: relative; z-index: 1; }
        .welcome-tag {
          color: #d9d0f6;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.8px;
        }
        .welcome-banner h1 {
          margin: 12px 0 9px;
          font-size: clamp(24px, 3vw, 34px);
          letter-spacing: -1px;
        }
        .welcome-banner p {
          margin: 0;
          color: #e5def9;
          font-size: 13px;
        }
        .welcome-decoration {
          position: absolute;
          right: 45px;
          top: -65px;
          color: rgba(255,255,255,.1);
          font-size: 280px;
          line-height: 1;
          font-weight: 900;
          transform: rotate(-12deg);
        }
        .section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin: 31px 0 16px;
        }
        .section-heading h3, .card-heading h3 {
          margin: 0;
          font-size: 17px;
          letter-spacing: -.3px;
        }
        .section-heading p, .card-heading p {
          margin: 5px 0 0;
          color: #9791a5;
          font-size: 11px;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
        }
        .stat-card, .content-card {
          background: white;
          border: 1px solid #eeebf4;
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(42, 31, 72, .025);
        }
        .stat-card { padding: 19px; }
        .stat-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          color: #8d879c;
          font-size: 11px;
        }
        .stat-icon {
          width: 30px;
          height: 30px;
          display: grid;
          place-items: center;
          border-radius: 9px;
          font-weight: 800;
        }
        .purple { color: #755ec1; background: #f0ebfb; }
        .blue { color: #5483bd; background: #eaf2fc; }
        .green { color: #4d9b75; background: #eaf6ef; }
        .stat-value {
          display: block;
          margin-top: 17px;
          font-size: 22px;
          letter-spacing: -.5px;
        }
        .stat-card small {
          display: block;
          margin-top: 6px;
          color: #a19bad;
          font-size: 10px;
        }
        .dashboard-grid {
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: 16px;
          margin-top: 19px;
        }
        .content-card { padding: 21px; }
        .card-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }
        .quick-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .quick-item {
          position: relative;
          min-height: 83px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
          gap: 7px;
          padding: 12px;
          border: 1px solid #efecf5;
          border-radius: 11px;
          background: #fff;
          color: #3d3652;
          text-align: left;
          cursor: pointer;
        }
        .quick-item:hover {
          background: #f9f7fe;
          border-color: #cfc3ed;
        }
        .quick-icon {
          color: #785fc1;
          font-size: 19px;
        }
        .quick-item strong { font-size: 11px; }
        .quick-arrow {
          position: absolute;
          top: 12px;
          right: 12px;
          color: #aaa1c0;
        }
        .text-action {
          padding: 0;
          border: 0;
          background: transparent;
          color: #755dbc;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
        }
        .profile-person {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 21px;
        }
        .large-avatar {
          width: 49px;
          height: 49px;
          font-size: 20px;
        }
        .profile-person strong, .profile-person span { display: block; }
        .profile-person strong { font-size: 13px; }
        .profile-person span {
          margin-top: 5px;
          color: #9993a7;
          font-size: 10px;
        }
        .profile-detail {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          padding: 13px 0;
          border-top: 1px solid #f1eef5;
          font-size: 11px;
        }
        .profile-detail span { color: #9993a7; }
        .connected { color: #38966a; }
        .portal-footer {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          padding: 30px 2px 10px;
          color: #aaa5b3;
          font-size: 10px;
        }
        .detail-page { margin-top: 10px; }
        .detail-banner {
          display: flex;
          align-items: center;
          gap: 17px;
          padding-bottom: 25px;
          border-bottom: 1px solid #f0edf5;
          margin-bottom: 25px;
        }
        .detail-banner .large-avatar {
          width: 64px;
          height: 64px;
          font-size: 26px;
        }
        .detail-banner h2 { margin: 0; font-size: 22px; }
        .detail-banner p { color: #9993a7; font-size: 12px; }
        .detail-page h3 { font-size: 15px; margin-bottom: 18px; }
        .detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .detail-grid > div {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 16px;
          background: #faf9fc;
          border-radius: 10px;
        }
        .detail-grid span { color: #9690a4; font-size: 11px; }
        .detail-grid strong { font-size: 13px; }
        .empty-section {
          min-height: 280px;
          margin-top: 10px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
        }
        .empty-icon {
          width: 54px;
          height: 54px;
          display: grid;
          place-items: center;
          border-radius: 16px;
          background: #f0ebfb;
          color: #765fc0;
          font-size: 24px;
        }
        .empty-section h3 {
          margin: 18px 0 7px;
          font-size: 18px;
        }
        .empty-section p {
          max-width: 390px;
          color: #9690a4;
          font-size: 12px;
          line-height: 1.7;
        }
        .empty-section button {
          margin-top: 12px;
          padding: 11px 17px;
          border: 0;
          border-radius: 9px;
          background: #6951b8;
          color: white;
          font-size: 11px;
          cursor: pointer;
        }
        .mobile-nav { display: none; }

        @media(max-width: 1050px) {
          .main { padding: 25px; }
          .sidebar { width: 220px; }
          .dashboard-grid { grid-template-columns: 1fr; }
        }
        @media(max-width: 700px) {
          .portal { display: block; padding-bottom: 75px; }
          .sidebar { display: none; }
          .main { padding: 19px 16px 20px; }
          .topbar { margin-bottom: 20px; }
          .topbar h2 { font-size: 20px; }
          .top-profile-text { display: none; }
          .welcome-banner {
            min-height: 155px;
            padding: 24px 20px;
          }
          .welcome-banner h1 { font-size: 25px; }
          .welcome-banner p {
            max-width: 230px;
            line-height: 1.5;
          }
          .welcome-decoration {
            right: -15px;
            top: -20px;
            font-size: 170px;
          }
          .stats-grid { grid-template-columns: 1fr; gap: 10px; }
          .stat-card { padding: 15px; }
          .stat-value { margin-top: 10px; font-size: 19px; }
          .dashboard-grid { margin-top: 12px; }
          .content-card { padding: 17px; }
          .quick-grid { gap: 8px; }
          .quick-item { min-height: 78px; }
          .detail-grid { grid-template-columns: 1fr; }
          .portal-footer { padding-bottom: 15px; }
          .mobile-nav {
            position: fixed;
            z-index: 20;
            left: 0;
            right: 0;
            bottom: 0;
            display: flex;
            justify-content: space-around;
            padding: 9px 4px calc(9px + env(safe-area-inset-bottom));
            border-top: 1px solid #ece9f3;
            background: rgba(255,255,255,.97);
            box-shadow: 0 -5px 20px rgba(40, 30, 70, .05);
          }
          .mobile-nav button {
            flex: 1;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 4px;
            padding: 4px 1px;
            border: 0;
            background: transparent;
            color: #9690a5;
            cursor: pointer;
          }
          .mobile-nav button span { font-size: 19px; }
          .mobile-nav button small { font-size: 9px; }
          .mobile-nav button.mobile-active {
            color: #6951b8;
            font-weight: 800;
          }
        }
      `}</style>
    </div>
  );
}
