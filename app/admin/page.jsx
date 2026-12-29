"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const ADMIN_EMAIL = "miascakesandtreats0@gmail.com";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseTiers(value) {
  if (!value.trim()) return [];
  return value.split("\n").map((part) => {
    const line = part.trim();
    if (!line) return undefined;
    const match = line.match(/^([^|]+)\|([^|]+)\|(\d+(?:\.\d{1,2})?)$/);
    if (match) {
      const size = match[1].trim();
      const flavour = match[2].trim();
      return { label: size + " · " + flavour, size, flavour, price: Number(match[3]), available: true };
    }
    const twoPart = line.match(/^([^|]+)\|(\d+(?:\.\d{1,2})?)$/);
    if (twoPart) return { label: twoPart[1].trim(), size: twoPart[1].trim(), flavour: "", price: Number(twoPart[2]), available: true };
    const legacy = line.match(/^(\d+)\s*(?:-?\s*tier)?\s*:\s*(\d+(?:\.\d{1,2})?)$/i);
    if (legacy) return { label: Number(legacy[1]) + "-tier", size: Number(legacy[1]) + "-tier", flavour: "", price: Number(legacy[2]), available: true };
    return null;
  }).filter((item) => item !== undefined);
}

function tierText(tiers) {
  return (Array.isArray(tiers) ? tiers : []).map((tier) => {
    const size = tier.size || tier.label || "";
    const flavour = tier.flavour || "";
    return flavour ? size + " | " + flavour + " | " + tier.price : size + " | " + tier.price;
  }).join("\n");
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
      setNotice("Enter one variation per line as: size | flavour | price. Example: 6-inch | Vanilla | 350.");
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
    const entered = window.prompt("Edit product variations — one per line: size | flavour | price. Example: 6-inch | Vanilla | 350. Leave blank to remove all variations.", current);
    if (entered === null) return;
    const tiers = parseTiers(entered);
    if (entered.trim() && (tiers.some((tier) => !tier) || tiers.length === 0)) {
      setNotice("Please use one variation per line: size | flavour | price.");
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
      // Update this section locally instead of waiting for every dashboard query to reload.
      setDays(rows);
      setNotice("Weekly schedule saved. Mia's selected working days and hours will stay in place until she changes them.");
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

  return (
    <main className="admin-shell">
      <header className="admin-top"><div><p className="eyebrow">MIA'S CAKES & TREATS</p><h1>Owner's <em>dashboard</em></h1></div><button className="admin-signout" onClick={() => supabase.auth.signOut()}>Sign out</button></header>
      <p className="admin-welcome">Signed in as {user.email}</p>
      {notice && <p className="form-message" role="status">{notice}</p>}
      {busy && <p>Refreshing dashboard…</p>}

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">YOUR FULL MENU</p><h2>Manage cakes & <em>treats</em></h2></div></div>
        <p className="admin-help">Add any kind of treat Mia makes. Categories are flexible—examples include Cakes, Cupcakes, Cookies, Brownies, Doughnuts, Desserts and Other Treats.</p>
        <form className="admin-product-add admin-product-add-expanded" onSubmit={addProduct}>
          <label>Item name<input required value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} placeholder="e.g. Vanilla birthday cake" /></label>
          <label>Category<input required list="mia-categories" value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} placeholder="e.g. Cakes, Cookies" /><datalist id="mia-categories">{categories.map((category) => <option key={category} value={category} />)}</datalist></label>
          <label>Description<input value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} placeholder="Flavour, size or details" /></label>
          <label>Base price (K)<input type="number" min="0" step="0.01" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} placeholder="For non-tier items" /></label>
          <label className="admin-tier-entry">Product variations (optional)<textarea rows="3" value={newProduct.tiers} onChange={(e) => setNewProduct({ ...newProduct, tiers: e.target.value })} placeholder={"6-inch | Vanilla | 350\n8-inch | Chocolate | 520"} /><small>One option per line: size | flavour | price in Zambian Kwacha. Add as many as you need.</small></label>
          <button className="button button-dark">Add menu item</button>
        </form>
        <div className="admin-list">
          {products.length === 0 && <p>No menu items yet. Add Mia's first item above.</p>}
          {products.map((product) => <div className="admin-product admin-product-column" key={product.id}>
            <div className="admin-product-main"><div><strong>{product.name}</strong><small>{product.category || "Other Treats"} · {product.description || "No description"} · {product.price === null ? "Price on request" : "K" + Number(product.price).toFixed(2)}</small></div>
              <div className="admin-actions"><button onClick={() => updateProduct(product.id, { is_available: !product.is_available })}>{product.is_available ? "Hide item" : "Show item"}</button><button className="danger" onClick={() => removeProduct(product.id)}>Remove</button></div></div>
            {true ? <div className="admin-tier-list"><div className="admin-tier-heading"><strong>Product variations</strong><button className="admin-save" onClick={() => editTiers(product)}>Edit variations & prices</button></div>
              {(product.tier_options || []).map((tier, index) => <label className="admin-tier-toggle" key={tier.label + index}><input type="checkbox" checked={tier.available !== false} onChange={(e) => toggleTier(product, index, e.target.checked)} /><span>{tier.label}</span><b>K{Number(tier.price).toFixed(2)}</b></label>)}
              {(product.tier_options || []).length === 0 && <small>No variations added yet. Add sizes, flavours and prices with “Edit variations & prices”.</small>}
            </div> : null}
          </div>)}
        </div>
      </section>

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
        <button type="button" className="button button-dark" onClick={() => { void saveWeeklySchedule(); }} disabled={savingSchedule}>
          {savingSchedule ? "Saving weekly schedule…" : "Save weekly schedule"}
        </button>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">SPECIAL CLOSURES</p><h2>Block a <em>date</em></h2></div></div>
        <p className="admin-help">Blocked dates are rejected by the booking system, even if a customer has an old page open.</p>
        <form className="admin-block-form" onSubmit={addBlockedDate}><label>Unavailable date<input type="date" required value={blockDate} onChange={(e) => setBlockDate(e.target.value)} /></label><button className="button button-dark">Block date</button></form>
        {blocked.length === 0 ? <p className="admin-help">No dates are currently blocked.</p> : blocked.map((row) => <div className="admin-product" key={row.blocked_date}><strong>{row.blocked_date}</strong><button className="admin-save" onClick={() => unblockDate(row.blocked_date)}>Reopen date</button></div>)}
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="eyebrow">BUSINESS CONTACT</p><h2>WhatsApp <em>number</em></h2></div></div>
        <p className="admin-help">This is the WhatsApp number customers are directed to after submitting an order. Mia can update it here whenever her business number changes. Include the country code, for example +260971607591.</p>
        <form className="admin-block-form" onSubmit={saveBusinessContact}>
          <label>Business WhatsApp number<input type="tel" required maxLength="20" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="+260…" /></label>
          <button className="button button-dark" disabled={savingContact}>{savingContact ? "Saving number…" : "Save WhatsApp number"}</button>
        </form>
      </section>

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

      <section className="admin-panel admin-booking-status"><div><p className="eyebrow">TEMPORARY CLOSURE</p><h2>Online bookings are <em>{bookingsOpen ? "open" : "paused"}</em></h2><p className="admin-help">Pause all new online orders whenever needed.</p></div>
        <button className="button button-dark" onClick={toggleBookings}>{bookingsOpen ? "Pause bookings" : "Reopen bookings"}</button></section>
      <a className="admin-back" href="/">← View customer website</a>
    </main>
  );
}
