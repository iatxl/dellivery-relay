import { api } from "../lib/service.js";
import { ServiceError } from "../lib/tms.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const url = new URL(req.url, "https://relay.local");
    const path = (
      url.searchParams.get("route") || url.pathname.replace(/^\/api\//, "")
    ).replace(/\/$/, "");
    if (Number(req.headers["content-length"]) > 12000)
      throw new ServiceError(413, "Request too large");
    let b = req.body;
    if (!b && req.method === "POST") {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 12000)
          throw new ServiceError(413, "Request too large");
      }
      b = raw;
    }
    if (typeof b === "string" && b) b = JSON.parse(b);
    const result = await api(
      path,
      req.method,
      b || {},
      req.headers.authorization,
    );
    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (e) {
    res.statusCode =
      e instanceof ServiceError
        ? e.status
        : e instanceof SyntaxError
          ? 400
          : 503;
    if (res.statusCode === 429) res.setHeader("Retry-After", "60");
    res.end(
      JSON.stringify({
        error:
          e instanceof ServiceError
            ? e.message
            : "Request failed. Please try again.",
      }),
    );
  }
}
