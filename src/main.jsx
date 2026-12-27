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
        <nav>
          {pages.map(([p, t, Icon]) => (
            <button
              key={p}
              className={(q.view || "") === p ? "sel" : ""}
              onClick={() =>
                go({
                  view: p,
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
        </nav>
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
            onClick={() => go({ view: "settings" })}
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
              <strong>{loading ? "—" : val}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
const empty = {
  term: "",
  reason: "",
  brand: "",
  lang: "",
  filter: "",
  page: "",
};
function Queue({ q, go, list, chat, select, busy, sync, loading, brands }) {
  const [filters, toggle] = useState(false);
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
  const active = q.reason || q.brand || q.lang;
  function filter(data, replace = false) {
    go({ ...data, page: "" }, replace);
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
          <button className="link" onClick={() => filter(empty)}>
            Clear
          </button>
        </div>
      )}
      <div className="tabs qtabs">
        {[
          ["", "All"],
          ["open", "In progress"],
          ["human", "Needs ops"],
          ["rescued", "Rescued"],
          ["closed", "Closed"],
        ].map(([v, t]) => (
          <button
            key={t}
            className={(q.filter || "") === v ? "sel" : ""}
            onClick={() => filter({ filter: v })}
          >
            {t}
            {v === "human" && <span>{human}</span>}
          </button>
        ))}
      </div>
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
          rows.map((c) => (
            <button
              className={
                "row shipment " + (chat?.awb === c.awb ? "selected" : "")
              }
              key={c.awb}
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
            onClick={() => go({ page: page - 1 })}
          >
            <ChevronLeft />
          </button>
          {page} / {max}
          <button
            className="icon"
            aria-label="Next page"
            disabled={page >= max}
            onClick={() => go({ page: page + 1 })}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
function Simulate({ done, close }) {
  const [reason, set] = useState(Object.keys(reasons)[0]),
    [lang, choose] = useState("en"),
    [busy, wait] = useState(false),
    [err, error] = useState("");
  async function start() {
    wait(true);
    error("");
    try {
      done(await api("simulate", { reason, lang }));
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog title="New simulation" close={close}>
      <p>
        Create a shipment in the Dellivery sandbox and chat as the customer. Use
        sample details only.
      </p>
      <strong>Delivery issue</strong>
      <div className="options">
        {Object.entries(reasons).map(([k, v]) => (
          <button
            className={k === reason ? "on" : ""}
            key={k}
            onClick={() => set(k)}
          >
            {v}
            {k === reason && <Check size={15} />}
          </button>
        ))}
      </div>
      <strong>Customer language</strong>
      <Select
        label="Customer language"
        value={lang}
        items={langs}
        onChange={choose}
      />
      <ErrorNote text={err} />
      <button className="btn accent" disabled={busy} onClick={start}>
        {busy ? <Busy /> : <MessagesSquare />}
        {busy ? "Creating shipment…" : "Start conversation"}
      </button>
    </Dialog>
  );
}
function Analytics({ list, go }) {
  const s = stats(list);
  const [cost, edit] = useState("0.05");
  return (
    <div className="subpage">
      <h1>Analytics</h1>
      <p>
        Dellivery sandbox including pilot replays. Delivery outcomes require
        courier follow-up.
      </p>
      <div className="split">
        <div className="panel article">
          <h2>Resolution mix</h2>
          <div className="big">{s.rate}</div>
          <p>
            {s.saved} rescues in {s.resolved} confirmed resolutions
          </p>
          {Object.entries(outcomes).map(([k, v]) => {
            const n = list.filter((c) => c.outcome === k).length;
            return (
              <div key={k} className="measure">
                <div className="flex spread">
                  {v}
                  <b>{n}</b>
                </div>
                <progress max={Math.max(s.resolved, n, 1)} value={n} />
              </div>
            );
          })}
          <button
            className="btn"
            onClick={() =>
              go({ ...empty, view: "inbox", filter: "rescued", awb: "" })
            }
          >
            See rescued shipments
            <ArrowRight />
          </button>
        </div>
        <div className="panel article">
          <h2>Cost per rescue</h2>
          <div className="big">
            {s.saved
              ? "₹" + ((Math.max(+cost, 0) * s.sent) / s.saved).toFixed(2)
              : "—"}
          </div>
          <p>
            Modelled from {fmt(s.sent)} outbound messages. Enter your blended
            rate to estimate spend.
          </p>
          <label className="control">
            Cost per outbound message (₹)
            <input
              value={cost}
              type="number"
              step=".01"
              min="0"
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <dl>
            {[
              ["Contacted", fmt(s.contacted)],
              [
                "Customers who replied",
                fmt(list.filter((c) => c.replied).length),
              ],
              ["Median resolution", s.median],
              [
                "Estimated messaging cost",
                "₹" + (s.sent * Math.max(+cost, 0)).toFixed(2),
              ],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p>
            Web chat has no carrier fee. The input is an assumption. Excludes
            hosting and operator time. Rescues count accepted address, payment
            and slot changes.
          </p>
        </div>
      </div>
    </div>
  );
}
const standard = {
  languages: Object.keys(langs),
  tone: "friendly",
  actions: ["reattempt", "address_update", "prepaid", "rto"],
};
function Settings({ brands }) {
  const [all, setAll] = useState(null),
    [brand, choose] = useState(""),
    [draft, edit] = useState(standard),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [saved, ok] = useState(false);
  const key = brand || Object.keys(brands)[0];
  async function load() {
    try {
      error("");
      setAll(await api("brands"));
    } catch (e) {
      error(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    edit(all?.[key] || standard);
  }, [all, key]);
  function modify(k, v) {
    edit({ ...draft, [k]: v });
    ok(false);
  }
  async function save() {
    wait(true);
    error("");
    try {
      setAll(await api("brands", { brand: key, ...draft }));
      ok(true);
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="subpage">
      <h1>Settings</h1>
      <p>
        Brand rules apply to the shared pilot. Unsupported actions and languages
        go to the delivery desk.
      </p>
      <div className="panel article">
        <h2>Brand preferences</h2>
        <ErrorNote text={err} retry={load} />
        {!all || !key ? (
          <Busy />
        ) : (
          <>
            <div className="fields">
              <div>
                Brand
                <Select
                  label="Brand"
                  value={key}
                  items={brands}
                  onChange={(v) => {
                    choose(v);
                    ok(false);
                  }}
                />
              </div>
              <div>
                Opening tone
                <Select
                  label="Opening tone"
                  value={draft.tone}
                  onChange={(v) => modify("tone", v)}
                  items={{ friendly: "Friendly", brief: "Brief" }}
                />
              </div>
            </div>
            {["actions", "languages"].map((k) => (
              <fieldset key={k}>
                <legend>
                  {k === "actions" ? "Allowed actions" : "Languages"}
                </legend>
                {standard[k].map((x) => (
                  <label key={x}>
                    <input
                      type="checkbox"
                      checked={draft[k].includes(x)}
                      onChange={(e) =>
                        modify(
                          k,
                          e.target.checked
                            ? [...draft[k], x]
                            : draft[k].filter((y) => y !== x),
                        )
                      }
                    />
                    {langs[x] || outcomes[x]}
                  </label>
                ))}
              </fieldset>
            ))}
            <button className="btn accent" disabled={busy} onClick={save}>
              {busy ? <Busy /> : <Check />}
              {saved ? "Saved" : "Save preferences"}
            </button>
          </>
        )}
      </div>
    </div>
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
  const target = q.awb;
  async function refresh() {
    const version = ++ref.current;
    try {
      const [data, selected] = await Promise.all([
        api("desk"),
        target ? api("chat/" + encodeURIComponent(target)) : null,
      ]);
      if (version !== ref.current) return;
      setList(data.list);
      const c = selected || data.focus;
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
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    const focus = () => refresh();
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [target]);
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
    else if (!target) go({ awb: c.awb }, true);
  }
  return (
    <>
      <Nav q={q} go={go} add={() => show(true)} online={!loading && !err} />
      <main
        className={
          "wrap main " + (q.view || "overview") + (target ? " detail" : "")
        }
      >
        <ErrorNote
          text={err}
          retry={() => (target ? go({ awb: "" }) : refresh())}
        />
        {q.view === "settings" ? (
          <Settings brands={brands} />
        ) : q.view === "analytics" ? (
          <Analytics list={list} go={go} />
        ) : (
          <>
            {!q.view && <Hero list={list} go={go} loading={loading} />}
            <div className="workspace">
              <Queue
                q={q}
                go={go}
                list={list}
                chat={chat}
                select={(awb) => go({ awb, tab: "" })}
                busy={busy}
                sync={sync}
                loading={loading}
                brands={brands}
              />
              <Chat
                key={target || chat?.awb}
                c={chat}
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
