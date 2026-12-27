import React, { useState, useEffect, useRef } from "react";
import {
  ExternalLink,
  Headphones,
  ArrowLeft,
  SendHorizontal,
  CheckCheck,
  History,
  Languages,
  UserRound,
  ArrowUpRight,
  RefreshCw,
  Bot,
  ShieldCheck,
  MessageCircle,
  ChevronDown,
  Copy,
  Check,
} from "lucide-react";
import {
  Mark,
  Status,
  Avatar,
  Busy,
  ErrorNote,
  Dialog,
  api,
  reasons,
  outcomes,
  langs,
  fmt,
  time,
  day,
} from "./shared";

import { Rail } from "./motion";
import { Voice } from "./voice";
import { Slots } from "./slots";
import { pick } from "../lib/copy";
function Timeline({ c }) {
  const [info, setInfo] = useState(),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setErr("");
    try {
      setInfo(await api("tracking/" + c.awb));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    load();
  }, [c.awb, c.closed]);
  return (
    <div className="scroll timeline">
      <div className="flex spread">
        <strong>TMS record</strong>
        <button
          className="icon"
          disabled={busy}
          onClick={load}
          aria-label="Refresh TMS"
        >
          {busy ? <Busy /> : <RefreshCw />}
        </button>
      </div>
      <ErrorNote text={err} retry={load} />
      {info && (
        <div className="track">
          <b>{info.status.replaceAll("_", " ")}</b> / {info.payment_mode}
          {info.next_attempt && (
            <p>
              {info.next_attempt.date} {info.next_attempt.slot}
            </p>
          )}
          {info.opted_out && <p>Opted out</p>}
        </div>
      )}
      <ol>
        {[
          ...c.events,
          ...(info?.timeline || [])
            .filter((x) => x.event !== "DELIVERY_FAILED")
            .map((x) => ({
              at: Date.parse(x.at),
              label: "TMS · " + x.event.replaceAll("_", " "),
            })),
        ]
          .sort((a, b) => b.at - a.at)
          .map((x, i) => (
            <li key={i} style={{ "--index": Math.min(i, 6) }}>
              <span>{x.label.replaceAll("_", " ")}</span>
              <small>
                {day(x.at)}, {time(x.at)} IST
              </small>
            </li>
          ))}
      </ol>
    </div>
  );
}
function Bubbles({ c, customer, sending }) {
  const ref = useRef();
  useEffect(() => {
    const box = ref.current;
    box.scrollTop = box.scrollHeight;
  }, [c.awb, c.messages.length, sending]);
  return (
    <div className="scroll bubbles" aria-live="polite" ref={ref}>
      <div className="divider">
        <span>
          {day(c.started) === day(Date.now()) ? "Today" : day(c.started)}
          {c.demo ? " · Pilot replay" : ""}
        </span>
      </div>
      {c.messages.map((m, i) => {
        const mine = customer ? m.role === "customer" : m.role !== "customer";
        return (
          <div className={"message " + (mine ? "mine" : "theirs")} key={i}>
            {!mine && !customer && <Avatar name={c.name} />}
            {!mine && customer && (
              <span className="agent">
                <Mark />
              </span>
            )}
            <div className="bubble">
              {m.role === "ops" && <b>Delivery desk</b>}
              <span>{m.text}</span>
              <small>
                {time(m.at)}
                {mine && <CheckCheck size={14} />}
              </small>
            </div>
          </div>
        );
      })}
      {sending && (
        <div className="typing">
          <i />
          <i />
          <i />
        </div>
      )}
      {!c.messages.length && (
        <p className="empty">Waiting for an operator to join.</p>
      )}
    </div>
  );
}
function Shipment({ c, close }) {
  const [copied, set] = useState(false);
  const [fallback, showLink] = useState(false);
  return (
    <Dialog title="Shipment details" close={close}>
      <dl>
        {[
          ["Customer", c.name],
          ["AWB", c.awb],
          ["Brand", c.brand],
          ["Destination", c.city],
          ["Order value", "₹" + fmt(c.amount)],
          ["Attempt", c.attempt],
          ["Failure", reasons[c.reason]],
          ["Language", langs[c.lang]],
          ["Status", <Status s={c.status} />],
        ].map(([a, b]) => (
          <div key={a}>
            <dt>{a}</dt>
            <dd>{b}</dd>
          </div>
        ))}
      </dl>
      <button
        className="btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              location.origin + "/?customer=" + c.awb,
            );
            set(true);
          } catch {
            showLink(true);
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Copied" : "Copy customer link"}
      </button>
      {fallback && (
        <input
          aria-label="Customer URL"
          readOnly
          onFocus={(e) => e.target.select()}
          value={location.origin + "/?customer=" + c.awb}
        />
      )}
    </Dialog>
  );
}
export default function Chat({
  c,
  onChange,
  customer = false,
  back,
  failure,
  retry,
  loading,
  tab = "chat",
  setTab,
}) {
  const [text, setText] = useState(""),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [details, show] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const human = c?.status === "human";
  const ops = human && !customer;
  async function action(path, message) {
    if (busy) return;
    setBusy(path);
    setError("");
    try {
      const chat = await api(path, { awb: c.awb, text: message });
      if (!mounted.current) return;
      setText("");
      onChange(chat);
      setTab?.("chat");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  if (!c || loading)
    return (
      <div className="panel chat skeleton">
        {back && (
          <button className="btn back" onClick={back}>
            <ArrowLeft />
            Back to queue
          </button>
        )}
        {failure ? (
          <ErrorNote text={failure} retry={retry} />
        ) : loading ? (
          <>
            <Busy />
            Loading conversation
          </>
        ) : (
          "Select a shipment to read its conversation"
        )}
      </div>
    );
  const close =
    c.closed ||
    ["opted_out", "returned", "rescued", "closed"].includes(c.status);
  return (
    <section
      className={"panel chat " + (customer ? "customer" : "")}
      aria-label="Conversation"
    >
      <div className="chatHead flex">
        {back && (
          <button
            className="icon back"
            aria-label="Back to queue"
            onClick={back}
          >
            <ArrowLeft />
          </button>
        )}
        {customer ? (
          <>
            <span className="agent">
              <Mark />
            </span>
            <div>
              <h2>
                Dellivery <ShieldCheck size={16} />
              </h2>
              <small>{c.brand} delivery support</small>
            </div>
          </>
        ) : (
          <>
            <button
              className="identity flex"
              onClick={() => show(true)}
              title="Shipment details"
            >
              <Avatar name={c.name} />
              <div>
                <h2>
                  {c.name}
                  <ChevronDown size={14} />
                </h2>
                <small>
                  {c.brand} <span>/</span> {c.city}
                </small>
              </div>
            </button>
            <div className="flex chatTools">
              {!close && (
                <button
                  className={"btn compact " + (human ? "accent" : "")}
                  disabled={!!busy}
                  onClick={() => action(human ? "release" : "takeover")}
                >
                  {busy && busy !== "message" && busy !== "operator" ? (
                    <Busy />
                  ) : human ? (
                    <Bot />
                  ) : (
                    <Headphones />
                  )}
                  {human ? "Resume AI" : "Take over"}
                </button>
              )}
              {close && <Status s={c.status} />}
              <a
                className="icon"
                aria-label="Open customer chat"
                title="Open customer chat"
                href={"/?customer=" + c.awb}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink />
              </a>
            </div>
          </>
        )}
      </div>
      {!customer && (
        <Rail className="tabs chatTabs" label="Shipment view">
          <button
            className={tab === "chat" ? "sel" : ""}
            onClick={() => setTab("chat")}
          >
            <MessageCircle />
            Conversation
          </button>
          <button
            className={tab === "timeline" ? "sel" : ""}
            onClick={() => setTab("timeline")}
          >
            <History />
            Timeline
          </button>
          <span className="flex">
            <Languages size={15} />
            {langs[c.lang]}
          </span>
        </Rail>
      )}
      {tab === "timeline" ? (
        <Timeline c={c} />
      ) : (
        <>
          {human && (
            <div className="info">
              {ops
                ? "AI paused. You’re replying as the operator."
                : "An operator will help you here."}
            </div>
          )}
          <Bubbles
            c={c}
            customer={customer}
            sending={busy === "message" || busy === "operator"}
          />
          {c.voice && <Voice c={c} customer={customer} onChange={onChange} />}
          <ErrorNote text={error} />
          {close ? (
            <div className="end flex" role="status">
              <ShieldCheck />
              {outcomes[c.outcome] || "Conversation closed"}
            </div>
          ) : (
            <div className="composer">
              {!human && (
                <div className="quick">
                  {!customer && (
                    <span>
                      <UserRound size={13} />
                      Customer
                    </span>
                  )}
                  {c.status === "confirming" && (
                    <>
                      <button
                        onClick={() =>
                          action(
                            "message",
                            {
                              hi: "हाँ, सही है",
                              ta: "ஆம், சரி",
                              hinglish: "Haan sahi hai",
                            }[c.lang] || "Yes, correct",
                          )
                        }
                        disabled={!!busy}
                      >
                        {customer
                          ? pick(c.lang, "Confirm", "Haan", "हाँ", "ஆம்")
                          : "Confirm"}
                      </button>
                      <button
                        disabled={!!busy}
                        onClick={() =>
                          action(
                            "message",
                            pick(c.lang, "No", "Nahi", "नहीं", "இல்லை"),
                          )
                        }
                      >
                        {customer
                          ? pick(c.lang, "Change", "Badlein", "बदलें", "மாற்று")
                          : "Change"}
                      </button>
                    </>
                  )}
                  {c.status !== "confirming" && (
                    <Slots
                      lang={c.lang}
                      send={(text) => action("message", text)}
                      disabled={!!busy}
                    />
                  )}
                  {!customer && c.status !== "confirming" && (
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={"/?customer=" + c.awb}
                    >
                      Open chat <ArrowUpRight size={14} />
                    </a>
                  )}
                </div>
              )}
              <form
                className="compose"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim()) action(ops ? "operator" : "message", text);
                }}
              >
                <input
                  aria-label="Message"
                  maxLength={1200}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    customer
                      ? "Type a message"
                      : ops
                        ? "Reply as operator…"
                        : "Reply as customer…"
                  }
                  disabled={!!busy}
                />
                <button
                  aria-label="Send message"
                  className="send"
                  disabled={!text.trim() || !!busy}
                >
                  {busy ? <Busy /> : <SendHorizontal size={18} />}
                </button>
              </form>
            </div>
          )}
        </>
      )}
      {details && <Shipment c={c} close={() => show(false)} />}
    </section>
  );
}
export function Customer({ awb }) {
  const [c, set] = useState(null),
    [err, setErr] = useState("");
  async function load() {
    try {
      const next = await api("chat/" + encodeURIComponent(awb));
      set((old) => (!old || old.updated <= next.updated ? next : old));
      setErr("");
    } catch (e) {
      setErr(e.message);
    }
  }
  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 6000);
    return () => clearInterval(timer);
  }, [awb]);
  return (
    <main className="phone">
      <ErrorNote text={err} retry={load} />
      {(c || !err) && <Chat customer c={c} onChange={set} loading={!c} />}
      <small>Dellivery sandbox · Use sample details only</small>
    </main>
  );
}
