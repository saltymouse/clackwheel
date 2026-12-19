// Wheel state and its terse, shareable URL form:
//   ?i=Pizza,Tacos~ff3b5c*h,Sushi*s&t=club&r=1&f=0
// i = items, comma-separated; each is URI-encoded text, then optional ~rrggbb colour and *h (holo) / *s (sparkle).
// t = theme, r=1 remove winner, f=0 no drag-to-fling, l = language. Defaults are left out.
import { STRINGS } from "./i18n.js";

export const DEFAULTS = { theme: "neon", removeWinner: false, fling: true, lang: null }; // lang null: follow the browser
export const fresh = (lang = "en") => ({ ...DEFAULTS, items: STRINGS[lang].items.map((text) => ({ text })) });

const FIN = { holo: "h", sparkle: "s" }, FIN_BACK = { h: "holo", s: "sparkle" };
// encodeURIComponent leaves ~ and * alone, so escape them in text to keep them free as markers.
const enc = (t) => encodeURIComponent(t).replace(/~/g, "%7E").replace(/\*/g, "%2A");
const dec = (t) => { try { return decodeURIComponent(t); } catch { return t; } };

export function toQuery(s) {
  const item = (it) => enc(it.text) + (it.color ? "~" + it.color.slice(1) : "") + (FIN[it.finish] ? "*" + FIN[it.finish] : "");
  const q = ["i=" + s.items.map(item).join(",")];
  if (s.theme !== DEFAULTS.theme) q.push("t=" + enc(s.theme));
  if (s.removeWinner) q.push("r=1");
  if (!s.fling) q.push("f=0");
  if (s.lang) q.push("l=" + enc(s.lang));
  return "?" + q.join("&");
}

// Returns null when the URL carries no wheel.
export function fromQuery(search) {
  const raw = {};
  for (const p of search.replace(/^\?/, "").split("&")) {
    const i = p.indexOf("=");
    if (i > 0) raw[p.slice(0, i)] = p.slice(i + 1);
  }
  if (!raw.i) return null;
  const items = raw.i.split(",").map((part) => {
    const [, text, color, fin] = part.match(/^(.*?)(?:~([0-9a-f]{6}))?(?:\*([hs]))?$/i);
    const it = { text: dec(text) };
    if (color) it.color = "#" + color.toLowerCase();
    if (fin) it.finish = FIN_BACK[fin.toLowerCase()];
    return it;
  }).filter((it) => it.text.trim());
  return { ...DEFAULTS, items, theme: raw.t ? dec(raw.t) : DEFAULTS.theme, removeWinner: raw.r === "1", fling: raw.f !== "0", lang: Object.hasOwn(STRINGS, raw.l ?? "") ? raw.l : null };
}

// Saved state from localStorage (current object form, or the first version's plain string list).
export function fromStored(json) {
  try {
    const s = JSON.parse(json);
    if (Array.isArray(s)) return { ...fresh(), items: s.map((text) => ({ text: String(text) })) };
    if (s && Array.isArray(s.items)) return { ...fresh(), ...s, items: s.items.filter((it) => typeof it?.text === "string") };
  } catch {}
  return null;
}
