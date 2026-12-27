"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const FIXED_CELEBRATIONS = {
  "01-01": { key: "new-year", name: "Happy New Year", greeting: "A fresh year, a little extra sweetness!", symbol: "🎆" },
  "03-08": { key: "womens-day", name: "Happy International Women's Day", greeting: "Celebrating the women who make life sweeter.", symbol: "🌷" },
  "10-24": { key: "independence", name: "Happy Zambia Independence Day", greeting: "Celebrating Zambia with love and sweetness!", symbol: "🇿🇲" },
  "12-25": { key: "christmas", name: "Merry Christmas", greeting: "Wishing you a season filled with love and treats!", symbol: "🎄" },
};

const OPTIONAL_CELEBRATIONS = [
  { field: "ramadan_theme_enabled", key: "ramadan", name: "Ramadan Mubarak", greeting: "A month of blessings, reflection and togetherness.", symbol: "🌙" },
  { field: "eid_fitr_theme_enabled", key: "eid-fitr", name: "Eid Mubarak", greeting: "Wishing you a joyful Eid filled with sweetness!", symbol: "✨" },
  { field: "eid_adha_theme_enabled", key: "eid-adha", name: "Eid al-Adha Mubarak", greeting: "Wishing you and your loved ones a blessed Eid.", symbol: "🌙" },
];

function lusakaMonthDay() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lusaka",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return month + "-" + day;
}

function BakeryMascot({ symbol }) {
  return (
    <span className="celebration-mascot" aria-hidden="true">
      <svg viewBox="0 0 100 100" role="img">
        <path d="M17 43c-4-17 10-27 22-23 6-18 33-18 40 1 13-2 21 11 15 23-5 10-17 12-38 12S22 55 17 43Z" fill="#f6a9c5" stroke="#7b3655" strokeWidth="3" />
        <path d="M25 53h50l-7 36H32Z" fill="#ffd9e7" stroke="#7b3655" strokeWidth="3" strokeLinejoin="round" />
        <path d="M34 63h32M36 73h28M38 83h24" stroke="#e982aa" strokeWidth="3" strokeLinecap="round" />
        <circle cx="40" cy="43" r="3.5" fill="#38212b" /><circle cx="61" cy="43" r="3.5" fill="#38212b" />
        <path d="M44 51q7 7 14 0" fill="none" stroke="#7b3655" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M47 16q3-8 7 0" fill="none" stroke="#fff5f8" strokeWidth="3" strokeLinecap="round" />
        <circle cx="29" cy="51" r="4" fill="#ef8cad" /><circle cx="72" cy="51" r="4" fill="#ef8cad" />
      </svg>
      <span className="celebration-mascot-accessory">{symbol}</span>
    </span>
  );
}

export default function CelebrationMode() {
  const [settings, setSettings] = useState({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setLoaded(true); return; }
      const { data } = await supabase.from("business_settings")
        .select("ramadan_theme_enabled,eid_fitr_theme_enabled,eid_adha_theme_enabled")
        .eq("id", 1).maybeSingle();
      if (active) {
        setSettings(data || {});
        setLoaded(true);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  if (!loaded) return null;

  const fixed = FIXED_CELEBRATIONS[lusakaMonthDay()];
  const optional = OPTIONAL_CELEBRATIONS.find((item) => settings[item.field] === true);
  const celebration = optional || fixed;
  if (!celebration) return null;

  return (
    <aside className={"celebration-banner celebration-" + celebration.key} aria-label={celebration.name}>
      <BakeryMascot symbol={celebration.symbol} />
      <div className="celebration-copy">
        <strong>{celebration.name}</strong>
        <span>{celebration.greeting}</span>
      </div>
      <span className="celebration-sparkle" aria-hidden="true">✦</span>
    </aside>
  );
}
