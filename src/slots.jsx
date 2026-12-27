import React, { useState } from "react";
import { Sunrise, Sun, Sunset, CalendarClock, Check } from "lucide-react";
import { pick } from "../lib/copy";
import { Dialog } from "./shared";

export function Slots({ lang, send, disabled }) {
  const [open, set] = useState(false),
    [selected, choose] = useState("");
  const p = (...words) => pick(lang, ...words);
  const now = Date.now() + 19800000;
  const days = [0, 1, 2, 3]
    .map((n) => new Date(now + n * 86400000))
    .filter((d) => d.getUTCDay() !== 0);
  const stamp = (d) => d.toISOString().slice(0, 10);
  const chosen = days.find((d) => stamp(d) === selected) || days[0];
  const label = p("Choose a slot", "Slot chunein", "समय चुनें", "நேரம் தேர்வு");
  const locale = { hi: "hi-IN", ta: "ta-IN" }[lang] || "en-IN";
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => set(true)}>
        <CalendarClock size={14} />
        {label}
      </button>
      {open && (
        <Dialog title={label} close={() => set(false)}>
          <div className="dateChoices">
            {days.map((d) => (
              <button
                key={stamp(d)}
                className="dateBtn"
                aria-pressed={d === chosen}
                onClick={() => choose(stamp(d))}
              >
                {d.toLocaleDateString(locale, {
                  timeZone: "UTC",
                  weekday: "short",
                })}
                <strong>
                  {d.toLocaleDateString(locale, {
                    timeZone: "UTC",
                    day: "numeric",
                    month: "short",
                  })}
                </strong>
              </button>
            ))}
          </div>
          <small>
            {p(
              "India time. Confirm the new slot in chat.",
              "India time. Chat mein confirm karein.",
              "भारतीय समय। चैट में पुष्टि करें।",
              "இந்திய நேரம். அரட்டையில் உறுதி செய்யவும்.",
            )}
          </small>
          <div className="slotList">
            {[
              [Sunrise, p("Morning", "Subah", "सुबह", "காலை")],
              [Sun, p("Afternoon", "Dopahar", "दोपहर", "மதியம்")],
              [Sunset, p("Evening", "Shaam", "शाम", "மாலை")],
            ].map(([Icon, word]) => (
              <button
                className="btn"
                key={word}
                onClick={() => {
                  set(false);
                  send(stamp(chosen) + " " + word);
                }}
              >
                <Icon />
                {word}
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
