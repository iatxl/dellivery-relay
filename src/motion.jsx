import React, { useLayoutEffect, useRef } from "react";

export const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Track the actual selected control, including translated labels and count changes.
export function Rail({ as: Tag = "div", className = "", children, label }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    const place = () => {
      const selected = node.querySelector(".sel");
      if (!selected) return;
      node.style.setProperty("--tab-x", selected.offsetLeft + "px");
      node.style.setProperty("--tab-size", selected.offsetWidth);
    };
    place();
    const ro = new ResizeObserver(place);
    for (const item of node.children)
      if (item.tagName === "BUTTON") ro.observe(item);
    return () => ro.disconnect();
  });
  return (
    <Tag aria-label={label} className={"rail " + className} ref={ref}>
      {children}
      <i className="slider" aria-hidden="true" />
    </Tag>
  );
}

// Only animate when the figure actually changes. Keep the accessible value stable.
export function Figure({ value }) {
  const node = useRef(null);
  const last = useRef(null);
  useLayoutEffect(() => {
    const el = node.current;
    const target = String(value);
    const m = target.match(/^([₹]?)(\d[\d,]*(?:\.\d+)?)(%?)$/);
    const previous = last.current;
    last.current = target;
    el.textContent = target;
    if (!m || reduced() || previous === target) return;
    const to = Number(m[2].replaceAll(",", ""));
    const from = Number(previous?.replace(/[₹,%]/g, "")) || 0;
    const decimals = m[2].split(".")[1]?.length || 0;
    const format = new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const start = performance.now(),
      duration = previous && previous !== "—" ? 275 : 620;
    let frame;
    function draw(now) {
      const progress = Math.min(1, Math.max(0, (now - start) / duration));
      const num = from + (to - from) * (1 - (1 - progress) ** 4);
      el.textContent = m[1] + format.format(num) + m[3];
      if (progress < 1) frame = requestAnimationFrame(draw);
      else el.textContent = target;
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span className="animatedNumber" aria-label={String(value)}>
      <span ref={node} aria-hidden="true" />
    </span>
  );
}
export function Switch({ text, active, onChange, disabled }) {
  return (
    <label className="switchLine">
      <span>{text}</span>
      <input
        type="checkbox"
        disabled={disabled}
        checked={active}
        onChange={(e) => onChange(e.target.checked)}
      />
      <i aria-hidden="true" />
    </label>
  );
}
