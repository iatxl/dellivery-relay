import React, { useEffect, useState, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutGrid,
  MessagesSquare,
  ChartNoAxesColumn,
  Settings2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Plus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Send,
  PackageCheck,
  Timer,
  CheckCheck,
  Check,
  Radio,
  ArrowRight,
  X,
  Headphones,
  Truck,
  CircleHelp,
  ChevronDown,
  BarChart3,
  ShieldCheck,
  Activity,
  Box,
} from "lucide-react";
import {
  Mark,
  Avatar,
  Status,
  Busy,
  ErrorNote,
  Select,
  Dialog,
  api,
  useURL,
  stats,
  reasons,
  outcomes,
  langs,
  fmt,
  age,
  time,
} from "./shared";
import Chat, { Customer } from "./chat";
import "./style.css";
import "./interaction.css";
import { Rail, Figure, Switch } from "./motion";
import { Analytics, Settings } from "./pages";

function Scene() {
  const el = useRef();
  useEffect(() => {
    let destroy,
      live = true;
    import("./route")
      .then(({ mountRoute }) => {
        if (live) destroy = mountRoute(el.current);
      })
      .catch(() => {});
    return () => {
      live = false;
      destroy?.();
    };
  }, []);
  return <div className="scene" ref={el} aria-hidden="true" />;
}
const pages = [
  ["", "Overview", LayoutGrid],
  ["inbox", "Conversations", MessagesSquare],
  ["analytics", "Analytics", ChartNoAxesColumn],
  ["settings", "Settings", Settings2],
];
function Nav({ q, go, add, online }) {
  return (
    <header>
      <div className="wrap bar">
        <a className="logo" href="/" aria-label="Relay overview">
          <Mark />
          Relay
        </a>
        <Rail as="nav" label="Main navigation">
          {pages.map(([p, t, Icon]) => (
            <button
              key={p}
              aria-current={(q.view || "") === p ? "page" : undefined}
              className={(q.view || "") === p ? "sel" : ""}
              onClick={() =>
                go({
                  view: p,
                  source: "",
                  awb: "",
                  tab: "",
                  filter: "",
                  page: "",
                  term: "",
                  reason: "",
                  lang: "",
                  brand: "",
                })
              }
            >
              <Icon />
              {t}
            </button>
          ))}
        </Rail>
        <div className="right flex">
          <span className={"online " + (!online ? "offline" : "")}>
            <i />
            {online ? "TMS connected" : "Connecting"}
          </span>
          <button className="btn accent" onClick={add}>
            <Plus />
            New simulation
          </button>
          <button
            className="profile"
            title="Operations settings"
            aria-label="Operations settings"
            onClick={() => go({ view: "settings", awb: "", tab: "" })}
          >
            OP
          </button>
        </div>
      </div>
    </header>
  );
}
function Hero({ list, loading }) {
  const s = stats(list);
  return (
    <section className="hero">
      <Scene />
      <div className="heroBody">
        <div className="flex">
          <h1>NDR Rescue</h1>
          <span
            className="pilot"
            title="Shared sandbox with scripted chat replays"
          >
            Dellivery pilot
          </span>
        </div>
        <div className="metrics">
          {[
            [Send, "Contacted", fmt(s.contacted)],
            [CheckCheck, "Resolved", fmt(s.resolved)],
            [PackageCheck, "Rescue rate", s.rate],
            [Timer, "Median time", s.median],
          ].map(([Icon, key, val]) => (
            <div key={key}>
              <span>
                <Icon />
                {key}
              </span>
              <strong>
                <Figure value={loading ? "—" : val} />
              </strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
const empty = {
  source: "",
  term: "",
  reason: "",
  brand: "",
  lang: "",
  filter: "",
  page: "",
};
function Queue({
  q,
  go,
  list,
  chat,
  select,
  busy,
  sync,
  loading,
  brands,
  onVisible,
}) {
  const [filters, toggle] = useState(
    !!(q.lang || q.brand || q.reason || q.source),
  );
  const [perPage, size] = useState(6);
  const box = useRef(null);
  useEffect(() => {
    const measure = () => {
      const area = box.current;
      if (!area) return;
      const available = area.clientHeight - 39;
      const count = Math.max(
        3,
        Math.round(available / (innerWidth > 1500 ? 71 : 64)),
      );
      size(count);
      area.style.setProperty(
        "--row-size",
        Math.floor(available / count) + "px",
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box.current);
    measure();
    return () => observer.disconnect();
  }, []);
  const human = list.filter((c) => c.status === "human").length;
  const filtered = useMemo(
    () =>
      list.filter((c) => {
        const stage =
          {
            human: "human",
            rescued: "rescued",
            returned: "closed",
            closed: "closed",
            opted_out: "closed",
          }[c.status] || "open";
        return (
          (!q.source || !c.demo) &&
          (!q.filter || stage === q.filter) &&
          (!q.lang || q.lang === c.lang) &&
          (!q.brand || q.brand === c.brand) &&
          (!q.reason || q.reason === c.reason) &&
          (!q.term ||
            [c.awb, c.name, c.brand, c.city]
              .join(" ")
              .toLowerCase()
              .includes(q.term.trim().toLowerCase()))
        );
      }),
    [q, list],
  );
  const max = Math.max(1, Math.ceil(filtered.length / perPage)),
    page = Math.min(max, Math.max(1, parseInt(q.page) || 1));
  const start = (page - 1) * perPage;
  const rows = filtered.slice(start, start + perPage);
  const active = q.reason || q.brand || q.lang || q.source;
  const first = rows[0]?.awb;
  useEffect(() => {
    if (!loading) onVisible(first || null);
  }, [first, loading, onVisible]);
  function filter(data, replace = false) {
    go({ ...data, page: "", awb: "", tab: "" }, replace);
  }
  return (
    <section className="panel queue">
      <div className="qhead flex">
        <h2>Shipment queue</h2>
        <span className="count">{loading ? "…" : fmt(filtered.length)}</span>
        <div className="tools flex">
          <label className="search">
            <Search />
            <input
              aria-label="Search shipments"
              type="search"
              placeholder="Name or AWB"
              value={q.term || ""}
              onChange={(e) => filter({ term: e.target.value }, true)}
            />
          </label>
          <button
            className={"icon bordered " + (filters || active ? "on" : "")}
            onClick={() => toggle(!filters)}
            title="Filters"
            aria-label="Filters"
            aria-expanded={filters}
          >
            <SlidersHorizontal />
          </button>
          <button
            className="icon bordered"
            title="Poll latest TMS events"
            aria-label="Sync TMS"
            onClick={sync}
            disabled={busy}
          >
            {busy ? <Busy /> : <RefreshCw />}
          </button>
        </div>
      </div>
      {filters && (
        <div className="filters flex">
          <Select
            label="Reason"
            value={q.reason || ""}
            items={{ "": "All issues", ...reasons }}
            onChange={(v) => filter({ reason: v })}
          />
          <Select
            label="Brand"
            value={q.brand || ""}
            items={{ "": "All brands", ...brands }}
            onChange={(v) => filter({ brand: v })}
          />
          <Select
            label="Language"
            value={q.lang || ""}
            items={{ "": "Languages", ...langs }}
            onChange={(v) => filter({ lang: v })}
          />
          {q.source && (
            <button className="link" onClick={() => filter({ source: "" })}>
              Exclude replays ×
            </button>
          )}
          <button className="link" onClick={() => filter(empty)}>
            Clear
          </button>
        </div>
      )}
      <Rail className="tabs qtabs" label="Filter by status">
        {[
          ["", "All"],
          ["open", "In progress"],
          ["human", "Needs ops"],
          ["rescued", "Rescued"],
          ["closed", "Closed"],
        ].map(([v, t]) => (
          <button
            key={t}
            aria-pressed={(q.filter || "") === v}
            className={(q.filter || "") === v ? "sel" : ""}
            onClick={() => filter({ filter: v })}
          >
            {t}
            {v === "human" && <span>{human}</span>}
          </button>
        ))}
      </Rail>
      <div className="rows scroll" ref={box}>
        <div className="row headings">
          <span>Customer / AWB</span>
          <span>Brand</span>
          <span>Issue</span>
          <span>Status</span>
          <span>Updated</span>
        </div>
        {loading ? (
          Array.from({ length: 7 }, (_, i) => (
            <div className="placeholder" key={i} />
          ))
        ) : !rows.length ? (
          <div className="empty">
            <Box />
            No matching shipments
            <button className="btn" onClick={() => filter(empty)}>
              Clear filters
            </button>
          </div>
        ) : (
          rows.map((c, i) => (
            <button
              className={
                "row shipment " + (chat?.awb === c.awb ? "selected" : "")
              }
              key={c.awb}
              style={{ "--index": i }}
              aria-pressed={chat?.awb === c.awb}
              onClick={() => select(c.awb)}
            >
              <span className="person flex">
                <Avatar name={c.name} />
                <span>
                  <b>{c.name}</b>
                  <small>{c.awb}</small>
                </span>
              </span>
              <span className="brand" title={c.brand}>
                {c.brand}
              </span>
              <span className="issue">{reasons[c.reason]}</span>
              <Status s={c.status} />
              <span className="age" title={time(c.updated) + " IST"}>
                {age(c.updated)}
              </span>
            </button>
          ))
        )}
      </div>
      <div className="pagination flex spread">
        <span>
          {rows.length ? start + 1 : 0} to {start + rows.length} of{" "}
          {fmt(filtered.length)}
        </span>
        <div className="flex">
          <button
            className="icon"
            disabled={page <= 1}
            aria-label="Previous page"
            onClick={() => go({ awb: "", tab: "", page: page - 1 })}
          >
            <ChevronLeft />
          </button>
          {page} / {max}
          <button
            className="icon"
            aria-label="Next page"
            disabled={page >= max}
            onClick={() => go({ awb: "", tab: "", page: page + 1 })}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
function Simulate({ done, close }) {
  const [voice, setVoice] = useState(false);
  const [reason, set] = useState(Object.keys(reasons)[0]),
    [lang, choose] = useState("en"),
    [busy, wait] = useState(false),
    [err, error] = useState("");
  async function start() {
    wait(true);
    error("");
    try {
      done(await api("simulate", { reason, lang, voice }));
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog title="New simulation" close={close} locked={busy}>
      <p>
        Create a shipment in the Dellivery sandbox and chat as the customer. Use
        sample details only.
      </p>
      <strong>Delivery issue</strong>
      <div className="options simOptions">
        {Object.entries(reasons).map(([k, v]) => (
          <button
            className={k === reason ? "on" : ""}
            key={k}
            disabled={busy}
            aria-pressed={k === reason}
            onClick={() => set(k)}
          >
            <span>{v}</span>
            <i>{k === reason && <Check size={13} />}</i>
          </button>
        ))}
      </div>
      <strong>Customer language</strong>
      <Select
        label="Customer language"
        disabled={busy}
        value={lang}
        items={langs}
        onChange={choose}
      />
      <div className="voiceOption">
        <Switch
          text="In-app voice reminder"
          active={voice}
          onChange={setVoice}
          disabled={busy}
        />
        <small>
          Try a call after 20 seconds without a reply. No phone number needed.
        </small>
      </div>
      <ErrorNote text={err} />
      <button className="btn accent" disabled={busy} onClick={start}>
        {busy ? <Busy /> : <MessagesSquare />}
        {busy ? "Creating shipment…" : "Start conversation"}
      </button>
    </Dialog>
  );
}
function Desk() {
  const [q, go] = useURL(),
    [list, setList] = useState([]),
    [chat, setChat] = useState(null),
    [loading, wait] = useState(true),
    [err, error] = useState(""),
    [busy, setBusy] = useState(false),
    [sim, show] = useState(false),
    [note, say] = useState("");
  const ref = useRef(0);
  useEffect(() => {
    const poll = () => {
      if (!document.hidden)
        api("poll", {}).catch(() => say("Background TMS sync delayed"));
    };
    poll();
    const timer = setInterval(poll, 300000);
    return () => clearInterval(timer);
  }, []);
  const brands = Object.fromEntries(
    [...new Set(list.map((x) => x.brand))].sort().map((x) => [x, x]),
  );
  const [visible, onVisible] = useState(undefined);
  const queueView = !q.view || q.view === "inbox";
  const target = queueView ? q.awb || visible : undefined;
  async function refresh() {
    const version = ++ref.current;
    try {
      const data = await api(
        target ? "desk/" + encodeURIComponent(target) : "desk",
      );
      if (version !== ref.current) return;
      setList(data.list);
      if (target && data.focus?.awb !== target) {
        go({ awb: "", tab: "" }, true);
        say("Shipment no longer available");
        return;
      }
      const c = target === null ? null : data.focus;
      setChat((old) =>
        old?.awb === c?.awb && old?.updated > c?.updated ? old : c,
      );
      error("");
    } catch (e) {
      if (version === ref.current) error(e.message);
    } finally {
      if (version === ref.current) wait(false);
    }
  }
  useEffect(() => {
    if (target === null) setChat(null);
    else if (!list.length || (target && target !== chat?.awb)) refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    const focus = () => refresh();
    window.addEventListener("focus", focus);
    return () => {
      ref.current++;
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [target]);
  useEffect(() => {
    if (!chat?.voice || chat.status !== "waiting" || chat.reminder) return;
    const id = setTimeout(
      () => refresh(),
      Math.max(100, chat.started + 20500 - Date.now()),
    );
    return () => clearTimeout(id);
  }, [target, chat?.awb, chat?.status, chat?.reminder]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => say(""), 3500);
    return () => clearTimeout(t);
  }, [note]);
  async function sync() {
    setBusy(true);
    try {
      const r = await api("sync", {});
      await refresh();
      say("Synced " + r.count + " recent events");
    } catch (e) {
      error(e.message);
    } finally {
      setBusy(false);
    }
  }
  function changed(c, newChat = false) {
    ref.current++;
    setChat(c);
    wait(false);
    error("");
    setList((rows) => [
      {
        ...c,
        sent: c.messages.filter((m) => m.role !== "customer").length,
        replied: c.messages.some((m) => m.role === "customer"),
      },
      ...rows.filter((r) => r.awb !== c.awb),
    ]);
    if (newChat) go({ ...empty, view: "", awb: c.awb, tab: "" });
    else if (!q.awb) go({ awb: c.awb }, true);
  }
  return (
    <>
      <Nav q={q} go={go} add={() => show(true)} online={!loading && !err} />
      <main
        key={q.view || "overview"}
        className={
          "wrap main " +
          (q.view || "overview") +
          (q.awb && queueView ? " detail" : "")
        }
      >
        <ErrorNote text={err} retry={refresh} />
        {q.view === "settings" ? (
          <Settings brands={brands} loading={loading} />
        ) : q.view === "analytics" ? (
          <Analytics list={list} go={go} brands={brands} loading={loading} />
        ) : (
          <>
            {!q.view && <Hero list={list} go={go} loading={loading} />}
            {q.view === "inbox" && (
              <div className="inboxTitle">
                <h1>Conversations</h1>
                <span>
                  <Headphones size={16} />
                  {fmt(list.filter((c) => c.status === "human").length)} need an
                  operator
                </span>
              </div>
            )}
            <div className="workspace">
              <Queue
                q={q}
                go={go}
                list={list}
                chat={chat}
                onVisible={onVisible}
                select={(awb) => go({ awb, tab: "" })}
                busy={busy}
                sync={sync}
                loading={loading}
                brands={brands}
              />
              <Chat
                key={target || chat?.awb}
                c={chat}
                failure={err}
                retry={refresh}
                loading={loading || (!!target && target !== chat?.awb)}
                onChange={changed}
                tab={q.tab || "chat"}
                setTab={(tab) => go({ tab: tab === "chat" ? "" : tab }, true)}
                back={() => go({ awb: "", tab: "" })}
              />
            </div>
          </>
        )}
        <footer>
          <span>Relay for Dellivery</span>
          <span>Shared sandbox · Sample data only</span>
        </footer>
      </main>
      {sim && (
        <Simulate
          close={() => show(false)}
          done={(c) => {
            show(false);
            changed(c, true);
          }}
        />
      )}
      {note && (
        <div className="toast">
          <Check size={16} />
          {note}
        </div>
      )}
    </>
  );
}
const customer = new URLSearchParams(location.search).get("customer");
createRoot(document.getElementById("root")).render(
  customer ? <Customer awb={customer} /> : <Desk />,
);
import "./channel.css";
