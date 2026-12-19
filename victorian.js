import * as THREE from "three";

// Gentleman's Club materials and ornament, all drawn procedurally so there are no image files to ship.
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Mahogany: wavy grain lines whose frequencies are whole cycles across the width, so it wraps a cylinder seamlessly.
export const woodTexture = () => canvasTexture(1024, 512, (g, w, h) => {
  g.fillStyle = "#5b2816";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = rand(0, h), amp = rand(2, 12), cycles = 1 + ((Math.random() * 4) | 0), ph = rand(0, TAU);
    g.strokeStyle = Math.random() < 0.6 ? `rgba(28,8,3,${rand(0.06, 0.3)})` : `rgba(150,72,36,${rand(0.05, 0.2)})`;
    g.lineWidth = rand(0.6, 3.5);
    g.beginPath();
    for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin((x / w) * TAU * cycles + ph) * amp);
    g.stroke();
  }
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(20,5,2,${rand(0.05, 0.25)})`;
    g.fillRect(rand(0, w), rand(0, h), rand(1, 4), 1);
  }
});

// Pebbled leather grain, used as a bump map.
export const leatherBump = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = "#808080";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const v = (Math.random() * 90 + 80) | 0;
    g.fillStyle = `rgba(${v},${v},${v},.55)`;
    g.beginPath();
    g.arc(rand(0, w), rand(0, h), rand(1.5, 4.5), 0, TAU);
    g.fill();
  }
}, false);

// Engraved brass medallion: beaded border, guilloché rosette, an eight-point star.
export const medallionTexture = () => canvasTexture(1024, 1024, (g, s) => {
  const R = s / 2;
  g.translate(R, R);
  const brass = g.createRadialGradient(-R * 0.3, -R * 0.3, 0, 0, 0, R);
  brass.addColorStop(0, "#f1d79c");
  brass.addColorStop(1, "#9a7234");
  g.fillStyle = brass;
  g.fillRect(-R, -R, s, s);
  g.strokeStyle = "rgba(70,40,10,.6)";
  for (const [rr, lw] of [[0.97, 6], [0.9, 3], [0.62, 4], [0.57, 2]]) {
    g.lineWidth = lw;
    g.beginPath(); g.arc(0, 0, R * rr, 0, TAU); g.stroke();
  }
  g.fillStyle = "rgba(70,40,10,.55)";
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    g.beginPath(); g.arc(Math.cos(a) * R * 0.935, Math.sin(a) * R * 0.935, R * 0.018, 0, TAU); g.fill();
  }
  g.lineWidth = 1.6;
  g.strokeStyle = "rgba(70,40,10,.35)";
  for (let i = 0; i < 60; i++) {
    g.save(); g.rotate((i / 60) * TAU);
    g.beginPath(); g.ellipse(R * 0.3, 0, R * 0.28, R * 0.09, 0, 0, TAU); g.stroke();
    g.restore();
  }
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU - Math.PI / 2, rr = i % 2 ? R * 0.11 : R * 0.27;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = "#f6e2ae";
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = "rgba(70,40,10,.7)";
  g.stroke();
});

// A turned-wood spindle (radius, height) for the stand, from the floor to the flapper arm at `top`.
export function spindleGeometry(top) {
  const p = [[0, -6], [0.36, -6], [0.36, -4.3], [0.28, -4.2], [0.28, -4.0], [0.2, -3.9], [0.26, -3.65], [0.3, -3.35],
    [0.27, -3.05], [0.19, -2.8], [0.14, -2.62], [0.2, -2.5], [0.2, -2.4], [0.13, -2.3], [0.12, top - 0.2],
    [0.17, top - 0.1], [0.17, top], [0, top]];
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 48);
}

// A symmetric pair of C-scrolls with a diamond tip, pointing along +x, centred on the origin.
function flourish(g, s) {
  g.beginPath();
  for (const side of [1, -1]) {
    g.moveTo(-s, 0);
    g.bezierCurveTo(-s * 0.4, side * s * 0.95, s * 0.55, side * s * 0.95, s * 0.5, side * s * 0.38);
    g.bezierCurveTo(s * 0.45, side * s * 0.05, s * 0.08, side * s * 0.12, s * 0.2, side * s * 0.4);
  }
  g.stroke();
  g.beginPath();
  g.moveTo(s * 0.62, 0); g.lineTo(s * 0.95, s * 0.14); g.lineTo(s * 1.3, 0); g.lineTo(s * 0.95, -s * 0.14);
  g.closePath();
  g.fill();
  g.beginPath(); g.arc(-s * 1.1, 0, s * 0.1, 0, TAU); g.fill();
}

// Face ornament: aged-lacquer speckle, gold-leaf double pinstripes ending in flourishes, gold borders.
// Canvas angle -a is world angle a (see drawFace), so divider k sits at canvas angle -k*seg.
export function drawOrnament(g, r, n, seg) {
  for (let i = 0; i < 9000; i++) {
    const a = rand(0, TAU), d = Math.sqrt(Math.random()) * r;
    g.fillStyle = Math.random() < 0.7 ? `rgba(0,0,0,${rand(0.03, 0.09)})` : `rgba(255,236,190,${rand(0.02, 0.06)})`;
    g.fillRect(Math.cos(a) * d, Math.sin(a) * d, rand(1, 3), rand(1, 3));
  }
  const gold = g.createLinearGradient(-r, -r, r, r);
  gold.addColorStop(0, "#f0d58f");
  gold.addColorStop(0.5, "#b88a3e");
  gold.addColorStop(1, "#e6c27a");
  g.strokeStyle = g.fillStyle = gold;
  g.lineCap = "round";
  const size = Math.min(r * 0.075, Math.sin(Math.min(seg, Math.PI) / 2) * r * 0.88 * 0.55);
  for (let k = 0; k < n; k++) {
    g.save();
    g.rotate(-k * seg);
    g.lineWidth = 3;
    for (const off of [-6, 6]) { g.beginPath(); g.moveTo(r * 0.3, off); g.lineTo(r * 0.94 - size * 2.4, off); g.stroke(); }
    g.translate(r * 0.94 - size * 1.3, 0);
    g.lineWidth = 3.5;
    flourish(g, size);
    g.restore();
  }
  for (const [rr, lw] of [[0.975, 7], [0.95, 2.5], [0.27, 4]]) {
    g.lineWidth = lw;
    g.beginPath(); g.arc(0, 0, r * rr, 0, TAU); g.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    g.beginPath(); g.arc(Math.cos(a) * r * 0.295, Math.sin(a) * r * 0.295, 4, 0, TAU); g.fill();
  }
}
