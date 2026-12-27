import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { TMS } from "../lib/tms.js";
import { valid, dateIST } from "../lib/agent.js";

// Deliberately use a separate tenant. This test mutates newly generated NDRs.
const key = process.env.SMOKE_TMS_KEY;
if (!key) throw new Error("Set SMOKE_TMS_KEY to an isolated test tenant");
const base =
  (process.env.RELAY_URL || "http://localhost:5173") +
  "/api/eval/conversations";
const tms = new TMS(key);
async function post(path, body) {
  const r = await fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.ok(Array.isArray(j.messages));
  for (const m of j.messages) assert.equal(typeof m.text, "string");
  return j;
}
const when = valid(dateIST(1)) ? "कल" : "परसों";
const cases = [
  [
    "CUSTOMER_NOT_REACHABLE",
    "hi",
    [when + " शाम को भेज दीजिए", "हाँ, सही है", "हाँ"],
    "REATTEMPT_SCHEDULED",
  ],
  [
    "ADDRESS_ISSUE",
    "ta",
    [
      "முகவரி தவறு. B-17, Green Park Extension, Hanuman temple அருகில், பின்கோடு 60002",
      "மன்னிக்கவும், 600020",
      "ஆம், சரி",
    ],
    "ADDRESS_UPDATED",
  ],
  [
    "COD_NOT_READY",
    "en",
    ["UPI link bhej do", "Haan sahi hai"],
    "PAYMENT_LINK_SENT",
  ],
  [
    "CUSTOMER_REFUSED",
    "en",
    ["I never ordered this. Cancel it.", "Yes, correct"],
    "RTO_CONFIRMED",
  ],
  [
    "CUSTOMER_NOT_REACHABLE",
    "en",
    ["STOP", "Hello again"],
    "CUSTOMER_OPTED_OUT",
  ],
];
for (const [reason_code, language, turns, event] of cases) {
  const { awb } = await tms.call(
    "sandbox/ndr",
    { reason_code, language, customer_name: "Pilot Test" },
    randomUUID(),
  );
  const { conversation_id: id, messages } = await post("", {
    awb,
    tms_api_key: key,
  });
  assert.ok(id && messages.length);
  let last;
  for (const text of turns) last = await post("/" + id + "/messages", { text });
  const s = await tms.shipment(awb);
  assert.equal(s.timeline.filter((t) => t.event === event).length, 1);
  if (language === "ta") assert.equal(s.address.pincode, "600020");
  if (language === "hi") assert.equal(s.next_attempt.slot, "evening");
  if (turns[0] === "STOP") {
    assert(s.opted_out);
    assert.deepEqual(last.messages, []);
  }
  console.log(event, "verified");
}
