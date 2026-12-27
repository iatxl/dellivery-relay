import { QueueClient } from "@vercel/queue";
import { consume } from "../lib/reminders.js";
const queue = new QueueClient();
export default queue.handleNodeCallback(consume);
