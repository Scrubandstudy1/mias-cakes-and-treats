"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const lusakaToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Lusaka", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());

const addDays = (date, days) => {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};

export default function OrderForm() {
  const [products, setProducts] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [blockedDates, setBlockedDates] = useState([]);
  const [bookingsOpen, setBookingsOpen] = useState(true);
  const [minimumNotice, setMinimumNotice] = useState(7);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [fulfilment, setFulfilment] = useState("collection");
  const [address, setAddress] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [selections, setSelections] = useState({});
  const [customItem, setCustomItem] = useState("");
  const [customQuantity, setCustomQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [allergies, setAllergies] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  async function loadOptions() {
    if (!supabase) {
      setOptionsError("The ordering service is not configured yet. Please contact Mia on WhatsApp.");
      setLoadingOptions(false);
      return;
    }
    const [p, a, b, s] = await Promise.all([
      supabase.from("products").select("id,name,category,description,price,tier_options").eq("is_available", true).order("display_order"),
      supabase.from("weekly_availability").select("weekday,is_available,time_slots"),
      supabase.from("blocked_dates").select("blocked_date"),
      supabase.from("booking_settings").select("bookings_open,minimum_notice_days").eq("id", 1).maybeSingle(),
    ]);
    const error = p.error || a.error || b.error || s.error;
    if (error) setOptionsError("We couldn't load the current menu or collection times. Please refresh or contact Mia on WhatsApp.");
    setProducts(p.data || []);
    setAvailability(a.data || []);
    setBlockedDates((b.data || []).map((row) => row.blocked_date));
    setBookingsOpen(s.data?.bookings_open ?? true);
    setMinimumNotice(s.data?.minimum_notice_days ?? 7);
    setLoadingOptions(false);
  }

  useEffect(() => { loadOptions(); }, []);

  const minDate = useMemo(() => addDays(lusakaToday(), minimumNotice), [minimumNotice]);
  const availableTimes = useMemo(() => {
    if (!selectedDate || blockedDates.includes(selectedDate)) return [];
    const weekday = new Date(selectedDate + "T12:00:00").getDay();
    const day = availability.find((item) => Number(item.weekday) === weekday);
    return day?.is_available && Array.isArray(day.time_slots) ? day.time_slots : [];
  }, [selectedDate, availability, blockedDates]);

  useEffect(() => { if (!availableTimes.includes(selectedTime)) setSelectedTime(""); }, [availableTimes, selectedTime]);

  const chosenProducts = products.filter((product) => Number(selections[product.id]?.quantity || 0) > 0);
  const hasCustomItem = customItem.trim().length > 0 && Number(customQuantity) >= 1 && Number(customQuantity) <= 500;
  const hasItems = chosenProducts.length > 0 || hasCustomItem;
  const categories = [...new Set(products.map((product) => product.category || "Other Treats"))];

  function updateSelection(productId, changes) {
    setSelections((current) => ({ ...current, [productId]: { quantity: 1, ...(current[productId] || {}), ...changes } }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    if (!supabase) { setMessage("The ordering service is unavailable. Please contact Mia on WhatsApp."); return; }
    if (!bookingsOpen) { setMessage("Online bookings are temporarily closed. Please contact Mia on WhatsApp."); return; }
    if (!hasItems) { setMessage("Please select at least one menu item or describe the custom treat you would like."); return; }
    if (selectedDate < minDate || blockedDates.includes(selectedDate) || !selectedTime || !availableTimes.includes(selectedTime)) {
      setMessage(blockedDates.includes(selectedDate) ? "That date is unavailable. Please choose another date." : "Please choose an available date and time at least one week in advance.");
      return;
    }
    if (fulfilment === "delivery" && !address.trim()) { setMessage("Please enter your delivery address."); return; }
    for (const product of chosenProducts) {
      const tierOptions = (product.tier_options || []).filter((tier) => tier.available !== false);
      if (tierOptions.length && !selections[product.id]?.tierLabel) {
        setMessage("Please choose a cake tier for " + product.name + ".");
        return;
      }
    }

    setSubmitting(true);
    const orderId = crypto.randomUUID();
    const preferredDateTime = new Date(selectedDate + "T" + selectedTime + ":00+02:00").toISOString();
    const items = [
      ...chosenProducts.map((product) => {
        const selection = selections[product.id] || {};
        const tierLabel = selection.tierLabel;
        return {
          order_id: orderId, product_id: product.id,
          item_name: product.name + (tierLabel ? " (" + tierLabel + ")" : ""),
          quantity: Number(selection.quantity),
          unit_price: tierLabel ? selection.unitPrice : product.price,
        };
      }),
      ...(hasCustomItem ? [{ order_id: orderId, product_id: null, item_name: customItem.trim(), quantity: Number(customQuantity), unit_price: null }] : []),
    ];

    const { error: orderError } = await supabase.from("customer_orders").insert({
      id: orderId, customer_name: name.trim(), customer_phone: phone.trim(),
      preferred_datetime: preferredDateTime, order_notes: notes.trim() || null,
      allergy_information: allergies.trim() || null, fulfilment_type: fulfilment,
      delivery_address: fulfilment === "delivery" ? address.trim() : null,
    });
    if (orderError) {
      setMessage(orderError.message.includes("week") || orderError.message.includes("unavailable") || orderError.message.includes("closed")
        ? orderError.message : "We couldn't submit your order. Please check your details and try again, or contact Mia on WhatsApp.");
      setSubmitting(false); return;
    }
    const { error: itemsError } = await supabase.from("order_items").insert(items);
    if (itemsError) {
      setMessage("Your order was received, but we couldn't save the item list. Please contact Mia on WhatsApp and mention your name.");
      setSubmitting(false); return;
    }
    setMessage("Thank you! Your order request has been submitted. Mia will contact you to confirm it.");
    setName(""); setPhone(""); setAddress(""); setSelectedDate(""); setSelectedTime("");
    setSelections({}); setCustomItem(""); setCustomQuantity("1"); setNotes(""); setAllergies(""); setFulfilment("collection");
    setSubmitting(false);
  }

  if (loadingOptions) return <p className="order-loading">Loading the menu and available collection times…</p>;

  return (
    <form className="customer-order-form" onSubmit={handleSubmit}>
      {optionsError && <p className="form-message form-warning" role="status">{optionsError}</p>}
      {!bookingsOpen && <p className="form-message form-warning">Online bookings are temporarily closed. Please contact Mia on WhatsApp.</p>}
      <div className="form-grid">
        <label>Full name<input required maxLength="120" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></label>
        <label>Phone number<input required maxLength="40" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+260…" /></label>
      </div>
      <fieldset className="form-fieldset"><legend>What would you like to order?</legend>
        {categories.length ? categories.map((category) => <div className="menu-category" key={category}>
          <h3>{category}</h3>
          <div className="product-choices">{products.filter((product) => (product.category || "Other Treats") === category).map((product) => {
            const selected = Number(selections[product.id]?.quantity || 0) > 0;
            const tiers = (product.tier_options || []).filter((tier) => tier.available !== false);
            return <div className="product-choice" key={product.id}>
              <label className="product-check"><input type="checkbox" checked={selected} onChange={(e) => {
                if (!e.target.checked) setSelections((current) => { const next = { ...current }; delete next[product.id]; return next; });
                else updateSelection(product.id, { quantity: 1 });
              }} /><span><strong>{product.name}</strong>{product.description ? <small>{product.description}</small> : null}</span>
                {tiers.length === 0 && product.price !== null ? <b>K{Number(product.price).toFixed(2)}</b> : null}
              </label>
              {selected && tiers.length > 0 && <div className="product-options"><label>Cake tier<select required value={selections[product.id]?.tierLabel || ""} onChange={(e) => {
                const tier = tiers.find((item) => item.label === e.target.value);
                updateSelection(product.id, { tierLabel: tier?.label || "", unitPrice: tier?.price ?? null });
              }}><option value="">Choose a tier</option>{tiers.map((tier) => <option key={tier.label} value={tier.label}>{tier.label} — K{Number(tier.price).toFixed(2)}</option>)}</select></label></div>}
              {selected && <label className="quantity-control">Quantity<input type="number" min="1" max="500" value={selections[product.id]?.quantity ?? 1} onChange={(e) => updateSelection(product.id, { quantity: e.target.value })} /></label>}
            </div>;
          })}</div>
        </div>) : <p className="form-hint">Mia's menu is being updated. You can still describe the treat you'd like below.</p>}
        <label className="full-field">Custom item / special treat (optional)<input value={customItem} onChange={(e) => setCustomItem(e.target.value)} placeholder="e.g. A custom dessert table or special cake" maxLength="160" /></label>
        {customItem.trim() && <label className="quantity-control">Quantity<input type="number" min="1" max="500" value={customQuantity} onChange={(e) => setCustomQuantity(e.target.value)} /></label>}
      </fieldset>
      <fieldset className="form-fieldset"><legend>Collection or delivery</legend>
        <div className="choice-row"><label><input type="radio" name="fulfilment" value="collection" checked={fulfilment === "collection"} onChange={() => setFulfilment("collection")} /> Collection</label><label><input type="radio" name="fulfilment" value="delivery" checked={fulfilment === "delivery"} onChange={() => setFulfilment("delivery")} /> Delivery</label></div>
        {fulfilment === "delivery" && <label className="full-field">Delivery address<textarea required rows="2" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Enter your delivery address" /></label>}
        <div className="form-grid">
          <label>Preferred date<input type="date" required min={minDate} value={selectedDate} onChange={(e) => {
            const next = e.target.value;
            setSelectedTime("");
            if (blockedDates.includes(next)) { setSelectedDate(""); setMessage("Mia is unavailable on that date. Please choose another date."); }
            else setSelectedDate(next);
          }} /></label>
          <label>Preferred time<select required value={selectedTime} onChange={(e) => setSelectedTime(e.target.value)} disabled={!selectedDate || availableTimes.length === 0}><option value="">Choose an available time</option>{availableTimes.map((time) => <option key={time} value={time}>{time}</option>)}</select></label>
        </div>
        {selectedDate && blockedDates.includes(selectedDate) && <p className="form-hint">This date is blocked by Mia. Please choose another date.</p>}
        {selectedDate && availableTimes.length === 0 && <p className="form-hint">No collection or delivery times are available on this date. Please choose another date.</p>}
        <p className="form-hint">Orders must be placed at least one week in advance. Your selected date and time are subject to confirmation by Mia.</p>
      </fieldset>
      <label className="full-field">Anything else you'd like Mia to know?<textarea rows="3" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Flavour, colours, message, occasion, design details…" /></label>
      <label className="full-field">Allergies or dietary requirements<textarea rows="2" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Please list any allergies or dietary requirements, or write None." /></label>
      {message && <p className="form-message" role="status">{message}</p>}
      <button className="button button-dark order-submit" type="submit" disabled={submitting || !bookingsOpen}>{submitting ? "Submitting your order…" : "Submit order request"} <span>↗</span></button>
      <p className="small-note">Mia will contact you to confirm your order and any delivery details.</p>
    </form>
  );
}
