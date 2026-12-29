"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const { data: admin, error: adminError } = await supabase
        .from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (adminError || !admin) {
        await supabase.auth.signOut();
        throw new Error("This account has not been authorised as a Mia's Cakes & Treats administrator yet.");
      }
      window.location.href = "/admin/dashboard";
    } catch (error) {
      setMessage(error.message || "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-login">
      <a className="admin-back" href="/">← Back to the bakery</a>
      <section className="admin-login-card">
        <span className="section-kicker">MIA'S CAKES & TREATS</span>
        <h1>Welcome <em>back.</em></h1>
        <p>Sign in to manage your menu, order requests and bakery details.</p>
        <form onSubmit={signIn}>
          <label>Email address<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
          <button className="button button-dark" disabled={busy}>{busy ? "Signing in…" : "Sign in"} <span>↗</span></button>
        </form>
        {message && <p className="admin-message" role="alert">{message}</p>}
      </section>
    </main>
  );
}
