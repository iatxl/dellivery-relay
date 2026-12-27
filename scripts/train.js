import { readFileSync, writeFileSync } from "node:fs";
import { train } from "../lib/intent.js";
const samples = readFileSync(".private/sample_conversations.jsonl", "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
writeFileSync("lib/model.json", JSON.stringify(train(samples), null, 2) + "\n");
