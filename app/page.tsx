"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Profile = {
  username: string | null;
  full_name: string;
  role: string;
};

export default function Home() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("username, full_name, role")
        .eq("id", session.user.id)
        .single();

      if (error) {
        setError(error.message);
      } else {
        setProfile(data);
      }

      setLoading(false);
    }

    loadProfile();

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      loadProfile();
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function signIn() {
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
    setProfile(null);
  }

  if (loading) {
    return <main className="screen">Loading DoodleSIS...</main>;
  }

  if (!profile) {
    return (
      <main className="screen">
        <section className="login-card">
          <div className="logo">SB</div>
          <p className="eyebrow">STONE BRIDGE HIGH SCHOOL</p>
          <h1>DoodleSIS</h1>
          <p>Student Information System</p>
          <button onClick={signIn}>Continue with Discord</button>
          {error && <p className="error">{error}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header>
        <div>
          <p className="eyebrow">STONE BRIDGE HIGH SCHOOL</p>
          <h1>DoodleSIS</h1>
        </div>
        <button className="logout" onClick={signOut}>Sign out</button>
      </header>

      <section className="welcome">
        <p className="eyebrow">DASHBOARD</p>
        <h2>Welcome, {profile.username || profile.full_name || "User"}</h2>
        <p>Your school information in one place.</p>
        <span className="role">{profile.role}</span>
      </section>

      <section className="modules">
        <h2>School Management</h2>
        {[
          "Students",
          "Staff",
          "Academics",
          "Attendance",
          "Announcements",
          "Settings",
        ].map((item) => (
          <article className="module" key={item}>
            <h3>{item}</h3>
            <p>This section is ready for setup.</p>
          </article>
        ))}
      </section>

      {error && <p className="error">{error}</p>}
      <footer>DoodleSIS · Stone Bridge High School</footer>
    </main>
  );
}
