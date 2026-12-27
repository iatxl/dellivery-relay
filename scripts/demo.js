import { load, update } from "../lib/store.js";
import { TMS } from "../lib/tms.js";
import { start, turn, dateIST, valid, log } from "../lib/agent.js";
const tms = new TMS(process.env.TMS_API_KEY);
const feed = (await load("feed")).data;
const sessions = (await load("desk")).data || {};
const list = feed.filter(
  (n) =>
    !n.customer.preferred_language || n.customer.preferred_language === "en",
);
const date = [1, 2, 3].map((x) => dateIST(x)).find((d) => valid(d));
const day = date === dateIST(1) ? "tomorrow" : "day after tomorrow";
const resolve = [
  "CUSTOMER_NOT_REACHABLE",
  "FUTURE_DELIVERY_REQUESTED",
  "CUSTOMER_REFUSED",
  "COD_NOT_READY",
  "ADDRESS_ISSUE",
];
const examples = [
  "I missed the call. Can you come " + day + " morning?",
  "Please deliver " + day + " afternoon.",
  "Please return it, I never ordered this.",
  "Can I pay online instead?",
  "My address is Flat 4B, Lake Road, near City Library, PIN ",
];
const seeded = {};
const launch = async (i, mode) => {
  const n = list.find(
    (s, k) =>
      k >= 35 &&
      s.reason_code === resolve[i] &&
      !sessions[s.awb] &&
      !seeded[s.awb],
  );
  const c = start(n);
  c.demo = true;
  if (mode === "human") {
    c.status = "human";
    log(c, "Assigned to delivery desk");
  } else {
    const msg = examples[i] + (i === 4 ? n.address.pincode : "");
    await turn(c, msg, tms);
    if (mode === "done" && c.pending) await turn(c, "Yes, correct", tms);
  }
  seeded[n.awb] = c;
  console.log(c.n.awb, c.status, c.outcome || "");
  await update("desk", (d) => ({ ...d, [n.awb]: c }));
};
if (Object.keys(sessions).length < 18) {
  for (const i of [0, 1, 2, 3, 4, 1, 0, 1, 3, 2, 0, 1, 3, 0, 3, 1, 0, 2].slice(
    Object.keys(sessions).length,
  ))
    await launch(i, "done");
  for (const [i, m] of [
    [1, "human"],
    [3, "pending"],
    [2, "human"],
    [0, "pending"],
  ])
    await launch(i, m);
}
