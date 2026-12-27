import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export class ServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const buckets = new Map();
export function reserve(times, now) {
  const recent = times.filter((t) => t > now - 60500);
  const start = recent.length >= 30 ? recent[recent.length - 30] + 60500 : now;
  recent.push(start);
  return { recent, wait: start - now };
}
function localLimit(id) {
  const { recent, wait } = reserve(buckets.get(id) || [], Date.now());
  buckets.set(id, recent);
  return sleep(wait);
}
export class TMS {
  constructor(key, limit = localLimit, transport = fetch, delay = sleep) {
    this.key = key;
    this.id = hash(key);
    this.limit = limit;
    this.transport = transport;
    this.delay = delay;
  }
  async call(path, payload, identity) {
    const headers = {
      Authorization: "Bearer " + this.key,
      "Content-Type": "application/json",
    };
    if (payload) headers["Idempotency-Key"] = hash(this.id + ":" + identity);
    for (let i = 0; i < 6; i++) {
      await this.limit(this.id);
      let res;
      try {
        res = await this.transport(
          "https://d2fx6o52qv8n2b.cloudfront.net/v1/" + path,
          {
            method: payload ? "POST" : "GET",
            headers,
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(9500),
            redirect: "error",
          },
        );
        if (res.ok) return res.status === 204 ? {} : await res.json();
        if (res.status < 500 && ![408, 429].includes(res.status))
          throw new ServiceError(res.status, "TMS declined the request");
      } catch (e) {
        if (e instanceof ServiceError) throw e;
      }
      const retry = res?.headers.get("retry-after");
      const pause = retry
        ? isNaN(+retry)
          ? Date.parse(retry) - Date.now()
          : Number(retry) * 1000
        : 0;
      if (i < 5)
        await this.delay(
          Math.max(pause || 0, 250 * 2 ** i + Math.random() * 240),
        );
    }
    throw new ServiceError(503, "TMS unavailable. Retry the same request.");
  }
  async *pages(limit = Infinity) {
    let page = 1;
    const seen = new Set();
    while (page && limit-- > 0 && !seen.has(page)) {
      seen.add(page);
      const r = await this.call("ndr?status=open&per_page=50&page=" + page);
      yield r.data;
      page = r.next_page;
    }
  }
  async lookup(awb) {
    const r = await this.call("ndr?awb=" + encodeURIComponent(awb));
    const n = r.data.find((x) => x.awb === awb);
    if (!n) throw new ServiceError(404, "No NDR for this AWB");
    return n;
  }
  shipment(awb) {
    return this.call("shipments/" + encodeURIComponent(awb));
  }
  async serves(pin) {
    if (!/^[1-9]\d{5}$/.test(pin)) return false;
    try {
      return (await this.call("pincodes/" + pin)).serviceable === true;
    } catch (e) {
      if ([400, 404, 422].includes(e.status)) return false;
      throw e;
    }
  }
  async write(n, action, body) {
    const path = {
      reattempt: "reattempt",
      address_update: "address",
      prepaid: "payment-mode",
      rto: "rto",
      opt_out: "opt-out",
    }[action];
    // Identity is independent of transport attempts, conversation restarts and message IDs.
    return this.call(
      "shipments/" + encodeURIComponent(n.awb) + "/" + path,
      body,
      n.ndr_id + ":" + n.awb + ":" + path,
    );
  }
}
