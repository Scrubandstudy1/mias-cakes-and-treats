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
  const [businessWhatsapp, setBusinessWhatsapp] = useState("");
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
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date(addDays(lusakaToday(), 7) + "T12:00:00");
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  async function loadOptions() {
    if (!supabase) {
      setOptionsError("The ordering service is not configured yet. Please contact Mia on WhatsApp.");
      setLoadingOptions(false);
      return;
    }
    const [p, a, b, s, contact] = await Promise.all([
      supabase.from("products").select("id,name,category,description,price,tier_options").eq("is_available", true).order("display_order"),
      supabase.from("weekly_availability").select("weekday,is_available,opens_at,closes_at"),
      supabase.from("blocked_dates").select("blocked_date"),
      supabase.from("booking_settings").select("bookings_open,minimum_notice_days").eq("id", 1).maybeSingle(),
      supabase.from("business_settings").select("whatsapp_number").eq("id", 1).maybeSingle(),
    ]);
    const error = p.error || a.error || b.error || s.error || contact.error;
    if (error) setOptionsError("We couldn't load the current menu or collection times. Please refresh or contact Mia on WhatsApp.");
    setProducts(p.data || []);
    setAvailability(a.data || []);
    setBlockedDates((b.data || []).map((row) => row.blocked_date));
    setBookingsOpen(s.data?.bookings_open ?? true);
    setMinimumNotice(s.data?.minimum_notice_days ?? 7);
    setBusinessWhatsapp(contact.data?.whatsapp_number || "");
    setLoadingOptions(false);
  }

  useEffect(() => {
    loadOptions();
    const refresh = () => { if (document.visibilityState === "visible") loadOptions(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const minDate = useMemo(() => addDays(lusakaToday(), minimumNotice), [minimumNotice]);
  const selectedDay = useMemo(() => {
    if (!selectedDate || blockedDates.includes(selectedDate)) return null;
    const weekday = new Date(selectedDate + "T12:00:00").getDay();
    return availability.find((item) => Number(item.weekday) === weekday && item.is_available) || null;
  }, [selectedDate, availability, blockedDates]);
  const timeIsValid = Boolean(selectedDay?.opens_at && selectedDay?.closes_at
    && selectedTime >= String(selectedDay.opens_at).slice(0, 5)
    && selectedTime < String(selectedDay.closes_at).slice(0, 5));

  const monthLabel = calendarMonth.toLocaleDateString("en-ZM", { month: "long", year: "numeric" });
  const calendarCells = Array.from({ length: 42 }, (_, index) =>
    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1 - calendarMonth.getDay() + index)
  );
  const dateKey = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const canChooseDate = (date) => {
    const key = dateKey(date);
    const day = availability.find((item) => Number(item.weekday) === date.getDay());
    return key >= minDate && !blockedDates.includes(key) && Boolean(day?.is_available && day.opens_at && day.closes_at);
  };

  useEffect(() => { if (!timeIsValid) setSelectedTime(""); }, [selectedDay, selectedTime, timeIsValid]);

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
    // Refresh the live booking rules immediately before accepting the order.
    const [latestBlocked, latestAvailability, latestSettings, latestContact] = await Promise.all([
      supabase.from("blocked_dates").select("blocked_date"),
      supabase.from("weekly_availability").select("weekday,is_available,opens_at,closes_at"),
      supabase.from("booking_settings").select("bookings_open,minimum_notice_days").eq("id", 1).maybeSingle(),
      supabase.from("business_settings").select("whatsapp_number").eq("id", 1).maybeSingle(),
    ]);
    if (latestBlocked.error || latestAvailability.error || latestSettings.error) {
      setMessage("We couldn't verify Mia's latest availability. Please refresh the page and try again.");
      return;
    }
    if (latestContact.error || !latestContact.data?.whatsapp_number) {
      setMessage("We couldn't retrieve Mia's saved WhatsApp number. Please refresh the page or contact Mia directly before submitting.");
      return;
    }
    const freshBlocked = (latestBlocked.data || []).map((row) => row.blocked_date);
    const freshDays = latestAvailability.data || [];
    const freshMinDate = addDays(lusakaToday(), latestSettings.data?.minimum_notice_days ?? 7);
    const freshWeekday = new Date(selectedDate + "T12:00:00").getDay();
    const freshDay = freshDays.find((item) => Number(item.weekday) === freshWeekday && item.is_available);
    const freshOpen = String(freshDay?.opens_at || "").slice(0, 5);
    const freshClose = String(freshDay?.closes_at || "").slice(0, 5);
    if (!latestSettings.data?.bookings_open || selectedDate < freshMinDate || freshBlocked.includes(selectedDate)
      || !freshDay || !selectedTime || selectedTime < freshOpen || selectedTime >= freshClose) {
      setBlockedDates(freshBlocked);
      setAvailability(freshDays);
      setBookingsOpen(latestSettings.data?.bookings_open ?? false);
      setMessage(freshBlocked.includes(selectedDate) ? "That date has been blocked by Mia. Please choose another date." : "That date or time is no longer available. Please choose another option.");
      return;
    }
    const destinationNumber = String(latestContact.data.whatsapp_number).replace(/\D/g, "");
    if (!/^\d{8,15}$/.test(destinationNumber)) { setMessage("Mia’s WhatsApp contact number is not available yet. Please contact the business directly before submitting."); return; }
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
    const whatsappLines = [
      "Hello Mia! I have just submitted an order request through your website.",
      "",
      "Name: " + name.trim(),
      "Phone: " + phone.trim(),
      "Order:",
      ...items.map((item) => "- " + item.quantity + " x " + item.item_name),
      "Preferred date: " + selectedDate,
      "Preferred time: " + selectedTime,
      "Collection or delivery: " + (fulfilment === "delivery" ? "Delivery" : "Collection"),
      ...(fulfilment === "delivery" ? ["Delivery address: " + address.trim()] : []),
      ...(notes.trim() ? ["Additional details: " + notes.trim()] : []),
      ...(allergies.trim() ? ["Allergies / dietary requirements: " + allergies.trim()] : []),
      "",
      "Please let me know the next steps and confirm availability. Thank you!"
    ];
    const whatsappUrl = "https://wa.me/" + destinationNumber + "?text=" + encodeURIComponent(whatsappLines.join("\n"));
    setMessage("Your order request has been saved. Opening WhatsApp so you can send the details to Mia…");
    setName(""); setPhone(""); setAddress(""); setSelectedDate(""); setSelectedTime("");
    setSelections({}); setCustomItem(""); setCustomQuantity("1"); setNotes(""); setAllergies(""); setFulfilment("collection");
    setSubmitting(false);
    window.location.href = whatsappUrl;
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
              {selected && tiers.length > 0 && <div className="product-options"><label>Product option<select required value={selections[product.id]?.tierLabel || ""} onChange={(e) => {
                const tier = tiers.find((item) => item.label === e.target.value);
                updateSelection(product.id, { tierLabel: tier?.label || "", unitPrice: tier?.price ?? null });
              }}><option value="">Choose an option</option>{tiers.map((tier) => <option key={tier.label} value={tier.label}>{tier.label} — K{Number(tier.price).toFixed(2)}</option>)}</select></label></div>}
              {selected && <label className="quantity-control">Quantity<input type="number" min="1" max="500" value={selections[product.id]?.quantity ?? 1} onFocus={(e) => e.target.select()} onChange={(e) => updateSelection(product.id, { quantity: e.target.value })} /></label>}
            </div>;
          })}</div>
        </div>) : <p className="form-hint">Mia's menu is being updated. You can still describe the treat you'd like below.</p>}
        <label className="full-field">Custom item / special treat (optional)<input value={customItem} onChange={(e) => setCustomItem(e.target.value)} placeholder="e.g. A custom dessert table or special cake" maxLength="160" /></label>
        {customItem.trim() && <label className="quantity-control">Quantity<input type="number" min="1" max="500" value={customQuantity} onChange={(e) => setCustomQuantity(e.target.value)} /></label>}
      </fieldset>
      <fieldset className="form-fieldset"><legend>Collection or delivery</legend>
        <div className="choice-row"><label><input type="radio" name="fulfilment" value="collection" checked={fulfilment === "collection"} onChange={() => setFulfilment("collection")} /> Collection</label><label><input type="radio" name="fulfilment" value="delivery" checked={fulfilment === "delivery"} onChange={() => setFulfilment("delivery")} /> Delivery</label></div>
        {fulfilment === "delivery" && <label className="full-field">Delivery address<textarea required rows="2" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Enter your delivery address" /></label>}
        <div className="booking-calendar">
          <div className="calendar-heading">
            <button type="button" className="admin-save" onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))} disabled={calendarMonth <= new Date(minDate.slice(0, 7) + "-01T12:00:00")}>Previous</button>
            <strong>{monthLabel}</strong>
            <button type="button" className="admin-save" onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}>Next</button>
          </div>
          <div className="calendar-grid">
            {weekdayNames.map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}
            {calendarCells.map((date) => {
              const key = dateKey(date);
              const inMonth = date.getMonth() === calendarMonth.getMonth();
              const blocked = blockedDates.includes(key);
              const selectable = inMonth && canChooseDate(date);
              return <button type="button" key={key} className={"calendar-day" + (selectedDate === key ? " selected" : "") + (blocked ? " blocked" : "") + (!inMonth ? " outside" : "")}
                disabled={!selectable} title={blocked ? "Unavailable — blocked by Mia" : selectable ? "Available" : "Unavailable"}
                onClick={() => { setSelectedDate(key); setSelectedTime(""); setMessage(""); }}>
                {date.getDate()}
              </button>;
            })}
          </div>
          <p className="form-hint">Choose an available date. Grey dates are unavailable or blocked by Mia. Orders must be placed at least one week ahead.</p>
        </div>
        {selectedDate && selectedDay && <label className="full-field">Preferred time
          <input type="time" required min={String(selectedDay.opens_at).slice(0, 5)} max={String(selectedDay.closes_at).slice(0, 5)}
            value={selectedTime} onChange={(e) => setSelectedTime(e.target.value)} />
          <small>Available from {String(selectedDay.opens_at).slice(0, 5)} until {String(selectedDay.closes_at).slice(0, 5)}. The closing time itself is not available.</small>
        </label>}
        {selectedDate && !selectedDay && <p className="form-hint">No collection or delivery hours are available on this date. Please choose another date.</p>}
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
