import { get, put } from "@vercel/blob";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { setTimeout as sleep } from "node:timers/promises";
import { reserve, ServiceError } from "./tms.js";

const key = () => Buffer.from(process.env.STATE_SECRET, "hex");
const file = (name) => "v1/" + name + ".bin";
export async function load(name) {
  const r = await get(file(name), { access: "private", useCache: false });
  if (!r) return { data: null };
  const b = Buffer.from(await new Response(r.stream).arrayBuffer());
  const cipher = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  cipher.setAAD(Buffer.from(name));
  cipher.setAuthTag(b.subarray(12, 28));
  const data = JSON.parse(
    gunzipSync(Buffer.concat([cipher.update(b.subarray(28)), cipher.final()])),
  );
  // Compression at the edge may prefix the original object tag with W/.
  return { data, etag: r.blob.etag.replace(/^W\//, "") };
}
export async function save(name, data, etag) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(name));
  const payload = Buffer.concat([
    cipher.update(gzipSync(JSON.stringify(data))),
    cipher.final(),
  ]);
  const result = await put(
    file(name),
    Buffer.concat([iv, cipher.getAuthTag(), payload]),
    {
      access: "private",
      addRandomSuffix: false,
      contentType: "application/octet-stream",
      ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}),
    },
  );
  return result.etag;
}
export async function update(name, fn) {
  for (let i = 0; i < 12; i++) {
    const { data, etag } = await load(name);
    const next = await fn(data);
    if (next === undefined) return data;
    try {
      await save(name, next, etag);
      return next;
    } catch (err) {
      if (
        !/already exists|precondition|condition|conflict|etag|overwrite/i.test(
          err.name + " " + err.message,
        )
      )
        throw err;
      await sleep(50 + Math.random() * 220);
    }
  }
  throw new ServiceError(409, "Concurrent change. Please retry.");
}
export async function distributedLimit(id) {
  let wait;
  await update("rate/" + id, (old) => {
    const slot = reserve(old || [], Date.now());
    wait = slot.wait;
    if (wait > 70000)
      throw new ServiceError(429, "TMS queue full. Retry in one minute.");
    return slot.recent;
  });
  if (wait > 0) await sleep(wait);
}
