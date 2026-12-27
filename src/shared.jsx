import React, { useEffect, useRef, useState } from "react";
import {
  CheckCheck,
  Clock3,
  Headphones,
  Check,
  Undo2,
  MessageCircleMore,
  MessageCircleOff,
  LoaderCircle,
  X,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
export const reasons = {
  CUSTOMER_NOT_REACHABLE: "Unreachable",
  ADDRESS_ISSUE: "Address issue",
  COD_NOT_READY: "COD not ready",
  CUSTOMER_REFUSED: "Refused",
  FUTURE_DELIVERY_REQUESTED: "Reschedule",
};
export const langs = {
  en: "English",
  hi: "हिन्दी",
  hinglish: "Hinglish",
  ta: "தமிழ்",
};
export const statuses = {
  confirming: ["Confirming", MessageCircleMore],
  active: ["In chat", CheckCheck],
  waiting: ["Waiting", Clock3],
  human: ["Needs ops", Headphones],
  rescued: ["Rescued", Check],
  returned: ["Returned", Undo2],
  closed: ["Closed", MessageCircleOff],
  opted_out: ["Opted out", MessageCircleOff],
};
export const outcomes = {
  reattempt: "Re-attempt scheduled",
  address_update: "Address updated",
  prepaid: "Payment link sent",
  rto: "Return confirmed",
  opt_out: "Opted out",
  close_politely: "Chat closed",
};
export const fmt = (n) => n.toLocaleString("en-IN");
export const time = (t) =>
  new Date(t).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
    hour12: false,
  });
export const day = (t) =>
  new Date(t).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
export const duration = (t) =>
  !Number.isFinite(t)
    ? "—"
    : t < 1000
      ? "<1s"
      : t < 60000
        ? Math.max(1, Math.round(t / 1000)) + "s"
        : t < 3600000
          ? Math.floor(t / 60000) + "m"
          : Math.floor(t / 3600000) +
            "h " +
            Math.floor((t % 3600000) / 60000) +
            "m";
export const age = (t) =>
  Date.now() - t < 60000
    ? "Now"
    : Date.now() - t > 86400000
      ? day(t)
      : duration(Date.now() - t);
export function stats(list) {
  const resolved = list.filter(
    (c) => c.closed && ["rescued", "returned"].includes(c.status),
  );
  const saved = resolved.filter((c) => c.status === "rescued").length;
  const times = resolved.map((c) => c.closed - c.started).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  return {
    contacted: list.filter((c) => c.sent > 0).length,
    resolved: resolved.length,
    saved,
    rate: resolved.length
      ? +((100 * saved) / resolved.length).toFixed(1) + "%"
      : "—",
    median: duration(
      times.length % 2
        ? times[middle]
        : (times[middle - 1] + times[middle]) / 2,
    ),
    sent: list.reduce((a, b) => a + b.sent, 0),
  };
}
export async function api(path, body) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const result = await r.json().catch(() => null);
  if (!r.ok || !result)
    throw new Error(result?.error || "Connection interrupted. Try again.");
  return result;
}
export function useURL() {
  const [url, set] = useState(() => new URL(location.href));
  useEffect(() => {
    const change = () => set(new URL(location.href));
    window.addEventListener("popstate", change);
    return () => window.removeEventListener("popstate", change);
  }, []);
  function go(data, replace = false) {
    const next = new URL(location.href);
    for (const [k, v] of Object.entries(data))
      if (v) next.searchParams.set(k, v);
      else next.searchParams.delete(k);
    history[replace ? "replaceState" : "pushState"]({}, "", next);
    set(next);
  }
  return [Object.fromEntries(url.searchParams), go];
}
export function Mark() {
  return <img className="mark" src="/relay.svg" alt="" />;
}
export function Avatar({ name }) {
  const i = [...name].reduce((a, b) => a + b.charCodeAt(0), 0) % 7;
  return (
    <span className={"avatar av" + i}>
      {name
        .split(" ")
        .map((s) => s[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function Status({ s }) {
  const [label, Icon] = statuses[s] || statuses.waiting;
  return (
    <span className={"status " + s}>
      <Icon size={13} strokeWidth={2.1} />
      {label}
    </span>
  );
}
export function Busy() {
  return <LoaderCircle className="spin" size={17} />;
}
export function Select({ value, onChange, items, label, disabled = false }) {
  return (
    <label className="select">
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.entries(items).map(([key, value]) => (
          <option key={key} value={key}>
            {value}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  );
}
export function Dialog({ title, close, children, locked = false }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
      onClick={(e) => {
        if (!locked && e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="flex spread">
          <h2>{title}</h2>
          <button
            className="icon"
            aria-label="Close"
            disabled={locked}
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function ErrorNote({ text, retry }) {
  return text ? (
    <div className="error" role="alert">
      <AlertCircle size={16} />
      {text}
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  ) : null;
}
