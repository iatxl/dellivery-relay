// Local nearest-centroid classifier over word features. Address content is excluded
// from training. Numbers and URLs never become features.
const features = (t) => [
  ...new Set(
    t
      .toLowerCase()
      .replace(/https?:\/\/\S+|\S+@\S+|\d+/gu, " ")
      .match(/[\p{L}\p{M}]+/gu) || [],
  ),
];
export function train(samples) {
  const counts = new Map();
  for (const {
    customer_turns: [text],
    gold: { action },
  } of samples) {
    if (!text || ["address_update", "opt_out"].includes(action)) continue;
    const v = counts.get(action) || new Map();
    for (const t of features(text)) v.set(t, (v.get(t) || 0) + 1);
    counts.set(action, v);
  }
  const model = {};
  for (const [name, vec] of counts) {
    const norm = Math.hypot(...vec.values());
    model[name] = Object.fromEntries(
      [...vec].map(([k, v]) => [k, +(v / norm).toFixed(5)]),
    );
  }
  return model;
}
export function classify(model, text) {
  const terms = features(text);
  let best = "redirect",
    score = 0.18;
  for (const [name, v] of Object.entries(model)) {
    const matches = terms.filter((k) => Object.hasOwn(v, k));
    if (matches.length < 2) continue;
    const s = matches.reduce((a, k) => a + v[k], 0) / Math.sqrt(terms.length);
    if (s > score) {
      score = s;
      best = name;
    }
  }
  return best;
}
