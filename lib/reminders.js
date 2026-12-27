import { createHmac } from "node:crypto";
import { send } from "@vercel/queue";
import { update } from "./store.js";
import { tick, dueAt } from "./agent.js";

const sign = (target, due) =>
  createHmac("sha256", process.env.STATE_SECRET)
    .update(target + "|" + due)
    .digest("hex");
export function nextWake(records) {
  let due = Infinity;
  for (const c of records) {
    due = Math.min(due, dueAt(c));
  }
  return due;
}
// One wake-up covers the whole desk. Queue payloads carry no contact details.
export async function wakeAt(target, due) {
  if (!Number.isFinite(due) || process.env.VERCEL_ENV !== "production")
    return false;
  const signature = sign(target, due);
  const delaySeconds = Math.max(0, Math.ceil((due - Date.now()) / 1000));
  try {
    await send(
      "relay-followups",
      { target, due, signature },
      { delaySeconds, idempotencyKey: signature },
    );
    return true;
  } catch {
    // A queue outage must not turn a committed customer action into an error.
    console.warn("Reminder queue unavailable. Desk sweep will retry.");
    return false;
  }
}
export async function consume({ target, due, signature }) {
  if (
    !/^(desk|probe|eval\/[a-f0-9]{64})$/.test(target) ||
    signature !== sign(target, due)
  )
    return;
  if (target === "probe") {
    await update("worker-status", () => ({
      scheduled: due,
      completed: Date.now(),
    }));
    return;
  }
  const getRecords = (data) =>
    target === "desk" ? Object.values(data) : [data.c];
  const doc = await update(target, (data) => {
    if (!data) return;
    let changed = false;
    for (const c of getRecords(data)) if (tick(c)) changed = true;
    if (changed) return data;
  });
  if (doc) {
    const next = nextWake(getRecords(doc));
    if (Number.isFinite(next) && !(await wakeAt(target, next)))
      throw new Error("Reminder rescheduling failed");
  }
}
