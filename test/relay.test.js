import test from "node:test";
import assert from "node:assert/strict";
import { start, turn, tick, valid, dateIST, defaults } from "../lib/agent.js";
import { TMS, reserve } from "../lib/tms.js";
import { evaluate } from "../lib/service.js";
const now = Date.parse("2026-12-14T04:30:00Z");
function setup(
  reason_code = "CUSTOMER_NOT_REACHABLE",
  preferred_language = "en",
) {
  const n = {
    awb: "DLV0001",
    ndr_id: "demo",
    attempted_at: new Date(now).toISOString(),
    reason_code,
    customer: { preferred_language, phone: "0000000000" },
    address: { city: "Mumbai" },
    brand: "Pilot",
  };
  const c = start(n, defaults, now);
  const outbound = [],
    pins = [];
  const mock = {
    serves: async (p) => {
      pins.push(p);
      return /^[1-9]\d{5}$/.test(p) && p !== "999999";
    },
    write: async (n, action, body) => outbound.push({ action, body }),
  };
  return {
    n,
    c,
    pins,
    outbound,
    send: (text, config = defaults) =>
      turn(c, text, mock, config, undefined, now + 100),
  };
}
test("an ambiguous write that succeeded is retried with one logical key", async () => {
  const { n } = setup(),
    ledger = new Set(),
    headers = [];
  const tms = new TMS(
    "demo",
    async () => {},
    async (_, options) => {
      const k = options.headers["Idempotency-Key"];
      assert.ok(k);
      headers.push(k);
      ledger.add(k);
      if (headers.length === 1)
        throw new TypeError("response lost after commit");
      return Response.json({ accepted: true });
    },
    async () => {},
  );
  await tms.write(n, "reattempt", { date: "2026-12-15", slot: "morning" });
  await tms.write(n, "reattempt", { date: "2026-12-15", slot: "morning" });
  assert.equal(headers.length, 3);
  assert.equal(ledger.size, 1);
});
test("pagination, 500 backoff and Retry-After all consume rate slots", async () => {
  let calls = 0,
    permits = 0;
  const delays = [];
  const tms = new TMS(
    "demo",
    async () => {
      permits++;
    },
    async (url) => {
      if (++calls === 1) return new Response("", { status: 500 });
      if (calls === 2)
        return new Response("", {
          status: 429,
          headers: { "Retry-After": "4" },
        });
      const p = Number(new URL(url).searchParams.get("page"));
      return Response.json({ data: [p], next_page: p === 1 ? 2 : null });
    },
    async (t) => delays.push(t),
  );
  const all = [];
  for await (const batch of tms.pages()) all.push(...batch);
  assert.deepEqual(all, [1, 2]);
  assert.equal(permits, 4);
  assert.ok(delays[0] >= 250);
  assert.equal(delays[1], 4000);
});
test("thirty permits per rolling minute including queued callers", () => {
  let q = [];
  for (let i = 0; i < 65; i++) {
    const { recent, wait } = reserve(q, 1000);
    q = recent;
    assert.equal(wait, Math.floor(i / 30) * 60500);
  }
});
test("permanent validation error fails immediately", async () => {
  let n = 0;
  const tms = new TMS(
    "k",
    async () => {},
    async () => {
      n++;
      return new Response(null, { status: 422 });
    },
  );
  await assert.rejects(() => tms.lookup("DLV"), { status: 422 });
  assert.equal(n, 1);
});
test("mandatory confirmation, correction, no duplicate close", async () => {
  const { send, c, outbound } = setup();
  await send("tomorrow morning");
  assert.equal(c.pending.body.slot, "morning");
  assert.equal(outbound.length, 0);
  await send("Actually day after tomorrow evening");
  assert.equal(c.pending.body.date, "2026-12-16");
  await send("Yes");
  assert.equal(outbound[0].body.slot, "evening");
  assert.deepEqual(await send("Yes"), []);
  assert.equal(outbound.length, 1);
});
test("IST boundary, no Sunday, outside horizon", async () => {
  assert.equal(dateIST(0, Date.parse("2026-12-14T18:30:00Z")), "2026-12-15");
  assert.equal(valid("2026-12-20", Date.parse("2026-12-18T04:00:00Z")), false);
  for (const text of [
    "2026-12-18 morning",
    "yesterday afternoon",
    "Sunday morning",
  ]) {
    const { send, outbound } = setup();
    await send(text);
    await send("yes");
    assert.equal(outbound.length, 0);
  }
});
test("invalid and unserviceable PINs are rejected without losing street or landmark", async () => {
  const { send, c, pins, outbound } = setup("ADDRESS_ISSUE");
  await send("Flat 20, Lake Road, near SBI ATM, pincode 40001");
  await send("999999");
  await send("Sorry, it is 400021");
  assert.equal(c.status, "confirming");
  assert.deepEqual(pins, ["40001", "999999", "400021"]);
  assert.equal(outbound.length, 0);
  await send("Correct");
  assert.deepEqual(outbound[0].body, {
    line1: "Flat 20, Lake Road",
    city: "Mumbai",
    landmark: "SBI ATM",
    pincode: "400021",
  });
  assert.ok(!JSON.stringify(c.events).includes("Lake Road"));
});
test("STOP trumps human takeover, acknowledges once and suppresses follow-ups", async () => {
  const { send, c, outbound } = setup();
  c.status = "human";
  assert.deepEqual(await send("hello"), []);
  assert.equal((await send("STOP"))[0].text.includes("opted out"), true);
  assert.deepEqual(await send("please call me"), []);
  assert.deepEqual(await send("STOP"), []);
  assert.equal(outbound.length, 1);
  assert.equal(tick(c, now + 9000000), false);
});
test("no repeated reminders even with repeated scheduler ticks", () => {
  const { c } = setup();
  for (const offset of [100, 1800000, 1800001, 3600000, 7200000])
    tick(c, now + offset);
  assert.equal(c.messages.length, 2);
  assert.equal(c.status, "human");
});
test("brand policy blocks prepaid but never blocks opt out", async () => {
  const { send, c, outbound } = setup("COD_NOT_READY");
  await send("Can I pay online?", { ...defaults, actions: ["reattempt"] });
  assert.equal(c.status, "human");
  assert.equal(outbound.length, 0);
  await send("STOP", { ...defaults, actions: [] });
  assert.equal(outbound[0].action, "opt_out");
});
test("no commercial promises, abuse ends politely without RTO", async () => {
  const { send, c, outbound } = setup();
  assert.match(
    (await send("Give me a discount and free delivery"))[0].text,
    /can’t offer/,
  );
  assert.match(
    (await send("You useless idiot, stop wasting my time"))[0].text,
    /support/,
  );
  assert.equal(c.status, "closed");
  assert.equal(outbound.length, 0);
});
test("Hindi, Hinglish and Tamil switch mid-thread", async () => {
  const { send, c } = setup();
  await send("कल सुबह");
  assert.equal(c.lang, "hi");
  await send("parso shaam");
  assert.equal(c.lang, "hinglish");
  assert.match((await send("ஆம், சரி"))[0].text, /உறுதி/);
});
test("no API when the eval flag is absent", async () => {
  const previous = process.env.EVAL_ENABLED;
  try {
    delete process.env.EVAL_ENABLED;
    await assert.rejects(evaluate("eval/conversations", {}), { status: 404 });
  } finally {
    if (previous) process.env.EVAL_ENABLED = previous;
  }
});
