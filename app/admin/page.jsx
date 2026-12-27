"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const ADMIN_EMAIL = "miascakesandtreats0@gmail.com";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseTiers(value) {
  if (!value.trim()) return [];
  return value.split(",").map((part) => {
    const match = part.trim().match(/^(\d+)\s*(?:-?\s*tier)?\s*:\s*(\d+(?:\.\d{1,2})?)$/i);
    if (!match) return null;
    return { label: Number(match[1]) + "-tier", price: Number(match[2]), available: true };
  });
}

function tierText(tiers) {
  return (Array.isArray(tiers) ? tiers : []).map((tier) =>
    tier.label.replace(/-tier$/i, "") + ":" + tier.price
  ).join(", ");
}

export default function AdminPage() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [products, setProducts] = useState([]);
  const [days, setDays] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [bookingsOpen, setBookingsOpen] = useState(true);
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [savingContact, setSavingContact] = useState(false);
  const [celebrationSettings, setCelebrationSettings] = useState({ ramadan_theme_enabled: false, eid_fitr_theme_enabled: false, eid_adha_theme_enabled: false });
  const [newProduct, setNewProduct] = useState({ name: "", category: "Cakes", description: "", price: "", tiers: "" });
  const [blockDate, setBlockDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");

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
    setNotice(error ? "Sign-in error: " + error.message : "A secure sign-in link has been sent. Open the newest email on this device.");
    setSending(false);
  }

  async function loadDashboard() {
    setBusy(true); setNotice("");
    const [p, d, b, s, contact] = await Promise.all([
      supabase.from("products").select("*").order("display_order").order("created_at"),
      supabase.from("weekly_availability").select("*").order("weekday"),
      supabase.from("blocked_dates").select("*").order("blocked_date"),
      supabase.from("booking_settings").select("bookings_open").eq("id", 1).single(),
      supabase.from("business_settings").select("whatsapp_number,ramadan_theme_enabled,eid_fitr_theme_enabled,eid_adha_theme_enabled").eq("id", 1).single(),
    ]);
    const error = p.error || d.error || b.error || s.error || contact.error;
    if (error) setNotice("Dashboard load issue: " + error.message);
    setProducts(p.data || []);
    setDays(d.data || []);
    setBlocked(b.data || []);
    setBookingsOpen(s.data?.bookings_open ?? true);
    setWhatsappNumber(contact.data?.whatsapp_number || "");
    setCelebrationSettings({
      ramadan_theme_enabled: contact.data?.ramadan_theme_enabled ?? false,
      eid_fitr_theme_enabled: contact.data?.eid_fitr_theme_enabled ?? false,
      eid_adha_theme_enabled: contact.data?.eid_adha_theme_enabled ?? false,
    });
    setBusy(false);
  }

  useEffect(() => { if (user) loadDashboard(); }, [user]);

  async function addProduct(event) {
    event.preventDefault();
    if (!newProduct.name.trim() || !newProduct.category.trim()) return;
    const tiers = parseTiers(newProduct.tiers);
    if (newProduct.tiers.trim() && (tiers.some((tier) => !tier) || tiers.length === 0)) {
      setNotice("Cake tiers must use this format: 1:350, 2:600, 3:850 (tier:price in kwacha).");
      return;
    }
    const { error } = await supabase.from("products").insert({
      name: newProduct.name.trim(),
      category: newProduct.category.trim(),
      description: newProduct.description.trim() || null,
      price: newProduct.price === "" ? null : Number(newProduct.price),
      tier_options: tiers,
      display_order: products.length,
      is_available: true,
    });
    setNotice(error ? "Couldn't add that menu item: " + error.message : "Menu item added.");
    if (!error) { setNewProduct({ name: "", category: newProduct.category, description: "", price: "", tiers: "" }); await loadDashboard(); }
  }

  async function updateProduct(id, changes) {
    const { error } = await supabase.from("products").update(changes).eq("id", id);
    setNotice(error ? "Couldn't update the menu item: " + error.message : "Menu item updated.");
    if (!error) await loadDashboard();
  }

  async function editTiers(product) {
    const current = tierText(product.tier_options);
    const entered = window.prompt("Enter available cake tiers and prices in ZMW, e.g. 1:350, 2:600, 3:850. Leave blank to remove tier choices.", current);
    if (entered === null) return;
    const tiers = parseTiers(entered);
    if (entered.trim() && (tiers.some((tier) => !tier) || tiers.length === 0)) {
      setNotice("Please use the format 1:350, 2:600, 3:850.");
      return;
    }
    await updateProduct(product.id, { tier_options: tiers });
  }

  async function toggleTier(product, index, available) {
    const tiers = [...(product.tier_options || [])];
    tiers[index] = { ...tiers[index], available };
    await updateProduct(product.id, { tier_options: tiers });
  }

  async function removeProduct(id) {
    if (!window.confirm("Remove this item from the menu? Existing order records will be kept.")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    setNotice(error ? "Couldn't remove the item: " + error.message : "Menu item removed.");
    if (!error) await loadDashboard();
  }

  async function saveWeeklySchedule() {
    if (savingSchedule) return;
    setSavingSchedule(true);
    setNotice("Checking the weekly schedule…");
    try {
      const schedule = [...days].sort((a, b) => Number(a.weekday) - Number(b.weekday));
      const weekdays = new Set(schedule.map((day) => Number(day.weekday)));
      if (schedule.length !== 7 || weekdays.size !== 7 || [...Array(7).keys()].some((day) => !weekdays.has(day))) {
        setNotice("The weekly schedule did not load all seven days. Please refresh this page and try again.");
        return;
      }
      const rows = [];
      for (const day of schedule) {
        const weekday = Number(day.weekday);
        const opensAt = String(day.opens_at || "").trim().slice(0, 5);
        const closesAt = String(day.closes_at || "").trim().slice(0, 5);
        if (day.is_available && (!opensAt || !closesAt || opensAt >= closesAt)) {
          setNotice("Please check the opening and closing times for " + DAYS[weekday] + ". The closing time must be later than the opening time.");
          return;
        }
        rows.push({
          weekday,
          is_available: Boolean(day.is_available),
          opens_at: day.is_available ? opensAt : null,
          closes_at: day.is_available ? closesAt : null,
        });
      }
      setNotice("Saving weekly schedule…");
      const { error } = await supabase.from("weekly_availability").upsert(rows, { onConflict: "weekday" });
      if (error) {
        setNotice("Couldn't save the weekly schedule: " + error.message);
        return;
      }
      setNotice("Weekly schedule saved. Mia's selected working days and hours will stay in place until she changes them.");
      await loadDashboard();
    } catch (error) {
      setNotice("Something interrupted the save: " + (error?.message || "Please try again."));
    } finally {
      setSavingSchedule(false);
    }
  }

  async function saveBusinessContact(event) {
    event.preventDefault();
    const digits = whatsappNumber.replace(/\D/g, "");
    if (!/^\d{8,15}$/.test(digits)) {
      setNotice("Enter a valid WhatsApp number with country code, using digits only or a leading +. Example: +260971607591.");
      return;
    }
    setSavingContact(true);
    setNotice("Saving and verifying the WhatsApp number…");
    const { data, error } = await supabase.from("business_settings").upsert(
      { id: 1, whatsapp_number: digits, updated_at: new Date().toISOString() },
      { onConflict: "id" }
    ).select("whatsapp_number").single();
    if (error) {
      setNotice("Couldn't save the WhatsApp number: " + error.message);
    } else if (data?.whatsapp_number !== digits) {
      setNotice("The number was submitted, but Supabase did not confirm the saved value. Please try again.");
    } else {
      const { data: verified, error: verifyError } = await supabase.from("business_settings")
        .select("whatsapp_number").eq("id", 1).single();
      if (verifyError || verified?.whatsapp_number !== digits) {
        setNotice("The number could not be verified after saving. Please refresh the dashboard and check the saved value.");
      } else {
        setWhatsappNumber(verified.whatsapp_number);
        setNotice("WhatsApp number saved and verified. Customer orders will use " + verified.whatsapp_number + ".");
      }
    }
    setSavingContact(false);
  }

  async function toggleCelebration(field, enabled) {
    const allowed = ["ramadan_theme_enabled", "eid_fitr_theme_enabled", "eid_adha_theme_enabled"];
    if (!allowed.includes(field)) return;
    setCelebrationSettings((current) => ({ ...current, [field]: enabled }));
    const { error } = await supabase.from("business_settings").update({ [field]: enabled }).eq("id", 1);
    if (error) {
      setCelebrationSettings((current) => ({ ...current, [field]: !enabled }));
      setNotice("Couldn't update that celebration: " + error.message);
    } else {
      const labels = { ramadan_theme_enabled: "Ramadan", eid_fitr_theme_enabled: "Eid al-Fitr", eid_adha_theme_enabled: "Eid al-Adha" };
      setNotice(labels[field] + " website theme " + (enabled ? "turned on." : "turned off."));
    }
  }

  async function toggleBookings() {
    const next = !bookingsOpen;
    const { error } = await supabase.from("booking_settings").update({ bookings_open: next }).eq("id", 1);
    setNotice(error ? "Couldn't update booking status: " + error.message : next ? "Online bookings are now open." : "Online bookings are now paused.");
    if (!error) setBookingsOpen(next);
  }

  async function addBlockedDate(event) {
    event.preventDefault();
    if (!blockDate) return;
    const { error } = await supabase.from("blocked_dates").insert({ blocked_date: blockDate, reason: "Unavailable" });
    setNotice(error ? "Couldn't block this date: " + error.message : "Date blocked. Customers will not be able to submit orders for it.");
    if (!error) { setBlockDate(""); await loadDashboard(); }
  }

  async function unblockDate(date) {
    const { error } = await supabase.from("blocked_dates").delete().eq("blocked_date", date);
    setNotice(error ? "Couldn't reopen that date: " + error.message : "Date reopened.");
    if (!error) await loadDashboard();
  }

  if (checking) return <main className="admin-shell"><p>Checking secure admin access…</p></main>;
  if (!user) return (
    <main className="admin-shell"><section className="admin-login">
      <p className="eyebrow">MIA'S CAKES & TREATS</p><h1>Admin <em>sign in</em></h1>
      <p>This private area is only for the website owner.</p>
      <form onSubmit={login}><label>Admin email<input type="email" value={ADMIN_EMAIL} readOnly /></label>
        <button className="button button-dark" disabled={sending}>{sending ? "Sending secure link…" : "Email me a sign-in link"}</button></form>
      {notice && <p className="form-message" role="status">{notice}</p>}
      <a className="admin-back" href="/">← Back to the website</a>
    </section></main>
  );

  const categories = [...new Set(products.map((p) => p.category || "Other Treats"))];

  const menuBlock = (
    <>
            <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">YOUR FULL MENU</p><h2>Manage cakes & <em>treats</em></h2></div></div>
        <p className="admin-help">Add any kind of treat Mia makes. Categories are flexible—examples include Cakes, Cupcakes, Cookies, Brownies, Doughnuts, Desserts and Other Treats.</p>
        <form className="admin-product-add admin-product-add-expanded" onSubmit={addProduct}>
          <label>Item name<input required value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} placeholder="e.g. Vanilla birthday cake" /></label>
          <label>Category<input required list="mia-categories" value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} placeholder="e.g. Cakes, Cookies" /><datalist id="mia-categories">{categories.map((category) => <option key={category} value={category} />)}</datalist></label>
          <label>Description<input value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} placeholder="Flavour, size or details" /></label>
          <label>Base price (K)<input type="number" min="0" step="0.01" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} placeholder="For non-tier items" /></label>
          <label className="admin-tier-entry">Cake tier prices (optional)<input value={newProduct.tiers} onChange={(e) => setNewProduct({ ...newProduct, tiers: e.target.value })} placeholder="1:350, 2:600, 3:850" /><small>Enter tier:price pairs in Zambian Kwacha. Mia can enable or disable each tier later.</small></label>
          <button className="button button-dark">Add menu item</button>
        </form>
        <div className="admin-list">
          {products.length === 0 && <p>No menu items yet. Add Mia's first item above.</p>}
          {products.map((product) => <div className="admin-product admin-product-column" key={product.id}>
            <div className="admin-product-main"><div><strong>{product.name}</strong><small>{product.category || "Other Treats"} · {product.description || "No description"} · {product.price === null ? "Price on request" : "K" + Number(product.price).toFixed(2)}</small></div>
              <div className="admin-actions"><button onClick={() => updateProduct(product.id, { is_available: !product.is_available })}>{product.is_available ? "Hide item" : "Show item"}</button><button className="danger" onClick={() => removeProduct(product.id)}>Remove</button></div></div>
            {(product.tier_options || []).length > 0 || (product.category || "").toLowerCase() === "cakes" ? <div className="admin-tier-list"><div className="admin-tier-heading"><strong>Cake tier options</strong><button className="admin-save" onClick={() => editTiers(product)}>Edit tiers & prices</button></div>
              {(product.tier_options || []).map((tier, index) => <label className="admin-tier-toggle" key={tier.label + index}><input type="checkbox" checked={tier.available !== false} onChange={(e) => toggleTier(product, index, e.target.checked)} /><span>{tier.label}</span><b>K{Number(tier.price).toFixed(2)}</b></label>)}
              {(product.tier_options || []).length === 0 && <small>No tier options set yet. Add them with “Edit tiers & prices”.</small>}
            </div> : null}
          </div>)}
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">
    </>
  );
  const weeklyBlock = (
    <>
            <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">BOOKING CONTROL</p><h2>Weekly <em>availability</em></h2></div></div>
        <p className="admin-help">Switch on the days Mia is available, then set her opening and closing hours. Customers can request any time within those hours.</p>
        <div className="admin-days">{days.map((day) => <div className="admin-day" key={day.weekday}>
          <label className="admin-day-toggle"><input type="checkbox" checked={day.is_available} onChange={(e) => setDays((current) => current.map((x) => x.weekday === day.weekday ? { ...x, is_available: e.target.checked } : x))} /><strong>{DAYS[day.weekday]}</strong></label>
          <div className="admin-time-range">
            <label className="admin-time-label">Opens at<input type="time" value={String(day.opens_at || "").slice(0, 5)} onChange={(e) => setDays((current) => current.map((x) => x.weekday === day.weekday ? { ...x, opens_at: e.target.value } : x))} disabled={!day.is_available} /></label>
            <label className="admin-time-label">Closes at<input type="time" value={String(day.closes_at || "").slice(0, 5)} onChange={(e) => setDays((current) => current.map((x) => x.weekday === day.weekday ? { ...x, closes_at: e.target.value } : x))} disabled={!day.is_available} /></label>
          </div>
        </div>)}</div>
        <button className="button button-dark" onClick={saveWeeklySchedule} disabled={savingSchedule}>
          {savingSchedule ? "Saving weekly schedule…" : "Save weekly schedule"}
        </button>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">
    </>
  );
  const contactBlock = (
    <>
            <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">BUSINESS CONTACT</p><h2>WhatsApp <em>number</em></h2></div></div>
        <p className="admin-help">This is the WhatsApp number customers are directed to after submitting an order. Mia can update it here whenever her business number changes. Include the country code, for example +260971607591.</p>
        <form className="admin-block-form" onSubmit={saveBusinessContact}>
          <label>Business WhatsApp number<input type="tel" required maxLength="20" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="+260…" /></label>
          <button className="button button-dark" disabled={savingContact}>{savingContact ? "Saving number…" : "Save WhatsApp number"}</button>
        </form>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">
    </>
  );
  const celebrationBlock = (
    <>
            <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">SEASONAL WEBSITE PERSONALITY</p><h2>Celebration <em>Mode</em></h2></div></div>
        <p className="admin-help">The website automatically celebrates New Year's Day (1 January), International Women's Day (8 March), Zambia Independence Day (24 October) and Christmas (25 December). No settings or yearly updates are needed for these dates.</p>
        <div className="celebration-admin-fixed">
          <span>🎆 New Year's Day · 1 January</span>
          <span>🌷 International Women's Day · 8 March</span>
          <span>🇿🇲 Zambia Independence Day · 24 October</span>
          <span>🎄 Christmas · 25 December</span>
        </div>
        <p className="admin-help">For celebrations with dates that move each year, Mia can switch each theme on when the occasion begins and switch it off when it ends.</p>
        <div className="celebration-admin-options">
          <label className="celebration-admin-toggle"><span><strong>🌙 Ramadan</strong><small>Keep the Ramadan look active for the month.</small></span><input type="checkbox" checked={celebrationSettings.ramadan_theme_enabled} onChange={(e) => toggleCelebration("ramadan_theme_enabled", e.target.checked)} /></label>
          <label className="celebration-admin-toggle"><span><strong>✨ Eid al-Fitr</strong><small>Turn on the Eid al-Fitr look when ready.</small></span><input type="checkbox" checked={celebrationSettings.eid_fitr_theme_enabled} onChange={(e) => toggleCelebration("eid_fitr_theme_enabled", e.target.checked)} /></label>
          <label className="celebration-admin-toggle"><span><strong>🌙 Eid al-Adha</strong><small>Independent control for Eid al-Adha.</small></span><input type="checkbox" checked={celebrationSettings.eid_adha_theme_enabled} onChange={(e) => toggleCelebration("eid_adha_theme_enabled", e.target.checked)} /></label>
        </div>
      </section>

      <section className="admin-panel admin-booking-status"><div><p className="eyebrow">
    </>
  );


  return (
    <main className="admin-shell">
      <header className="admin-top"><div><p className="eyebrow">MIA'S CAKES & TREATS</p><h1>Owner's <em>dashboard</em></h1></div><button className="admin-signout" onClick={() => supabase.auth.signOut()}>Sign out</button></header>
      <p className="admin-welcome">Signed in as {user.email}</p>
      {notice && <p className="form-message" role="status">{notice}</p>}
      {busy && <p>Refreshing dashboard…</p>}
      <nav className="admin-section-nav" aria-label="Admin sections">
        <button className={activeSection === "overview" ? "active" : ""} onClick={() => setActiveSection("overview")}>⌂ <span>Overview</span></button>
        <button className={activeSection === "orders" ? "active" : ""} onClick={() => setActiveSection("orders")}>▣ <span>Orders</span></button>
        <button className={activeSection === "availability" ? "active" : ""} onClick={() => setActiveSection("availability")}>▦ <span>Availability</span></button>
        <button className={activeSection === "menu" ? "active" : ""} onClick={() => setActiveSection("menu")}>♧ <span>Menu & Prices</span></button>
        <button className={activeSection === "reviews" ? "active" : ""} onClick={() => setActiveSection("reviews")}>♡ <span>Reviews</span></button>
        <button className={activeSection === "contact" ? "active" : ""} onClick={() => setActiveSection("contact")}>☏ <span>Contact Details</span></button>
        <button className={activeSection === "celebrations" ? "active" : ""} onClick={() => setActiveSection("celebrations")}>✧ <span>Celebration Mode</span></button>
      </nav>

      {activeSection === "overview" && <section className="admin-panel admin-overview">
        <p className="eyebrow">WELCOME BACK, MIA</p><h2>Your business, <em>at a glance</em></h2>
        <p className="admin-help">Choose a section below to manage that part of your website.</p>
        <div className="admin-overview-grid">
          <button onClick={() => setActiveSection("orders")}>▣ <strong>Orders</strong><small>View customer orders</small></button>
          <button onClick={() => setActiveSection("availability")}>▦ <strong>Availability</strong><small>Working days and hours</small></button>
          <button onClick={() => setActiveSection("menu")}>♧ <strong>Menu & Prices</strong><small>Cakes and treats</small></button>
          <button onClick={() => setActiveSection("reviews")}>♡ <strong>Reviews</strong><small>Customer feedback</small></button>
          <button onClick={() => setActiveSection("contact")}>☏ <strong>Contact Details</strong><small>WhatsApp number</small></button>
          <button onClick={() => setActiveSection("celebrations")}>✧ <strong>Celebration Mode</strong><small>Seasonal themes</small></button>
        </div>
        <div className="admin-overview-status"><strong>Online bookings are {bookingsOpen ? "open" : "paused"}.</strong><button className="admin-save" onClick={() => setActiveSection("availability")}>Manage availability</button></div>
      </section>}
      {activeSection === "orders" && <section className="admin-panel"><p className="eyebrow">CUSTOMER ORDERS</p><h2>Manage <em>orders</em></h2><p className="admin-help">The orders page is being prepared. Your existing order records remain safely stored.</p></section>}
      {activeSection === "reviews" && <section className="admin-panel"><p className="eyebrow">CUSTOMER FEEDBACK</p><h2>Manage <em>reviews</em></h2><p className="admin-help">The reviews page will let Mia approve, reject and remove customer reviews.</p></section>}
      {activeSection === "menu" && <>{menuBlock}</>}
      {activeSection === "availability" && <>{weeklyBlock}      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">SPECIAL CLOSURES</p><h2>Block a <em>date</em></h2></div></div>
        <p className="admin-help">Blocked dates are rejected by the booking system, even if a customer has an old page open.</p>
        <form className="admin-block-form" onSubmit={addBlockedDate}><label>Unavailable date<input type="date" required value={blockDate} onChange={(e) => setBlockDate(e.target.value)} /></label><button className="button button-dark">Block date</button></form>
        {blocked.length === 0 ? <p className="admin-help">No dates are currently blocked.</p> : blocked.map((row) => <div className="admin-product" key={row.blocked_date}><strong>{row.blocked_date}</strong><button className="admin-save" onClick={() => unblockDate(row.blocked_date)}>Reopen date</button></div>)}
      </section>

      <section className="admin-panel admin-booking-status"><div><p className="eyebrow">TEMPORARY CLOSURE</p><h2>Online bookings are <em>{bookingsOpen ? "open" : "paused"}</em></h2><p className="admin-help">Pause all new online orders whenever needed.</p></div>
        <button className="button button-dark" onClick={toggleBookings}>{bookingsOpen ? "Pause bookings" : "Reopen bookings"}</button></section>
</>}
      {activeSection === "contact" && <>{contactBlock}</>}
      {activeSection === "celebrations" && <>{celebrationBlock}</>}
      <a className="admin-back" href="/">← View customer website</a>
    </main>
  );
}
