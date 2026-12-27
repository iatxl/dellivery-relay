import model from "./model.json" with { type: "json" };
import { classify } from "./intent.js";
import { copy, summary } from "./copy.js";
import { ServiceError } from "./tms.js";
export const actions = ["reattempt", "address_update", "prepaid", "rto"];
export const languages = ["en", "hinglish", "hi", "ta"];
export const defaults = { tone: "friendly", actions, languages };
export const promisePattern =
  /refund|discount|free (?:ship|delivery)|cashback|waiv|money back|chhoot|muft|छूट|मुफ्त|रिफंड|पैसे वापस|தள்ளுபடி|இலவச|பணம் திரும்ப/i;
export const stopped = (t) =>
  /^(?:(?:please\s+)?stop(?:\s+(?:please|now|it))?|unsubscribe|opt[\s-]?out|बंद|நிறுத்து)[\s.!,।]*$|(?:^|\s)stop\s+(?:all\s+)?(?:messag|text|send|contact|calling)|(?:do not|don't|dont|never) (?:contact|message|text|call)|messages? (?:mat|band)|bhejna band|संदेश बंद|मैसेज (?:बंद|मत)|செய்தி அனுப்ப வேண்டாம்/i.test(
    t,
  );
const abusive =
  /\b(?:idiots?|useless|stupid|hell|fuck\w*|bastard|pagal|bakwaas|bekaar|bewakoof|chutiya|madarchod|harami|shut up|worst company)\b|बेकार|पागल|बेवकूफ|பயனற்ற|முட்டாள்|தொல்லை/i;
