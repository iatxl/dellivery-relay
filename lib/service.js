import { randomUUID, createHmac } from "node:crypto";
import { load, update, distributedLimit } from "./store.js";
import { TMS, ServiceError } from "./tms.js";
import { nextWake, wakeAt } from "./reminders.js";
import {
  start,
  turn,
  defaults,
  tick,
  dueAt,
  log,
  send,
  promisePattern,
  languages,
  actions,
  stopped,
} from "./agent.js";
const need = (ok, code = 400, msg = "Invalid request") => {
  if (!ok) throw new ServiceError(code, msg);
};
const own = () => new TMS(process.env.TMS_API_KEY, distributedLimit);
const publicId = (s) =>
  createHmac("sha256", process.env.STATE_SECRET).update(s).digest("hex");
const validAwb = (awb) =>
  typeof awb === "string" &&
  !Object.hasOwn(Object.prototype, awb) &&
  /^[\w-]{3,64}$/.test(awb);
const validText = (text) =>
  typeof text === "string" && text.trim() && text.length <= 1200;
const mask = (text) =>
  text
    .replace(/(?:\+?91[\s-]?)?(?:\d[\s-]?){10,12}\b/g, "[private]")
    .replace(/\S+@\S+\.\S+/g, "[private]");
const clean = (c) => {
  const address =
    c.n.reason_code === "ADDRESS_ISSUE" ||
    c.outcome === "address_update" ||
    c.draft?.address;
  return {
    awb: c.n.awb,
    brand: c.n.brand,
    name: c.n.customer.name,
    city: c.n.address.city,
    amount: c.n.cod_amount,
    attempt: c.n.attempt_no,
    reason: c.n.reason_code,
    lang: c.lang,
    status: c.status,
    started: c.started,
    updated: c.updated,
    closed: c.closed,
    outcome: c.outcome,
    demo: c.demo,
    reminder: c.reminder,
    voice: c.voice,
    call: c.call,
    events: c.events,
    messages: c.messages.map((m) => ({
      ...m,
      text:
        address && !c.demo && /\d{5,}/.test(m.text)
          ? mask(m.text).replace(/\d{3,}(\d{2})/g, "••••$1")
          : mask(m.text),
    })),
  };
};
function checkRouteKey(awb) {
  need(validAwb(awb));
}
export async function evaluate(path, b) {
  need(process.env.EVAL_ENABLED === "true", 404);
  if (path === "eval/conversations") {
    const { tms_api_key: key, awb } = b;
    checkRouteKey(awb);
    need(
      typeof key === "string" &&
        key.length > 2 &&
        key.length < 500 &&
        !/\s/.test(key),
    );
    const tms = new TMS(key, distributedLimit);
    const n = await tms.lookup(awb);
    const id = publicId(key + "|" + n.ndr_id + "|" + awb);
    const doc = await update("eval/" + id, (d) =>
      d ? undefined : { key, c: start(n) },
    );
    const c = doc.c;
    await wakeAt("eval/" + id, nextWake([c]));
    return {
      conversation_id: id,
      messages:
        c.status === "opted_out" || c.closed
          ? []
          : c.messages.slice(0, 1).map(({ text }) => ({ text })),
    };
  }
  const id = path.match(/^eval\/conversations\/([a-f0-9]{64})\/messages$/)?.[1];
  need(id, 404);
  need(validText(b.text));
  let messages = [];
  // Re-run against the current revision after contention. The logical write
  // identity is stable even if a response or subsequent state write is lost.
  const current = await update("eval/" + id, async (doc) => {
    need(doc, 404, "Conversation not found");
    if (doc.c.status === "opted_out" || (doc.c.closed && !stopped(b.text))) {
      messages = [];
      return;
    }
    messages = await turn(doc.c, b.text, new TMS(doc.key, distributedLimit));
    return doc;
  });
  await wakeAt("eval/" + id, nextWake([current.c]));
  return { messages };
}
let cache;
async function getFeed() {
  if (cache && cache.until > Date.now()) return cache.rows;
  const { data } = await load("feed");
  cache = { rows: data || [], until: Date.now() + 45000 };
  return cache.rows;
}
export async function ingest(full = false) {
  const tms = own();
  const incoming = [];
  if (full) {
    for await (const page of tms.pages()) incoming.push(...page);
  } else {
    // Sandbox appends fresh IDs to the tail. Check both edges of the open set.
    const first = await tms.call("ndr?status=open&per_page=50&page=1");
    incoming.push(...first.data);
    const last = Math.ceil(first.total / 50);
    for (let page = Math.max(2, last - 1); page <= last; page++) {
      const r = await tms.call("ndr?status=open&per_page=50&page=" + page);
      incoming.push(...r.data);
    }
  }
  if (incoming.length)
    await update("feed", (old) => {
      const ids = new Set((old || []).map((n) => n.ndr_id));
      const fresh = incoming.filter((n) => !ids.has(n.ndr_id));
      if (!fresh.length) return;
      return [...fresh, ...(old || [])];
    });
  cache = null;
  return incoming.length;
}
async function config() {
  return (await load("brands")).data || {};
}
export async function sweep() {
  const [rows, brands] = await Promise.all([getFeed(), config()]);
  const now = Date.now();
  const desk = await update("desk", (data) => {
    data ||= {};
    let changed = false;
    for (const n of rows) {
      if (!Object.hasOwn(data, n.awb)) {
        data[n.awb] = start(n, brands[n.brand], now);
        changed = true;
      }
    }
    for (const c of Object.values(data)) if (tick(c, now)) changed = true;
    if (changed) return data;
  });
  await wakeAt("desk", nextWake(Object.values(desk)));
  return desk;
}
function row(c) {
  const { n } = c;
  return {
    awb: n.awb,
    name: n.customer.name,
    brand: n.brand,
    city: n.address.city,
    reason: n.reason_code,
    lang: c.lang,
    status: c.status,
    updated: c.updated,
    started: c.started,
    closed: c.closed,
    outcome: c.outcome,
    demo: c.demo,
    sent: c.messages.filter((m) => m.role !== "customer").length,
    replied: c.messages.some((m) => m.role === "customer"),
  };
}
async function deskList(awb) {
  let desk = (await load("desk")).data;
  if (
    !desk ||
    Object.keys(desk).length < 1 ||
    Object.values(desk).some((c) => Date.now() >= dueAt(c))
  )
    desk = await sweep();
  const priority = (c) =>
    c.status === "confirming"
      ? 4
      : c.status === "active" || (c.replied && c.status === "human")
        ? 3
        : c.replied
          ? 2
          : c.demo
            ? 1
            : 0;
  const list = Object.values(desk)
    .map(row)
    .sort((a, b) => priority(b) - priority(a) || b.updated - a.updated);
  const focus =
    (awb && list.find((c) => c.awb === awb)) ||
    list.find((c) => c.status === "confirming") ||
    list.find((c) => !c.closed && c.replied) ||
    list[0];
  return { list, focus: focus ? clean(desk[focus.awb]) : null };
}
export async function api(path, method, b, auth) {
  if (path.startsWith("eval/")) {
    need(method === "POST", 405);
    return evaluate(path, b);
  }
  if (path === "worker" || path === "sweep") {
    need(
      process.env.CRON_SECRET && auth === "Bearer " + process.env.CRON_SECRET,
      403,
    );
    if (path === "worker")
      return method === "POST"
        ? { enqueued: await wakeAt("probe", Date.now() + 2000) }
        : (await load("worker-status")).data || {};
    await ingest();
    const desk = await sweep();
    return { count: Object.keys(desk).length };
  }
  if (method === "GET") {
    if (path === "desk") return deskList();
    if (path.startsWith("desk/")) {
      const awb = path.slice(5);
      checkRouteKey(awb);
      return deskList(awb);
    }
    if (path === "brands") return config();
    if (path.startsWith("chat/")) {
      const awb = path.slice(5);
      checkRouteKey(awb);
      let c = (await load("desk")).data?.[awb];
      need(c, 404);
      if (Date.now() >= dueAt(c)) c = (await sweep())[awb];
      return clean(c);
    }
    if (path.startsWith("tracking/")) {
      const awb = path.slice(9);
      checkRouteKey(awb);
      const sh = await own().shipment(awb);
      return {
        status: sh.status,
        payment_mode: sh.payment_mode,
        next_attempt: sh.next_attempt,
        opted_out: sh.opted_out,
        timeline: sh.timeline.map(({ at, event }) => ({ at, event })),
      };
    }
    throw new ServiceError(404, "Unknown route");
  }
  need(method === "POST", 405);
  if (path === "poll") {
    let due = false;
    await update("last-poll", (last) => {
      due = !last || Date.now() - last >= 270000;
      if (due) return Date.now();
    });
    if (!due) return { count: 0 };
    const count = await ingest();
    await sweep();
    return { count };
  }
  if (path === "sync") {
    const count = await ingest();
    await sweep();
    return { count };
  }
  if (path === "brands") {
    const { brand, tone } = b;
    need((await getFeed()).some((x) => x.brand === brand));
    need(
      ["friendly", "brief"].includes(tone) &&
        Array.isArray(b.languages) &&
        Array.isArray(b.actions),
    );
    const profile = {
      tone,
      actions: actions.filter((k) => b.actions.includes(k)),
      languages: languages.filter((k) => b.languages.includes(k)),
    };
    return update("brands", (d) => ({ ...d, [brand]: profile }));
  }
  const brands = await config();
  if (path === "simulate") {
    need(
      [
        "CUSTOMER_NOT_REACHABLE",
        "ADDRESS_ISSUE",
        "COD_NOT_READY",
        "FUTURE_DELIVERY_REQUESTED",
        "CUSTOMER_REFUSED",
      ].includes(b.reason) && languages.includes(b.lang),
    );
    const n = await own().call(
      "sandbox/ndr",
      {
        reason_code: b.reason,
        language: b.lang === "hinglish" ? "en" : b.lang,
        customer_name: [
          "Ananya Rao",
          "Arjun Shah",
          "Kavya Nair",
          "Aarav Mehta",
          "Riya Singh",
        ][Math.floor(Math.random() * 5)],
      },
      randomUUID(),
    );
    n.customer.preferred_language = b.lang;
    const c = start(n, brands[n.brand]);
    c.simulation = true;
    c.voice = b.voice === true;
    await update("desk", (d) => ({ ...d, [n.awb]: c }));
    await wakeAt("desk", nextWake([c]));
    return clean(c);
  }
  need(
    ["message", "takeover", "release", "operator", "call"].includes(path),
    404,
  );
  checkRouteKey(b.awb);
  const desk = await update("desk", async (d) => {
    const c = d?.[b.awb];
    need(c, 404, "Shipment not found");
    need(
      !c.closed || (path === "message" && validText(b.text) && stopped(b.text)),
      409,
      "This conversation is closed",
    );
    if (path === "call") {
      need(
        c.call === "ringing" &&
          c.status === "waiting" &&
          ["answered", "declined"].includes(b.choice),
        409,
        "This reminder has ended.",
      );
      c.call = b.choice;
      log(c, "Voice reminder " + b.choice);
    } else if (path === "message") {
      need(validText(b.text));
      await turn(c, b.text, own(), brands[c.n.brand] || defaults);
    } else if (path === "operator") {
      need(c.status === "human", 409, "Take over before replying");
      need(
        validText(b.text) && !promisePattern.test(b.text),
        400,
        "Send a valid message without financial offers",
      );
      send(c, "ops", b.text.trim());
    } else if (path === "takeover") {
      if (c.call === "ringing") c.call = "ended";
      c.status = "human";
      c.pending = null;
      c.updated = Date.now();
      log(c, "Human takeover · automation paused");
    } else {
      need(c.status === "human", 409);
      c.status = "active";
      c.updated = Date.now();
      log(c, "Automation resumed");
      send(
        c,
        "agent",
        {
          hi: "डिलीवरी में कैसे मदद कर सकते हैं?",
          ta: "டெலிவரிக்கு எப்படி உதவலாம்?",
          hinglish: "Delivery mein kya help chahiye?",
        }[c.lang] || "How can I help with this delivery?",
      );
    }
    return d;
  });
  await wakeAt("desk", nextWake([desk[b.awb]]));
  return clean(desk[b.awb]);
}
