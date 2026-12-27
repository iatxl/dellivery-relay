import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  MessageSquareText,
  ShieldCheck,
  PackageCheck,
  Headphones,
  IndianRupee,
  Clock3,
  Undo2,
  TrendingUp,
} from "lucide-react";
import {
  Mark,
  Select,
  api,
  stats,
  fmt,
  langs,
  reasons,
  outcomes,
  ErrorNote,
  Busy,
} from "./shared";
import { Switch, Figure, Rail } from "./motion";
import { copy } from "../lib/copy";

const channels = ["reattempt", "address_update", "prepaid", "rto"];
const actions = {
  reattempt: "Reschedule delivery",
  address_update: "Correct address",
  prepaid: "Request a payment link",
  rto: "Return to origin",
};
const standard = {
  languages: Object.keys(langs),
  tone: "friendly",
  actions: channels,
};
function Ring({ data, stats }) {
  const [focus, set] = useState(null);
  const [chosen, select] = useState(null);
  const active = focus ?? chosen;
  let offset = 0;
  return (
    <div className="mix">
      <div className="orbit">
        <svg viewBox="0 0 220 220" aria-hidden="true">
          <circle cx="110" cy="110" r="93" className="ringBase" />
          {data.map((d, i) => {
            const pct = (d.n / Math.max(1, stats.resolved)) * 100;
            const pos = offset;
            offset += pct;
            return (
              <circle
                key={d.id}
                className={
                  "slice tone" + i + (active === i ? " highlighted" : "")
                }
                cx="110"
                cy="110"
                r="93"
                pathLength="100"
                strokeDasharray={
                  Math.max(0, pct - (pct === 100 ? 0 : 0.62)) + " 100"
                }
                strokeDashoffset={-pos}
                style={{ opacity: active === null || i === active ? 1 : 0.2 }}
                onPointerEnter={() => set(i)}
                onPointerLeave={() => set(null)}
              />
            );
          })}
        </svg>
        <div key={active ?? "all"} className="orbitValue">
          <strong>
            <Figure value={active == null ? stats.rate : fmt(data[active].n)} />
          </strong>
          <small>{active == null ? "Rescue rate" : data[active].label}</small>
        </div>
      </div>
      <div className="legend">
        {data.map((d, i) => (
          <button
            key={d.id}
            className={"tone" + i}
            onMouseEnter={() => set(i)}
            onMouseLeave={() => set(null)}
            onFocus={() => set(i)}
            onBlur={() => set(null)}
            aria-pressed={chosen === i}
            onClick={() => {
              select(i === chosen ? null : i);
              set(null);
            }}
          >
            <i />
            {d.label}
            <b>{fmt(d.n)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
export function Analytics({ list, go, brands, loading }) {
  const [scope, filter] = useState(""),
    [include, replays] = useState(true);
  const [cost, edit] = useState(
    () => sessionStorage.getItem("relay-price") || "0.05",
  );
  const rows = list.filter(
    (c) => (!scope || c.brand === scope) && (include || !c.demo),
  );
  const s = stats(rows);
  const data = channels.map((id) => ({
    id,
    label: outcomes[id],
    n: rows.filter((c) => c.outcome === id).length,
  }));
  const amount = Math.max(0, Number(cost) || 0),
    total = s.sent * amount,
    per = s.saved ? total / s.saved : null;
  const cash = (n) =>
    "₹" +
    n.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  function change(v) {
    edit(v);
    if (v !== "" && +v >= 0) sessionStorage.setItem("relay-price", v);
  }
  const compare =
    per == null
      ? "Awaiting a rescue"
      : per <= 10
        ? "Within the ₹10 target"
        : "Above the ₹10 target";
  return (
    <div className="subpage report">
      <div className="pageHeading">
        <h1>Analytics</h1>
        <div className="scope">
          <Switch text="Include replays" active={include} onChange={replays} />
          <Select
            label="Analytics brand"
            value={scope}
            onChange={filter}
            items={{ "": "All brands", ...brands }}
          />
        </div>
      </div>
      {loading ? (
        <div className="empty">
          <Busy />
          Calculating outcomes…
        </div>
      ) : (
        <>
          <div className="reportStats">
            {[
              [MessageSquareText, "Contacted", fmt(s.contacted)],
              [
                TrendingUp,
                "Customers who replied",
                fmt(rows.filter((c) => c.replied).length),
              ],
              [PackageCheck, "Confirmed resolutions", fmt(s.resolved)],
              [Clock3, "Median resolution", s.median],
            ].map(([Icon, k, v]) => (
              <div key={k}>
                <span className="flex">
                  <Icon />
                  {k}
                </span>
                <strong>
                  <Figure value={v} />
                </strong>
              </div>
            ))}
          </div>
          <div className="split reportSplit">
            <section className="panel reportCard">
              <h2>Resolution mix</h2>
              <p>
                {fmt(s.saved)} rescues across {fmt(s.resolved)} confirmed
                outcomes
              </p>
              <Ring data={data} stats={s} />
              <p>
                Rescues count accepted changes to a slot, address or payment
                method. The carrier still needs to confirm delivery.
              </p>
              <div className="otherTotals">
                <span>
                  Opted out{" "}
                  <b>{rows.filter((r) => r.status === "opted_out").length}</b>
                </span>
                <span>
                  Closed without a write{" "}
                  <b>{rows.filter((r) => r.status === "closed").length}</b>
                </span>
              </div>
              <button
                disabled={!s.saved}
                className="btn bottomLink"
                onClick={() =>
                  go({
                    view: "inbox",
                    filter: "rescued",
                    brand: scope,
                    source: include ? "" : "live",
                    awb: "",
                    tab: "",
                    page: "",
                    term: "",
                    reason: "",
                    lang: "",
                  })
                }
              >
                See rescued shipments
                <ArrowRight />
              </button>
            </section>
            <section className="panel reportCard costCard">
              <h2>Cost per rescue</h2>
              <p>Estimate the cost of {fmt(s.sent)} outbound messages.</p>
              <div className="price">
                <strong>
                  <Figure value={per == null ? "—" : cash(per)} />
                </strong>
                <span className={per > 10 ? "above" : ""}>{compare}</span>
              </div>
              <label className="priceField">
                Cost per outbound message (₹)
                <input
                  type="number"
                  value={cost}
                  min="0"
                  max="100"
                  step=".01"
                  onChange={(e) => change(e.target.value)}
                  onBlur={() => change(Math.min(100, amount).toFixed(2))}
                />
              </label>
              <input
                aria-label="Adjust cost per message"
                className="range"
                type="range"
                min="0"
                max="1"
                step=".01"
                value={Math.min(1, amount)}
                style={{ "--pct": Math.min(1, amount) * 100 + "%" }}
                onChange={(e) => change(Number(e.target.value).toFixed(2))}
              />
              <div className="flex spread ticks">
                <small>₹0</small>
                <small>₹0.50</small>
                <small>₹1</small>
              </div>
              <dl>
                <div>
                  <dt>Estimated messaging cost</dt>
                  <dd>{cash(total)}</dd>
                </div>
                <div>
                  <dt>Confirmed rescues</dt>
                  <dd>{fmt(s.saved)}</dd>
                </div>
              </dl>
              <p>
                The rate is an assumption. Web chat has no carrier fee. Hosting
                and staff time are excluded.
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export function Settings({ brands, loading }) {
  const [all, setAll] = useState(null),
    [chosen, choose] = useState(""),
    [draft, edit] = useState(standard),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [saved, ok] = useState(false);
  const [lang, language] = useState("en"),
    [reason, scenario] = useState("CUSTOMER_NOT_REACHABLE");
  const brand = chosen || Object.keys(brands)[0];
  const current = all?.[brand] || standard;
  const dirty = JSON.stringify(draft) !== JSON.stringify(current);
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
    edit(current);
  }, [all, brand]);
  function modify(k, v) {
    edit({ ...draft, [k]: v });
    ok(false);
  }
  async function save() {
    wait(true);
    error("");
    try {
      setAll(await api("brands", { brand, ...draft }));
      ok(true);
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  const demo = { lang, n: { brand } };
  const handoff = !draft.languages.includes(lang);
  return (
    <div className="subpage settingsPage">
      <div className="pageHeading">
        <h1>Settings</h1>
        {brand && (
          <Select
            label="Brand"
            value={brand}
            items={brands}
            disabled={busy}
            onChange={(v) => {
              choose(v);
              ok(false);
              error("");
            }}
          />
        )}
      </div>
      <ErrorNote text={err} retry={all ? save : load} />
      {loading || !all ? (
        <div className="empty">{!err && <Busy />}</div>
      ) : !brand ? (
        <div className="empty">Sync shipments to load brands.</div>
      ) : (
        <div className="split preferenceSplit" key={brand}>
          <section className="panel reportCard prefs">
            <h2>Brand preferences</h2>
            <p>Rules for {brand} in the shared pilot.</p>
            <div className="toneLine">
              <strong>Opening tone</strong>
              <Rail className="tabs segments" label="Opening tone">
                {["friendly", "brief"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === draft.tone}
                    disabled={busy}
                    className={t === draft.tone ? "sel" : ""}
                    onClick={() => modify("tone", t)}
                  >
                    {t === "friendly" ? "Friendly" : "Brief"}
                  </button>
                ))}
              </Rail>
            </div>
            {["actions", "languages"].map((k) => (
              <div key={k} className="prefBlock">
                <h3>{k === "actions" ? "Allowed actions" : "Languages"}</h3>
                <div className="switchGrid">
                  {standard[k].map((x) => (
                    <Switch
                      key={x}
                      text={langs[x] || actions[x]}
                      active={draft[k].includes(x)}
                      disabled={busy}
                      onChange={(enabled) =>
                        modify(
                          k,
                          enabled
                            ? [...draft[k], x]
                            : draft[k].filter((y) => y !== x),
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
            <div className="prefActions">
              <button
                className="btn"
                disabled={!dirty || busy}
                onClick={() => {
                  edit(current);
                  ok(false);
                }}
              >
                Discard
              </button>
              <button
                className="btn accent"
                disabled={busy || !dirty}
                onClick={save}
              >
                {busy ? <Busy /> : <Check />}
                {saved ? "Saved" : "Save preferences"}
              </button>
            </div>
          </section>
          <section className="panel preview">
            <div className="previewTop">
              <h2>Message preview</h2>
              <div className="scope">
                <Select
                  label="Preview issue"
                  value={reason}
                  onChange={scenario}
                  items={reasons}
                />
                <Select
                  label="Preview language"
                  value={lang}
                  items={langs}
                  onChange={language}
                />
              </div>
            </div>
            <div className="sample">
              <div className="sampleName">
                <Mark />
                Dellivery <ShieldCheck size={15} />
              </div>
              <div
                className="exampleMsg"
                key={lang + reason + draft.tone + handoff}
              >
                {handoff ? (
                  <>
                    <Headphones size={16} /> Routed to the delivery desk
                  </>
                ) : (
                  <>
                    {draft.tone === "brief"
                      ? brand + " — "
                      : copy(demo, "intro") + " "}
                    {copy(demo, reason)}
                  </>
                )}
              </div>
            </div>
            <div className="guard">
              <ShieldCheck />
              <div>
                <strong>Always enforced</strong>
                <p>
                  STOP blocks further contact. Disabled languages and actions go
                  to an operator. Payment and return requests require customer
                  confirmation.
                </p>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
