// Names live in i18n.js. font/jp: wheel-face Latin and Japanese faces. css: page tokens (--bg-art: optional
// background layers). palette: auto wedge colours. trim/body/flapper/bulb: wheel materials. ink: [dark, light]
// wedge text. key/ambient: [colour, intensity]. env: reflection strength. dim: reveal backdrop [colour, opacity].
// victorian: wood, leather, brass nailheads, medallion and gold-leaf ornament (see victorian.js).

// Damask wallpaper tile: one motif in the middle and quarter copies in the corners, so tiles form a half-drop lattice.
const motif = `<path d='M70 22C52 46 42 70 70 96C98 70 88 46 70 22Z'/><path d='M70 56C60 62 59 75 70 81C81 75 80 62 70 56Z'/>
<path d='M70 96C45 100 30 120 42 140C50 152 66 146 62 134C58 124 46 128 50 136'/>
<path d='M70 96C95 100 110 120 98 140C90 152 74 146 78 134C82 124 94 128 90 136'/>
<path d='M70 96V158M55 160Q70 148 85 160M58 40Q70 30 82 40'/>`;
const damask = "url(\"data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='180'><g fill='none' stroke='#c9a45c' stroke-opacity='.06' stroke-width='1.2'>` +
  [[0, 0], [-70, -90], [70, -90], [-70, 90], [70, 90]].map(([x, y]) => `<g transform='translate(${x} ${y})'>${motif}</g>`).join("") +
  `</g></svg>`) + "\")";

export const THEMES = {
  neon: {
    font: "Outfit", jp: "Noto Sans JP", weight: 800,
    css: { "--bg-1": "#1a0f3a", "--bg-2": "#07050f", "--glass": "rgba(20,14,40,.62)", "--line": "rgba(255,255,255,.12)", "--text": "#f4f1ff", "--muted": "#a59fc4", "--accent": "#ffcc33", "--accent-2": "#ff3b7f", "--accent-ink": "#1b1030" },
    palette: ["#ff3b5c", "#ff8a1f", "#ffcc33", "#2ed47a", "#18b6d8", "#3a6cff", "#8a4dff", "#e83ecf"],
    trim: 0xf2c14e, body: 0x1c1530, flapper: 0xff2d55, bulb: 0xffd27a, divider: "rgba(255,255,255,.85)",
    key: [0xfff1dd, 2.2], ambient: [0x8877ff, 0.25], env: 0.8, dim: [0x05030c, 0.82],
  },
  club: {
    font: "Playfair Display", jp: "Noto Serif JP", weight: 900,
    css: {
      "--bg-1": "#22392b", "--bg-2": "#050806", "--glass": "rgba(14,20,15,.8)", "--line": "rgba(214,178,110,.22)", "--text": "#f1e4cc", "--muted": "#b09676", "--accent": "#c9a45c", "--accent-2": "#c0473c", "--accent-ink": "#1d1008",
      // lamplight pool, vignette, wallpaper (top layer first)
      "--bg-art": `radial-gradient(ellipse 55% 45% at 38% 30%, rgba(255,170,80,.16), transparent 70%), radial-gradient(ellipse at 45% 45%, transparent 45%, rgba(0,0,0,.7)), ${damask}`,
    },
    palette: ["#5a1a1b", "#1e3a2a", "#dccaa2"], // oxblood, hunter green, cream
    ink: ["#2b140b", "#ecd8a2"],
    trim: 0xc39a55, body: 0xd8b8a0, flapper: 0x7a4322, bulb: 0, divider: "rgba(0,0,0,0)",
    key: [0xffb76e, 2.1], ambient: [0x4a2a14, 0.35], env: 0.45, dim: [0x050806, 0.84], victorian: true,
  },
  studio: {
    font: "Outfit", jp: "Noto Sans JP", weight: 800,
    css: { "--bg-1": "#ffffff", "--bg-2": "#cfd4de", "--glass": "rgba(255,255,255,.72)", "--line": "rgba(20,22,36,.14)", "--text": "#1a1c24", "--muted": "#646a7c", "--accent": "#1a1c24", "--accent-2": "#e5383b", "--accent-ink": "#ffffff" },
    palette: ["#e5383b", "#f4a261", "#e9c46a", "#2a9d8f", "#264653", "#457b9d", "#8338ec", "#ff006e"],
    trim: 0xd8dae2, body: 0xf3f3f6, flapper: 0x1a1c24, bulb: 0xffffff, divider: "rgba(255,255,255,.95)",
    key: [0xffffff, 2.4], ambient: [0xffffff, 0.6], env: 1, dim: [0xf4f5f8, 0.7],
  },
  candy: {
    font: "Outfit", jp: "Noto Sans JP", weight: 900,
    css: { "--bg-1": "#ffe0f1", "--bg-2": "#b9a6ff", "--glass": "rgba(255,255,255,.55)", "--line": "rgba(90,40,140,.18)", "--text": "#3b1d5e", "--muted": "#7a5c99", "--accent": "#ff5fa8", "--accent-2": "#ff3b5c", "--accent-ink": "#ffffff" },
    palette: ["#ff8fc7", "#ffd36e", "#8ee6c9", "#8fc7ff", "#c7a3ff", "#ffad8f"],
    trim: 0xffffff, body: 0xffc4e1, flapper: 0x7b5cff, bulb: 0xfff0fa, divider: "rgba(255,255,255,.95)",
    key: [0xffffff, 2.2], ambient: [0xffd6f0, 0.6], env: 1, dim: [0xfff0f8, 0.65],
  },
};
