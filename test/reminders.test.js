import test from "node:test";
import assert from "node:assert/strict";
import { start, tick, turn, dueAt } from "../lib/agent.js";
import { nextWake } from "../lib/reminders.js";
const now = Date.parse("2026-12-14T09:00:00Z");
function fixture(voice = true) {
  const c = start(
    {
      customer: { preferred_language: "en" },
      brand: "Demo",
      attempted_at: new Date(now).toISOString(),
      reason_code: "CUSTOMER_NOT_REACHABLE",
    },
    undefined,
    now,
  );
  c.voice = voice;
  return c;
}
test("one in-app reminder and one escalation despite repeated wakeups", () => {
  const c = fixture(),
    normal = fixture(false);
  assert.equal(nextWake([c, normal]), now + 20000);
  assert.equal(dueAt(normal), now + 1800000);
  assert.equal(tick(c, now + 19999), false);
  assert.equal(tick(c, now + 20000), true);
  assert.equal(c.call, "ringing");
  assert.equal(tick(c, now + 20001), false);
  assert.equal(c.messages.length, 2);
  assert.equal(tick(c, now + 1820000), true);
  assert.equal(c.call, "missed");
  assert.equal(c.status, "human");
  assert.equal(nextWake([c]), Infinity);
});
test("a reply cancels the accelerated voice invitation", async () => {
  const c = fixture();
  await turn(c, "Tomorrow evening", {}, undefined, undefined, now + 12000);
  assert.equal(tick(c, now + 21000), false);
  assert.equal(c.call, undefined);
  assert.equal(c.status, "confirming");
});
test("STOP and takeover cancel pending contact", async () => {
  const a = fixture(),
    b = fixture();
  await turn(
    a,
    "STOP",
    { write: async () => {} },
    undefined,
    undefined,
    now + 1000,
  );
  b.status = "human";
  assert.equal(nextWake([a, b]), Infinity);
  for (const c of [a, b]) assert.equal(tick(c, now + 86400000), false);
});
test("four customer slot picker formats produce one confirmed date", async () => {
  for (const [lang, slot, yes] of [
    ["en", "Morning", "Yes"],
    ["hi", "सुबह", "हाँ"],
    ["ta", "காலை", "ஆம்"],
    ["hinglish", "Subah", "Haan"],
  ]) {
    const c = fixture(false),
      writes = [];
    c.lang = lang;
    const tms = { write: async (n, a, body) => writes.push(body) };
    await turn(c, "2026-12-15 " + slot, tms, undefined, undefined, now + 1000);
    assert.equal(writes.length, 0);
    assert.equal(c.lang, lang);
    await turn(c, yes, tms, undefined, undefined, now + 2000);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].date, "2026-12-15");
    assert.equal(writes[0].slot, "morning");
  }
});
