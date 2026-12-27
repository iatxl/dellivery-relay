import { TMS } from "../lib/tms.js";
import { update } from "../lib/store.js";
const tms = new TMS(process.env.TMS_API_KEY);
const rows = [];
for await (const page of tms.pages()) {
  rows.push(...page);
  console.log("Read", rows.length);
}
await update("feed", () => rows);
console.log("Stored", rows.length);
