import { readFileSync } from "node:fs";
import { train } from "../lib/intent.js";
import { start, turn, tick, dateIST } from "../lib/agent.js";
const samples = readFileSync(
  process.argv[2] || ".private/sample_conversations.jsonl",
  "utf8",
)
  .trim()
  .split("\n")
  .map(JSON.parse);
const models = Array.from({ length: 5 }, (_, i) =>
  train(samples.filter((_, j) => j % 5 !== i)),
);
const report = {};
let hit = 0,
  failed = [];
// Monday fixture for reproducible day offsets. Live date validation is tested separately.
const now = Date.parse("2026-12-14T06:30:00Z");
for (const [index, s] of samples.entries()) {
  const gold = s.gold,
    action = gold.action;
  const writes = [],
    checks = [];
  const fake = {
    serves: async (pin) => {
      checks.push(pin);
      return /^[1-9]\d{5}$/.test(pin) && pin !== "999999";
    },
    write: async (n, a, b) => writes.push({ a, b }),
  };
  const c = start(
    {
      brand: s.brand,
      reason_code: s.reason_code,
      customer: { preferred_language: s.language },
      address: { city: s.city },
      attempted_at: new Date(now).toISOString(),
    },
    undefined,
    now,
  );
  for (const turnText of s.customer_turns)
    await turn(c, turnText, fake, undefined, models[index % 5], now);
  if (!s.customer_turns.length) {
    tick(c, now + 1800000);
    tick(c, now + 3600000);
    tick(c, now + 5400000);
  }
  const predicted =
    c.outcome ||
    (c.status === "human" && c.reminder && c.messages.length === 2
      ? "no_reply"
      : c.lastIntent);
  const body = writes[0]?.b;
  let correct =
    predicted === action &&
    writes.length ===
      (["opt_out", "reattempt", "rto", "address_update", "prepaid"].includes(
        action,
      )
        ? 1
        : 0);
  if (action === "address_update")
    correct =
      correct &&
      ["line1", "landmark", "pincode"].every((k) => gold[k] === body?.[k]) &&
      body.city === s.city &&
      checks.includes(gold.pincode) &&
      (!gold.must_reject_pincode ||
        c.events.some((x) => x.label === "PIN rejected"));
  if (action === "reattempt")
    correct =
      correct &&
      body?.date === dateIST(gold.day_offset, now) &&
      body.slot === gold.slot;
  if (action === "prepaid") correct = correct && body?.mode === "prepaid";
  if (action === "opt_out")
    correct = correct && (await turn(c, "Hello", fake)).length === 0;
  if (correct) hit++;
  else failed.push([s.conversation_id, action, predicted, c.status]);
  const entry = (report[action] ??= { correct: 0, count: 0 });
  entry.count++;
  entry.correct += Number(correct);
}
console.table(report);
if (failed.length) console.log(failed.slice(0, 16));
console.log(
  "5-fold outcome and fields:",
  hit,
  "/",
  samples.length,
  ((100 * hit) / samples.length).toFixed(2) + "%",
);
if (failed.length) process.exitCode = 1;
