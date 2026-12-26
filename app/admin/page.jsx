"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const ADMIN_EMAIL = "miascakesandtreats0@gmail.com";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function AdminPage() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [products, setProducts] = useState([]);
  const [days, setDays] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [bookingsOpen, setBookingsOpen] = useState(true);
  const [newProduct, setNewProduct] = useState({ name: "", description: "", price: "" });
  const [blockDate, setBlockDate] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) { setNotice("The admin service is not configured."); setChecking(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      const current = data.session?.user || null;
      if (current?.email?.toLowerCase() === ADMIN_EMAIL) setUser(current);
      else if (current) supabase.auth.signOut();
      setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const current = session?.user || null;
      setUser(current?.email?.toLowerCase() === ADMIN_EMAIL ? current : null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function login(event) {
    event.preventDefault();
    setSending(true); setNotice("");
    const { error } = await supabase.auth.signInWithOtp({
      email: ADMIN_EMAIL,
      options: { emailRedirectTo: window.location.origin + "/admin" },
    });
    setNotice(error ? "We couldn't send the sign-in link. Please try again." : "A secure sign-in link has been sent to the admin email inbox. Open it on this device to continue.");
    setSending(false);
  }

  async function loadDashboard() {
    setBusy(true); setNotice("");
    const [p, d, b, s] = await Promise.all([
      supabase.from("products").select("*").order("display_order").order("created_at"),
      supabase.from("weekly_availability").select("*").order("weekday"),
      supabase.from("blocked_dates").select("*").order("blocked_date"),
      supabase.from("booking_settings").select("bookings_open").eq("id", 1).single(),
    ]);
    const error = p.error || d.error || b.error || s.error;
    if (error) setNotice("Some dashboard information could not be loaded. Please refresh and sign in again if needed.");
    setProducts(p.data || []);
    setDays(d.data || []);
    setBlocked(b.data || []);
    setBookingsOpen(s.data?.bookings_open ?? true);
    setBusy(false);
  }

  useEffect(() => { if (user) loadDashboard(); }, [user]);

  async function addProduct(event) {
    event.preventDefault();
    if (!newProduct.name.trim()) return;
    const { error } = await supabase.from("products").insert({
      name: newProduct.name.trim(),
      description: newProduct.description.trim() || null,
      price: newProduct.price === "" ? null : Number(newProduct.price),
      display_order: products.length,
      is_available: true,
    });
    setNotice(error ? "Couldn't add that product. Please check the details and try again." : "Product added to the menu.");
    if (!error) { setNewProduct({ name: "", description: "", price: "" }); await loadDashboard(); }
  }

  async function updateProduct(id, changes) {
    const { error } = await supabase.from("products").update(changes).eq("id", id);
    setNotice(error ? "Couldn't update the product." : "Product updated.");
    if (!error) await loadDashboard();
  }

  async function removeProduct(id) {
    if (!window.confirm("Remove this product from the menu? Existing order records will be kept.")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    setNotice(error ? "Couldn't remove the product." : "Product removed.");
    if (!error) await loadDashboard();
  }

  async function saveDay(day) {
    const slots = String(day.time_slots || "").split(",").map((x) => x.trim()).filter(Boolean);
    const valid = slots.every((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x));
    if (!valid) { setNotice("Please enter times in 24-hour format, separated by commas (for example 09:00, 12:30, 15:00)."); return; }
    const { error } = await supabase.from("weekly_availability").upsert({
      weekday: day.weekday,
      is_available: day.is_available,
      time_slots: slots,
    }, { onConflict: "weekday" });
    setNotice(error ? "Couldn't save this day's availability." : DAYS[day.weekday] + " availability saved.");
    if (!error) await loadDashboard();
  }

  async function toggleBookings() {
    const next = !bookingsOpen;
    const { error } = await supabase.from("booking_settings").update({ bookings_open: next }).eq("id", 1);
    setNotice(error ? "Couldn't update booking status." : next ? "Online bookings are now open." : "Online bookings are now paused.");
    if (!error) setBookingsOpen(next);
  }

  async function addBlockedDate(event) {
    event.preventDefault();
    if (!blockDate) return;
    const { error } = await supabase.from("blocked_dates").insert({ blocked_date: blockDate, reason: "Unavailable" });
    setNotice(error ? "Couldn't block this date. It may already be blocked." : "Date blocked.");
    if (!error) { setBlockDate(""); await loadDashboard(); }
  }

  async function unblockDate(date) {
    const { error } = await supabase.from("blocked_dates").delete().eq("blocked_date", date);
    setNotice(error ? "Couldn't reopen that date." : "Date reopened.");
    if (!error) await loadDashboard();
  }

  if (checking) return <main className="admin-shell"><p>Checking secure admin access…</p></main>;
  if (!user) return (
    <main className="admin-shell">
      <section className="admin-login">
        <p className="eyebrow">MIA'S CAKES & TREATS</p>
        <h1>Admin <em>sign in</em></h1>
        <p>This private area is only for the website owner.</p>
        <form onSubmit={login}>
          <label>Admin email<input type="email" value={ADMIN_EMAIL} readOnly /></label>
          <button className="button button-dark" disabled={sending}>{sending ? "Sending secure link…" : "Email me a sign-in link"}</button>
        </form>
        {notice && <p className="form-message" role="status">{notice}</p>}
        <a className="admin-back" href="/">← Back to the website</a>
      </section>
    </main>
  );

  return (
    <main className="admin-shell">
      <header className="admin-top"><div><p className="eyebrow">MIA'S CAKES & TREATS</p><h1>Owner's <em>dashboard</em></h1></div><button className="admin-signout" onClick={() => supabase.auth.signOut()}>Sign out</button></header>
      <p className="admin-welcome">Signed in as {user.email}</p>
      {notice && <p className="form-message" role="status">{notice}</p>}
      {busy && <p>Refreshing dashboard…</p>}

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">YOUR PRODUCTS</p><h2>Manage the <em>menu</em></h2></div></div>
        <form className="admin-product-add" onSubmit={addProduct}>
          <label>Product name<input required value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} placeholder="e.g. Vanilla cupcakes" /></label>
          <label>Description<input value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} placeholder="Short description (optional)" /></label>
          <label>Price (K)<input type="number" min="0" step="0.01" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} placeholder="Optional" /></label>
          <button className="button button-dark">Add product</button>
        </form>
        <div className="admin-list">
          {products.length === 0 && <p>No products added yet. Add the first item above.</p>}
          {products.map((product) => <div className="admin-product" key={product.id}>
            <div><strong>{product.name}</strong><small>{product.description || "No description"} · {product.price === null ? "Price on request" : "K" + Number(product.price).toFixed(2)}</small></div>
            <div className="admin-actions"><button onClick={() => updateProduct(product.id, { is_available: !product.is_available })}>{product.is_available ? "Hide" : "Show"}</button><button className="danger" onClick={() => removeProduct(product.id)}>Remove</button></div>
          </div>)}
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">BOOKING CONTROL</p><h2>Weekly <em>availability</em></h2></div></div>
        <p className="admin-help">Choose the days you accept orders and enter the available time slots. Use 24-hour time, separated by commas.</p>
        <div className="admin-days">
          {days.map((day) => <div className="admin-day" key={day.weekday}>
            <label className="admin-day-toggle"><input type="checkbox" checked={day.is_available} onChange={(e) => setDays((current) => current.map((x) => x.weekday === day.weekday ? { ...x, is_available: e.target.checked } : x))} /><strong>{DAYS[day.weekday]}</strong></label>
            <label className="admin-time-label">Available times<input value={Array.isArray(day.time_slots) ? day.time_slots.join(", ") : ""} onChange={(e) => setDays((current) => current.map((x) => x.weekday === day.weekday ? { ...x, time_slots: e.target.value } : x))} placeholder="09:00, 12:00, 15:00" /></label>
            <button className="admin-save" onClick={() => saveDay(day)}>Save day</button>
          </div>)}
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">SPECIAL CLOSURES</p><h2>Block a <em>date</em></h2></div></div>
        <form className="admin-block-form" onSubmit={addBlockedDate}><label>Unavailable date<input type="date" required value={blockDate} onChange={(e) => setBlockDate(e.target.value)} /></label><button className="button button-dark">Block date</button></form>
        {blocked.length === 0 ? <p className="admin-help">No dates are currently blocked.</p> : blocked.map((row) => <div className="admin-product" key={row.blocked_date}><strong>{row.blocked_date}</strong><button className="admin-save" onClick={() => unblockDate(row.blocked_date)}>Reopen date</button></div>)}
      </section>

      <section className="admin-panel admin-booking-status">
        <div><p className="eyebrow">TEMPORARY CLOSURE</p><h2>Online bookings are <em>{bookingsOpen ? "open" : "paused"}</em></h2><p className="admin-help">Pause all new online orders whenever you need a break.</p></div>
        <button className="button button-dark" onClick={toggleBookings}>{bookingsOpen ? "Pause bookings" : "Reopen bookings"}</button>
      </section>
      <a className="admin-back" href="/">← View customer website</a>
    </main>
  );
}