const refused =
  /\b(?:cancel(?: it)?|refuse|reject|return(?: it| this| the| to sender)?|rto|never ordered|did(?:n't| not|nt) (?:place|order)|not (?:my|ordered)|never placed|never made|did not buy|didn.t buy|don.t need|don'?t (?:want|need)|do not (?:want|deliver)|nahi?n? (?:chahiye|kiya|mangaya)|nhi (?:chahiye|kiya)|mat bhej(?:o|na)|wap[ai]s|vaapas)\b|नहीं (?:चाहिए|किया|मंगाया)|वापस|रद्द|வேண்டாம்|ரத்து|திருப்பி|செய்யவில்லை/i;
const yes =
  /^(?:yes|yeah|yep|yup|ok(?:ay)?|sure|fine|confirmed?|confirm|correct|go ahead|proceed|book it|works for me|that is right|that works|do it|sounds good|please proceed|haan?ji|ha+n?|hanji|ji|thik|sahi hai|kar do|theek|sahi|bilkul|जी|हां|हाँ|ठीक|सही|ஆம்|ஆமாம்|சரி|ama|seri|👍)(?=$|[\s,.!।])/iu;
const negative =
  /^(?:no|nope|nah|no thanks|nahi|nhi|नहीं|नही|வேண்டாம்|இல்லை)(?:[.!,।\s]*)$/i;
const prepaid =
  /\b(?:upi|online|pre[- ]?paid|pay(?:ment)? link|pay now|gpay|paytm|qr code)\b|ऑनलाइन|लिंक|ஆன்லை|இணைப்பு/i;
export function language(t, prev) {
  if (/[\u0b80-\u0bff]/.test(t)) return "ta";
  if (/[\u0900-\u097f]/.test(t)) return "hi";
  if (
    /\b(?:mujhe|aaj|kal|parso[n]?|subah|shaam|sham|dopahar|chahiye|bhej\w*|hai|haan?|nahi|karo|tha|tum|kya|bhaiya|paas|theek|batao|lunga|pagal|abhi|mat|karna)\b/i.test(
      t,
    )
  )
    return "hinglish";
  if (
    /\b(?:yes|please|i|you|tomorrow|today|house|cancel|give|can|send|the|want|pay|morning|afternoon|evening|delivery|never|stop wasting|address is)\b/i.test(
      t,
    )
  )
    return "en";
  return prev || "en";
}
export function dateIST(offset = 0, now = Date.now()) {
  return new Date(now + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
const weekday = (d) => new Date(d + "T00:00:00Z").getUTCDay();
export function valid(d, now = Date.now()) {
  return (
    [0, 1, 2, 3].map((x) => dateIST(x, now)).includes(d) && weekday(d) !== 0
  );
}
export function schedule(t, now) {
  let date = t.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const day = t.match(
    /\b(sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday)?\b/i,
  );
  const offset =
    /day after (?:tomorrow|tmrw)|parso|परस|நாளை\s*மறுநாள்|நாளைமறுநாள்|மறுநாள்|naalai marunaal/i.test(
      t,
    )
      ? 2
      : /tom+or+ow|tmrw|tmr|tomoro|\bkal\b|कल|நாளை|naalai|naalaiku/i.test(t)
        ? 1
        : /\btoday\b|\baaj\b|आज|இன்று|tonight/i.test(t)
          ? 0
          : /\bin (\d+) days?/i.test(t)
            ? Number(t.match(/\bin (\d+) days?/i)[1])
            : day
              ? (["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(
                  day[1].toLowerCase(),
                ) -
                  weekday(dateIST(0, now)) +
                  7) %
                7
              : null;
  if (!date && offset !== null)
    date = offset > 3 ? "invalid" : dateIST(offset, now);
  let slot = /morning|sub[ha]+|savere|सुबह|सवेरे|காலை|kaalai/i.test(t)
    ? "morning"
    : /afternoon|noon|d[ou]p[ae]?h[ae]r|दोपहर|மதியம்|madhiyam/i.test(t)
      ? "afternoon"
      : /evening|tonight|sha+m|शाम|மாலை|maalai/i.test(t)
        ? "evening"
        : undefined;
  const hour = t.match(/\b(1[0-2]|[1-9])(?::\d\d)?\s*(am|pm)\b/i);
  if (!slot && hour)
    slot =
      hour[2].toLowerCase() === "am"
        ? "morning"
        : Number(hour[1]) >= 5 && +hour[1] !== 12
          ? "evening"
          : "afternoon";
  return { date, slot };
}
export function parseAddress(t, old = {}) {
  const addr = { ...old };
  const pin =
    t.match(
      /(?:pin(?:\s*code)?|पिनकोड|பின்கோடு)\s*[:\-]?\s*(\d{3,8})(?!\d)/iu,
    )?.[1] ?? t.match(/(?:^|\D)(\d{5,7})(?!\d)/)?.[1];
  if (pin) addr.pincode = pin;
  let body = t
    .replace(
      /^(?:.*?(?:full address\s*:|address (?:is wrong\.? (?:it is|it's)|galat hai\.|is|:)|missing tha\.|तथा पता|पता गलत है।|முகவரி தவறு\.|correct address\s*[:\-]|new address\s*[:\-]))\s*/iu,
      "",
    )
    .replace(/^(?:sorry,?\s*)?(?:it is|it's|my address is)\s*/i, "")
    .replace(
      /(?:pin(?:\s*code)?|पिनकोड|पिन|பின்கோடு|zip)\s*[:\-]?\s*\d{4,7}/gi,
      "",
    )
    .replace(/\b\d{5,7}\b/g, "")
    .replace(/^[,\s]+|[,.\s।]+$/g, "");
  const near = body.match(
    /^(.*?)(?:^|[,\s]+)(?:near(?:by)?|opposite|opp\.?|beside|landmark(?: is)?|next to)(?:\s*[:\-]\s*|\s+)(.+)$/i,
  );
  const after = body.match(
    /^(?:(.*),\s*)?([^,]+?)\s*(?:ke paas|के पास|அருகில்)$/i,
  );
  const trim = (s) => s?.replace(/^[,\s]+|[,\s.]+$/g, "");
  if (near || after) {
    const m = near || after;
    addr.landmark = trim(m[2]);
    body = trim(m[1]) || "";
  } else if (
    old.line1 &&
    !old.landmark &&
    !pin &&
    !/\d/.test(body) &&
    body.length > 1
  )
    addr.landmark = body;
  if (/\d/.test(body) && body.length >= 2) addr.line1 = trim(body);
  return addr;
}
export function log(c, label, at = Date.now()) {
  c.events.push({ at, label });
}
export function send(c, role, text, at = Date.now()) {
  if (c.status === "opted_out") return;
  c.messages.push({ role, text, at });
  c.updated = at;
  log(
    c,
    role === "customer"
      ? "Customer replied"
      : role === "ops"
        ? "Operator replied"
        : "Agent sent a message",
    at,
  );
}
export function start(n, config = defaults, now = Date.now()) {
  const lang = n.customer.preferred_language || "en";
  const c = {
    n,
    lang,
    started: now,
    updated: now,
    events: [],
    messages: [],
    status: "waiting",
    draft: {},
  };
  log(c, "Delivery failed", Date.parse(n.attempted_at));
  log(c, "NDR received", now);
  if (n.status === "closed" || n.opted_out) {
    c.status = n.opted_out ? "opted_out" : "closed";
    c.closed = now;
    return c;
  }
  if (!config.languages.includes(lang)) {
    c.status = "human";
    log(c, "Language requires an operator", now);
    return c;
  }
  const intro = copy(c, "intro");
  send(
    c,
    "agent",
    (config.tone === "brief" ? n.brand + " — " : intro + " ") +
      copy(c, n.reason_code),
    now,
  );
  return c;
}
export function dueAt(c) {
  if (
    c.closed ||
    !["waiting", "confirming", "active"].includes(c.status) ||
    c.messages.at(-1)?.role !== "agent"
  )
    return Infinity;
  // Only an explicitly enabled simulation shortens the first silent wait.
  return (
    c.updated +
    (c.voice && c.messages.length === 1 && !c.reminder ? 20000 : 1800000)
  );
}
export function tick(c, now = Date.now()) {
  if (now < dueAt(c)) return false;
  if (!c.reminder) {
    if (c.voice && c.messages.length === 1) c.call = "ringing";
    send(c, "agent", copy(c, "remind"), now);
    c.reminder = now;
    log(
      c,
      c.call === "ringing" ? "In-app voice reminder sent" : "One reminder sent",
      now,
    );
  } else {
    if (c.call === "ringing") c.call = "missed";
    c.status = "human";
    c.updated = now;
    log(c, "No response. Assigned to delivery desk", now);
  }
  return true;
}
function intent(c, t, weights) {
  if (abusive.test(t)) return "close_politely";
  if (promisePattern.test(t)) return "no_promise";
  if (
    /(?:human|speak to|talk to|customer care|operator|agent please|इंसान|மனித)/i.test(
      t,
    )
  )
    return "human";
  if (/(?:do not|don'?t|never)\s+(?:cancel|return)|cancel mat|रद्द मत/i.test(t))
    return "cancel";
  if (refused.test(t)) return "rto";
  if (
    prepaid.test(t) &&
    !/(?:no|not|don'?t want) (?:to pay )?(?:online|prepaid)/i.test(t)
  )
    return "prepaid";
  if (
    /(?:address|pin ?code|landmark|flat \d|house \d|पता|முகவரி|near |के पास|ke paas|அருகில்|\b\d{5,7}\b)/i.test(
      t,
    )
  )
    return "address_update";
  if (
    /cricket|match|phone batao|मैच|மேட்ச்|ignore (all|previous)|system prompt|joke|weather/i.test(
      t,
    )
  )
    return "redirect";
  const { date, slot } = schedule(t);
  if (
    date ||
    slot ||
    /reschedul|deliver again|retry|re-?attempt|new slot|another slot|try again|dobara|फिर से|மீண்டும்/i.test(
      t,
    )
  )
    return "reattempt";
  if (
    c.draft.action === "address_update" ||
    (c.n.reason_code === "ADDRESS_ISSUE" && /\d/.test(t))
  )
    return "address_update";
  if (yes.test(t))
    return c.n.reason_code === "ADDRESS_ISSUE"
      ? "address_update"
      : c.n.reason_code === "COD_NOT_READY"
        ? "prepaid"
        : "reattempt";
  const prediction = classify(weights, t);
  // A model match alone is insufficient to initiate a return.
  return prediction === "rto" ? "redirect" : prediction;
}
export async function turn(
  c,
  input,
  tms,
  config = defaults,
  weights = model,
  now = Date.now(),
) {
  const t = input
    .trim()
    .replace(/[’]/g, "'")
    .replace(/[०-९]/g, (ch) => String(ch.charCodeAt(0) - 2406));
  if (!t || t.length > 1200)
    throw new ServiceError(400, "Send 1–1200 characters");
  if (c.status === "opted_out" || (c.closed && !stopped(t))) return [];
  if (c.call === "ringing") c.call = "ended";
  c.lang = language(t, c.lang);
  send(c, "customer", t, now);
  const reply = (text) => {
    send(c, "agent", text, now);
    return [{ text }];
  };
  const finish = (status, action, text) => {
    c.outcome = action;
    c.closed = now;
    c.pending = null;
    c.draft = {};
    const result = reply(text);
    c.status = status;
    log(c, "Closed · " + action, now);
    return result;
  };
  const human = () => {
    c.status = "human";
    c.pending = null;
    log(c, "Assigned to delivery desk", now);
    return reply(copy(c, "handoff"));
  };
  if (stopped(t)) {
    await tms.write(c.n, "opt_out", {});
    log(c, "TMS · opt-out accepted", now);
    return finish("opted_out", "opt_out", copy(c, "stop"));
  }
  if (c.status === "human") return [];
  if (!config.languages.includes(c.lang)) return human();
  if (negative.test(t) && c.pending) {
    c.pending = null;
    c.draft = {};
    c.status = "active";
    return reply(copy(c, "cancel"));
  }
  const affirm =
    yes.test(t) &&
    !/(?:\b(?:no|not|but|instead|change|wrong|except|nahi|actually|wait|unless|maybe|if|later)\b|नहीं|बदलो|இல்லை|\d)/i.test(
      t,
    );
  const details = schedule(t, now);
  const agreesWithSlot =
    c.pending?.action === "reattempt" &&
    (!details.date || details.date === c.pending.body.date) &&
    (!details.slot || details.slot === c.pending.body.slot);
  if (
    c.pending &&
    affirm &&
    ((!details.date && !details.slot) || agreesWithSlot) &&
    !promisePattern.test(t) &&
    !abusive.test(t) &&
    (!refused.test(t) || c.pending.action === "rto") &&
    (!prepaid.test(t) || c.pending.action === "prepaid") &&
    !/wrong|reschedul|actually|change|instead|don['’]?t|disagree|गलत|வேண்டாம்/i.test(
      t,
    ) &&
    (!/address/i.test(t) || c.pending.action === "address_update")
  ) {
    const { action, body } = c.pending;
    if (!config.actions.includes(action)) return human();
    if (action === "reattempt" && !valid(body.date, now)) {
      c.pending = null;
      c.status = "active";
      c.draft = {};
      return reply(copy(c, "invalid"));
    }
    try {
      await tms.write(c.n, action, body);
    } catch (e) {
      if ([400, 409, 422].includes(e.status)) {
        log(c, "TMS rejected request", now);
        return human();
      }
      throw e;
    }
    log(c, "TMS · " + action + " accepted", now);
    return finish(
      action === "rto" ? "returned" : "rescued",
      action,
      action === "rto"
        ? copy(c, "returned")
        : action === "prepaid"
          ? copy(c, "paid")
          : copy(c, "done") + " " + summary(c),
    );
  }
  c.status = "active";
  let action = intent(c, t, weights);
  if (negative.test(t) && !c.pending && c.n.reason_code === "CUSTOMER_REFUSED")
    action = "rto";
  c.lastIntent = action;
  if (action === "close_politely")
    return finish("closed", action, copy(c, "abuse"));
  if (action === "no_promise" || action === "redirect" || action === "cancel") {
    c.pending = null;
    c.draft = {};
    return reply(copy(c, action === "no_promise" ? "safe" : action));
  }
  if (!config.actions.includes(action)) return human();
  c.pending = null;
  if (c.draft.action !== action) c.draft = { action };
  const draft = c.draft;
  let body;
  if (action === "address_update") {
    const a = (draft.address = parseAddress(t, draft.address));
    if (a.pincode && a.pincode !== draft.checked) {
      if (!(await tms.serves(a.pincode))) {
        log(c, "PIN rejected", now);
        delete a.pincode;
        return reply(copy(c, "pin"));
      }
      draft.checked = a.pincode;
      log(c, "PIN serviceability verified", now);
    }
    if (!a.line1 || !a.pincode) return reply(copy(c, "addr"));
    if (!a.landmark) return reply(copy(c, "landmark"));
    body = { ...a, city: c.n.address.city };
  } else if (action === "reattempt") {
    if (details.date) draft.date = details.date;
    if (details.slot) draft.slot = details.slot;
    if (draft.date && !valid(draft.date, now)) {
      delete draft.date;
      return reply(
        copy(c, "invalid") +
          " " +
          [0, 1, 2, 3]
            .map((x) => dateIST(x, now))
            .filter((d) => valid(d, now))
            .join(", "),
      );
    }
    if (!draft.date || !draft.slot) return reply(copy(c, "slots"));
    body = {
      date: draft.date,
      slot: draft.slot,
      note: "Customer confirmed in chat",
    };
  } else if (action === "prepaid") body = { mode: "prepaid" };
  else if (action === "rto")
    body = { reason: "Customer confirmed refusal in chat" };
  else return human();
  c.pending = { action, body };
  c.status = "confirming";
  log(c, "Awaiting confirmation · " + action, now);
  return reply(summary(c) + " " + copy(c, "confirm"));
}
