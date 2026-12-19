import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createSim, step, winner, settled, SPINS, R_PEG, PIVOT_Y, FLAP_LEN, PEG_R, MAX_ITEMS } from "./physics.js";
import { fresh, toQuery, fromQuery, fromStored } from "./state.js";
import { THEMES } from "./themes.js";
import { STRINGS, detectLang, translatePage } from "./i18n.js";
import { makeFinishes } from "./finishes.js";
import { woodTexture, leatherBump, medallionTexture, spindleGeometry, drawOrnament } from "./victorian.js";

const DT = 1 / 2000, TAU = Math.PI * 2;
const FACE_R = 2.2, RIM_R = 2.28, FACE_Z = 0.152, FLAP_Z = 0.32;
const REVEAL_D = 6; // how far from the camera the winning wedge lands
const LOOK_AT = new THREE.Vector3(0, 0.1, 0);
const free = { w: 1, h: 1 }; // share of the window the panel leaves for the wheel
const STORE_KEY = "clackwheel";
const FINISHES = ["solid", "holo", "sparkle"], FIN_ICON = { solid: "●", holo: "◈", sparkle: "✦" };
const $ = (s) => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);

// ---------- state ----------
let state = fromQuery(location.search) ?? fromStored(safeGet()) ?? fresh(detectLang());
if (!Object.hasOwn(THEMES, state.theme)) state.theme = "neon";
let t = STRINGS[state.lang || detectLang()];
let theme = THEMES[state.theme];
let shown = []; // the items currently on the wheel (non-empty rows, last valid set)

// falls back to the pre-rename key so saves made before the Clackwheel rename survive
function safeGet() { try { return localStorage.getItem(STORE_KEY) ?? localStorage.getItem("wheel-spinner"); } catch { return null; } }
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
  history.replaceState(null, "", toQuery(state));
}

// Adjacent auto-coloured wedges never match, including the last wrapping round to the first.
const autoColor = (k, n) => {
  const p = theme.palette;
  return p[k === n - 1 && k % p.length === 0 ? 1 : k % p.length];
};
const colorOf = (k) => shown[k].color || autoColor(k, shown.length);
const inkOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [dark, light] = theme.ink || ["#1b1030", "#ffffff"];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170 ? dark : light;
};

// ---------- renderer / scene ----------
const canvas = $("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
scene.add(camera); // the reveal backdrop hangs off the camera
const CAM_DIR = new THREE.Vector3(0.2, 0.09, 1).normalize(); // slight angle so the pegs and depth read as 3D
const key = new THREE.DirectionalLight(0xffffff, 2);
key.position.set(-3, 5, 7);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 20 });
key.shadow.bias = -0.0005;
const ambient = new THREE.AmbientLight();
scene.add(key, ambient);

const trim = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.25 });
const body = new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.5 });
const accent = new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
const mesh = (geo, mat) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const canvasTex = (size, draw) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// Stand: a pillar (or, Victorian, a turned spindle) behind the wheel with an arm over the top holding the flapper.
const pillarH = PIVOT_Y + 6;
const pillar = mesh(new THREE.BoxGeometry(0.36, pillarH, 0.2), body).translateY(PIVOT_Y + 0.25 - pillarH / 2).translateZ(-0.45);
const spindle = mesh(spindleGeometry(PIVOT_Y + 0.25), body).translateZ(-0.45);
scene.add(
  pillar, spindle,
  mesh(new THREE.BoxGeometry(0.22, 0.14, 0.95), body).translateY(PIVOT_Y + 0.18).translateZ(-0.05),
  mesh(new THREE.BoxGeometry(0.2, 0.26, 0.05), trim).translateY(PIVOT_Y + 0.05).translateZ(FLAP_Z - 0.06),
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9).rotateX(Math.PI / 2), trim).translateY(PIVOT_Y),
);

// Flapper: tapered pointer that pivots at its top (group origin).
const flapShape = new THREE.Shape();
flapShape.moveTo(0.09, 0);
flapShape.absarc(0, 0, 0.09, 0, Math.PI, false);
flapShape.lineTo(-0.022, -FLAP_LEN);
flapShape.lineTo(0.022, -FLAP_LEN);
flapShape.closePath();
const flapGeo = new THREE.ExtrudeGeometry(flapShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 });
flapGeo.translate(0, 0, -0.025);
const flapper = new THREE.Group();
flapper.position.set(0, PIVOT_Y, FLAP_Z);
flapper.add(mesh(flapGeo, accent), mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 24).rotateX(Math.PI / 2), trim));
scene.add(flapper);

// Wheel: everything that turns. Wedge k spans local angles [k*seg, (k+1)*seg], matching physics.js.
const wheel = new THREE.Group();
scene.add(wheel);
wheel.add(
  mesh(new THREE.CylinderGeometry(RIM_R, RIM_R, 0.3, 128).rotateX(Math.PI / 2), body),
  mesh(new THREE.TorusGeometry(RIM_R, 0.08, 24, 180), trim).translateZ(0.15),
  mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 64).rotateX(Math.PI / 2), trim).translateZ(FACE_Z + 0.08),
);
const hubBall = mesh(new THREE.SphereGeometry(0.2, 32, 16), accent).translateZ(FACE_Z + 0.16);
const medallionMat = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.32 });
const medallion = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 64).rotateX(Math.PI / 2), medallionMat).translateZ(FACE_Z + 0.17);
wheel.add(hubBall, medallion);

const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0 });
const bulbs = Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * TAU, m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 8), bulbMat.clone());
  m.position.set(RIM_R * Math.cos(a), RIM_R * Math.sin(a), 0.23);
  wheel.add(m);
  return m;
});

const pegs = new THREE.Group();
wheel.add(pegs);
const pegGeo = new THREE.CylinderGeometry(PEG_R, PEG_R, 0.26, 16).rotateX(Math.PI / 2);

// ---------- wedge face + finishes ----------
const faceCanvas = document.createElement("canvas");
faceCanvas.width = faceCanvas.height = 2048;
const faceTex = new THREE.CanvasTexture(faceCanvas);
faceTex.colorSpace = THREE.SRGBColorSpace;
faceTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

const faceMats = makeFinishes(faceTex);

function drawFace() {
  const g = faceCanvas.getContext("2d"), r = faceCanvas.width / 2, n = shown.length, seg = TAU / n;
  g.setTransform(1, 0, 0, 1, r, r);
  g.clearRect(-r, -r, 2 * r, 2 * r);
  // Canvas y points down and the texture is flipped, so canvas angle -a lands at world angle a.
  shown.forEach((_, k) => {
    g.fillStyle = colorOf(k);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -(k + 1) * seg, -k * seg); g.closePath(); g.fill();
  });
  const shade = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  shade.addColorStop(0, "rgba(255,255,255,.14)");
  shade.addColorStop(1, "rgba(0,0,0,.28)");
  g.fillStyle = shade;
  g.fillRect(-r, -r, 2 * r, 2 * r);
  if (theme.victorian) drawOrnament(g, r, n, seg);
  else {
    g.strokeStyle = theme.divider;
    g.lineWidth = 6;
    for (let k = 0; k < n; k++) {
      g.beginPath(); g.moveTo(0, 0); g.lineTo(r * Math.cos(k * seg), -r * Math.sin(k * seg)); g.stroke();
    }
  }
  const outer = r * 0.86, maxW = outer - r * 0.3;
  const maxH = Math.min(130, 2 * Math.sin(Math.min(seg, Math.PI) / 2) * r * 0.6 * 0.75);
  g.textAlign = "right";
  g.textBaseline = "middle";
  shown.forEach(({ text }, k) => {
    let size = maxH, label = text.trim();
    const font = () => (g.font = `${theme.weight} ${size}px "${theme.font}", "${theme.jp}", system-ui, sans-serif`);
    font();
    while (g.measureText(label).width > maxW && size > 30) { size -= 2; font(); }
    while (g.measureText(label).width > maxW && label.length > 1) label = label.slice(0, -2) + "…";
    g.save();
    g.rotate(-(k + 0.5) * seg);
    g.fillStyle = inkOn(colorOf(k));
    g.shadowColor = "rgba(0,0,0,.35)";
    g.shadowBlur = 10;
    g.shadowOffsetY = 3;
    g.fillText(label, outer, 0);
    g.restore();
  });
  faceTex.needsUpdate = true;
}

// Each wedge is its own thin slab so the winner can lift off the wheel. Caps reuse the face texture by
// mapping position to the full circle's UVs; the sides take the trim material.
const wedgeGroup = new THREE.Group();
wheel.add(wedgeGroup);
let wedges = [];
function buildWedges() {
  wedges.forEach((w) => w.geometry.dispose());
  wedgeGroup.clear();
  const n = shown.length, seg = TAU / n;
  wedges = shown.map((it, k) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.absarc(0, 0, FACE_R, k * seg, (k + 1) * seg, false);
    sh.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: Math.max(4, Math.ceil(128 / n)) });
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / (2 * FACE_R) + 0.5, pos.getY(i) / (2 * FACE_R) + 0.5);
    geo.translate(0, 0, FACE_Z - 0.03);
    const m = mesh(geo, [faceMats[it.finish] || faceMats.solid, trim]);
    wedgeGroup.add(m);
    return m;
  });
  pegs.clear();
  for (let k = 0; k < n; k++) {
    pegs.add(mesh(pegGeo, trim).translateX(R_PEG * Math.cos(k * seg)).translateY(R_PEG * Math.sin(k * seg)).translateZ(FACE_Z + 0.13));
  }
}

// ---------- themes ----------
let club; // Victorian textures, made on first use
function applyTheme() {
  theme = THEMES[state.theme];
  const v = !!theme.victorian;
  if (v) club ??= { wood: woodTexture(), leather: leatherBump(), medal: medallionTexture() };
  document.documentElement.style.cssText = ""; // drop the previous theme's tokens (e.g. --bg-art)
  for (const [k, val] of Object.entries(theme.css)) document.documentElement.style.setProperty(k, val);
  trim.color.set(theme.trim);
  // Victorian: mahogany body and spindle, saddle-leather flapper, brass nailheads, engraved medallion, matte wedges.
  Object.assign(body, { map: v ? club.wood : null, metalness: v ? 0.05 : 0.5, roughness: v ? 0.42 : 0.5 });
  Object.assign(accent, v
    ? { bumpMap: club.leather, bumpScale: 2.5, roughness: 0.72, clearcoat: 0.12, clearcoatRoughness: 0.5 }
    : { bumpMap: null, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  medallionMat.map = medallionMat.bumpMap = v ? club.medal : null;
  [body, accent, medallionMat].forEach((m) => (m.needsUpdate = true));
  body.color.set(theme.body);
  accent.color.set(theme.flapper);
  faceMats.solid.roughness = v ? 0.78 : 0.42;
  pillar.visible = hubBall.visible = !v;
  spindle.visible = medallion.visible = v;
  bulbs.forEach((b) => {
    Object.assign(b.material, v ? { metalness: 1, roughness: 0.3, emissiveIntensity: 0 } : { metalness: 0, roughness: 1 });
    b.material.color.set(v ? theme.trim : 0xfff4d0);
    b.material.emissive.set(theme.bulb);
    b.scale.set(v ? 1.25 : 1, v ? 1.25 : 1, v ? 0.55 : 1); // domed nailheads
  });
  key.color.set(theme.key[0]); key.intensity = theme.key[1];
  ambient.color.set(theme.ambient[0]); ambient.intensity = theme.ambient[1];
  scene.environmentIntensity = theme.env;
  dim.material.color.set(theme.dim[0]);
  rays.material.blending = theme.dim[0] < 0x808080 ? THREE.AdditiveBlending : THREE.NormalBlending;
  rays.material.needsUpdate = true;
  drawFace();
  redrawWhenFontsLoad();
}

// Canvas text doesn't wait for web fonts; Japanese faces load per glyph subset, so ask for the actual text.
function redrawWhenFontsLoad() {
  const text = shown.map((it) => it.text).join("");
  Promise.all([theme.font, theme.jp].map((f) => document.fonts.load(`${theme.weight} 100px "${f}"`, text || "a")))
    .then(drawFace, () => {});
}

// ---------- physics ----------
let sim = createSim(2);

function rebuild() {
  const next = state.items.filter((it) => it.text.trim());
  const ok = next.length >= 2 && next.length <= MAX_ITEMS;
  $("#count").textContent = ok ? t.count(next.length) : t.countBad(2, MAX_ITEMS, next.length);
  $("#count").classList.toggle("bad", !ok);
  if (!ok) return;
  shown = next;
  if (sim.n !== shown.length) {
    const theta = sim.theta;
    sim = createSim(shown.length);
    sim.theta = theta;
  }
  drawFace();
  buildWedges();
  redrawWhenFontsLoad();
}

// ---------- sound (synthesised, so there are no files to ship) ----------
let ac, noise;
function ensureAudio() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  noise = ac.createBuffer(1, ac.sampleRate * 0.03, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
}
function click(speed) {
  if (!ac) return;
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noise;
  // Victorian: a leather flapper gives a deep, muted thwack instead of a plastic click.
  const v = theme.victorian;
  src.playbackRate.value = (v ? 0.5 : 0.85) + Math.random() * 0.3;
  f.type = "bandpass"; f.frequency.value = v ? 420 + speed * 10 : 1800 + speed * 40; f.Q.value = v ? 0.8 : 1.5;
  g.gain.value = Math.min(1, (v ? 0.25 : 0.12) + speed / 25);
  src.connect(f).connect(g).connect(ac.destination);
  src.start();
}
function fanfare() {
  if (!ac) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09;
    o.type = "triangle"; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + (i === 3 ? 1.2 : 0.4));
    o.connect(g).connect(ac.destination);
    o.start(t); o.stop(t + 1.3);
  });
}

// ---------- spin ----------
let spinning = false, stillFor = 0;
const editor = $("#editor"), spinBtns = [...document.querySelectorAll("[data-spin]")];
const setBusy = (b) => { editor.disabled = b; spinBtns.forEach((x) => (x.disabled = b)); };

function spin(strength = "medium") {
  if (spinning || shown.length < 2) return;
  ensureAudio();
  hideReveal();
  const [lo, hi] = SPINS[strength];
  sim.omega = -rand(lo, hi); // clockwise, like the show
  spinning = true;
  stillFor = 0;
  setBusy(true);
}

// ---------- drag to fling ----------
let drag = null;
const wheelOnScreen = () => {
  const c = new THREE.Vector3().project(camera), e = new THREE.Vector3(RIM_R, 0, 0).project(camera);
  const px = (v) => [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  const [cx, cy] = px(c), [ex, ey] = px(e);
  return { cx, cy, r: Math.hypot(ex - cx, ey - cy) };
};
const pointerAngle = (e) => Math.atan2(-(e.clientY - drag.cy), e.clientX - drag.cx);
const overWheel = (e) => {
  const w = wheelOnScreen();
  return Math.hypot(e.clientX - w.cx, e.clientY - w.cy) < w.r ? w : null;
};

canvas.addEventListener("pointerdown", (e) => {
  const w = state.fling && !reveal && shown.length >= 2 && overWheel(e);
  if (!w) return;
  ensureAudio();
  canvas.setPointerCapture(e.pointerId);
  drag = w;
  drag.a = pointerAngle(e);
  sim.grab = sim.theta;
  spinning = false;
  setBusy(true);
  canvas.style.cursor = "grabbing";
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag) {
    canvas.style.cursor = state.fling && !reveal && overWheel(e) ? "grab" : "";
    return;
  }
  if (Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < drag.r * 0.15) return; // angle is jittery near the hub
  const a = pointerAngle(e);
  sim.grab += Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a));
  drag.a = a;
});
const release = () => {
  if (!drag) return;
  drag = null;
  sim.grab = null;
  sim.omega = Math.max(-25, Math.min(25, sim.omega));
  spinning = Math.abs(sim.omega) > 2.5; // a gentle nudge isn't a spin
  stillFor = 0;
  setBusy(spinning);
  canvas.style.cursor = "grab";
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

// ---------- reveal: the winning wedge lifts off and flies to the centre ----------
const dim = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
dim.position.z = -(REVEAL_D + 2);
const rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  transparent: true, opacity: 0, depthWrite: false,
  map: canvasTex(1024, (g, s) => {
    g.translate(s / 2, s / 2);
    g.fillStyle = "#fff";
    for (let i = 0; i < 18; i++) {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s / 2, (i * TAU) / 18, ((i + 0.4) * TAU) / 18); g.fill();
    }
    g.globalCompositeOperation = "destination-in";
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, s / 2);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fade;
    g.fillRect(-s / 2, -s / 2, s, s);
  }),
}));
camera.add(dim, rays);

let reveal = null;
const easeOut = (p) => 1 - (1 - p) ** 3;
const Z = new THREE.Vector3(0, 0, 1), hover = new THREE.Quaternion(), spinZ = new THREE.Quaternion(), tilt = new THREE.Euler();
const easeBack = (p) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;

function finish() {
  spinning = false;
  setBusy(false);
  const k = winner(sim), m = wedges[k], n = shown.length, seg = TAU / n, mid = (k + 0.5) * seg;
  scene.attach(m); // keeps its world transform; it now moves independently of the wheel

  // Target: wedge faces the camera with its text running left to right, text centred on screen.
  const q1 = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -mid));
  // Centre on the wheel, i.e. the space the panel leaves free, and size to that space.
  const T = camera.position.clone().addScaledVector(LOOK_AT.clone().sub(camera.position).normalize(), REVEAL_D);
  const vh = 2 * REVEAL_D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * free.h, vw = vh * camera.aspect * free.w / free.h;
  const s1 = Math.min((0.8 * vw) / FACE_R, (0.7 * vh) / (2 * FACE_R * Math.sin(Math.min(seg, Math.PI) / 2)));
  const anchor = new THREE.Vector3(0.58 * FACE_R * Math.cos(mid), 0.58 * FACE_R * Math.sin(mid), FACE_Z);
  const p1 = T.clone().sub(anchor.multiplyScalar(s1).applyQuaternion(q1));
  reveal = { k, m, mid, t0: performance.now(), p0: m.position.clone(), q0: m.quaternion.clone(), p1, q1, s1 };

  const Tc = camera.worldToLocal(T.clone()).multiplyScalar((REVEAL_D + 1) / REVEAL_D);
  rays.position.set(Tc.x, Tc.y, -(REVEAL_D + 1));
  rays.scale.setScalar(vh * 2.4);
  rays.material.color.set(colorOf(k));

  $("#winner").textContent = `: ${shown[k].text}`;
  $("#reveal").classList.add("show");
  fanfare();
  confetti();
}

function hideReveal() {
  if (!reveal) return;
  const { m, k } = reveal;
  reveal = null;
  $("#reveal").classList.remove("show");
  wedgeGroup.add(m);
  m.position.set(0, 0, 0);
  m.quaternion.identity();
  m.scale.setScalar(1);
  if (state.removeWinner && shown.length > 2) {
    state.items.splice(state.items.indexOf(shown[k]), 1);
    save();
    renderRows();
    rebuild();
  }
}
$("#reveal").addEventListener("click", hideReveal);

function animateReveal(now) {
  const show = reveal ? 1 : 0;
  dim.material.opacity += (show * theme.dim[1] - dim.material.opacity) * 0.1;
  rays.material.opacity += (show * 0.5 - rays.material.opacity) * 0.05;
  rays.rotation.z = now / 9000;
  if (!reveal) return;
  const { m, mid, p0, q0, p1, q1, s1 } = reveal, p = Math.min(1, (now - reveal.t0) / 1300);
  m.position.lerpVectors(p0, p1, easeOut(p));
  m.position.z += Math.sin(Math.PI * Math.min(1, p * 1.4)) * 1.2; // lifts toward the viewer before settling
  m.quaternion.slerpQuaternions(q0, q1, easeOut(p));
  // Once landed, tilt it gently like a card in hand so holo and glitter catch the light. Tilting about the
  // wedge's own centre line keeps its name in place.
  const t = now / 1000, w = easeOut(p);
  hover.setFromEuler(tilt.set(Math.sin(t * 1.1) * 0.14 * w, Math.sin(t * 0.8) * 0.08 * w, 0));
  m.quaternion.multiply(spinZ.setFromAxisAngle(Z, mid)).multiply(hover).multiply(spinZ.invert());
  m.scale.setScalar(1 + (s1 - 1) * easeBack(p));
}

function confetti() {
  const c = $("#confetti"), g = c.getContext("2d"), mine = reveal, { cx, cy } = wheelOnScreen();
  c.width = innerWidth; c.height = innerHeight;
  const parts = Array.from({ length: 200 }, () => ({
    x: cx, y: cy, vx: rand(-13, 13), vy: -rand(4, 26),
    r: rand(0, TAU), vr: rand(-0.2, 0.2), s: rand(6, 15), c: theme.palette[(Math.random() * theme.palette.length) | 0],
  }));
  const t0 = performance.now();
  (function tick() {
    g.clearRect(0, 0, c.width, c.height);
    if (reveal !== mine || performance.now() - t0 > 5000) return;
    for (const p of parts) {
      p.vy += 0.45; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      g.fillRect(-p.s / 2, -p.s / 4, p.s, (p.s / 2) * Math.abs(Math.cos(p.r * 2)) + 1);
      g.restore();
    }
    requestAnimationFrame(tick);
  })();
}

// ---------- item editor ----------
const rowsEl = $("#rows");
function renderRows(focus) {
  rowsEl.replaceChildren(...state.items.map((it, i) => {
    const row = document.createElement("div");
    row.className = "row";
    row.dataset.i = i;
    const k = shown.indexOf(it);
    row.innerHTML = `<input type="color" class="sw">
      <input class="txt" maxlength="80">
      <button class="icon fin" title="Finish"></button>
      <button class="icon del">✕</button>`;
    row.querySelector(".sw").ariaLabel = t.color;
    row.querySelector(".txt").ariaLabel = t.item(i + 1);
    row.querySelector(".del").title = row.querySelector(".del").ariaLabel = t.remove;
    row.querySelector(".sw").value = it.color || (k >= 0 ? colorOf(k) : "#888888");
    row.querySelector(".txt").value = it.text;
    const fin = row.querySelector(".fin");
    fin.dataset.finish = it.finish || "solid";
    fin.textContent = FIN_ICON[fin.dataset.finish];
    fin.title = t.finish(t.finishes[fin.dataset.finish]);
    return row;
  }));
  if (focus != null) rowsEl.children[focus]?.querySelector(".txt").focus();
}
const changed = (rows = false, focus) => {
  save();
  rebuild();
  if (rows) renderRows(focus);
};
const rowIndex = (el) => +el.closest(".row").dataset.i;

rowsEl.addEventListener("input", (e) => {
  const it = state.items[rowIndex(e.target)];
  if (e.target.classList.contains("txt")) it.text = e.target.value;
  else it.color = e.target.value;
  changed();
});
rowsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const i = rowIndex(btn), it = state.items[i];
  if (btn.classList.contains("del")) state.items.splice(i, 1);
  else {
    const next = FINISHES[(FINISHES.indexOf(it.finish || "solid") + 1) % FINISHES.length];
    if (next === "solid") delete it.finish; else it.finish = next;
  }
  changed(true);
});
rowsEl.addEventListener("keydown", (e) => {
  if (!e.target.classList.contains("txt")) return;
  const i = rowIndex(e.target);
  if (e.key === "Enter") {
    e.preventDefault();
    state.items.splice(i + 1, 0, { text: "" });
    changed(true, i + 1);
  } else if (e.key === "Backspace" && !e.target.value && state.items.length > 1) {
    e.preventDefault();
    state.items.splice(i, 1);
    changed(true, Math.max(0, i - 1));
  }
});
rowsEl.addEventListener("paste", (e) => {
  const lines = e.clipboardData.getData("text").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (lines.length < 2 || !e.target.classList.contains("txt")) return;
  e.preventDefault(); // a pasted list becomes one row per line
  const i = rowIndex(e.target), cur = state.items[i];
  const add = lines.map((text) => ({ text }));
  if (!cur.text.trim()) state.items.splice(i, 1, ...add); else state.items.splice(i + 1, 0, ...add);
  changed(true);
});
$("#add").addEventListener("click", () => {
  state.items.push({ text: "" });
  changed(true, state.items.length - 1);
});

// ---------- settings ----------
const themeSel = $("#theme");
const langSel = $("#lang");
const syncSettings = () => {
  t = STRINGS[state.lang || detectLang()];
  document.documentElement.lang = langSel.value = state.lang || detectLang();
  translatePage(t);
  themeSel.replaceChildren(...Object.keys(THEMES).map((id) => new Option(t.themes[id], id)));
  themeSel.value = state.theme;
  $("#removeWinner").checked = state.removeWinner;
  $("#fling").checked = state.fling;
};
themeSel.addEventListener("change", () => { state.theme = themeSel.value; save(); applyTheme(); renderRows(); });
langSel.addEventListener("change", () => {
  state.lang = langSel.value;
  save();
  syncSettings();
  renderRows();
  rebuild(); // count text
});
$("#removeWinner").addEventListener("change", (e) => { state.removeWinner = e.target.checked; save(); });
$("#fling").addEventListener("change", (e) => { state.fling = e.target.checked; save(); });
$("#resetColors").addEventListener("click", () => {
  state.items.forEach((it) => delete it.color);
  changed(true);
});
$("#share").addEventListener("click", async (e) => {
  try { await navigator.clipboard.writeText(location.href); e.target.textContent = t.copied; }
  catch { e.target.textContent = t.copyFailed; }
  setTimeout(() => (e.target.textContent = t.copyLink), 1600);
});
$("#reset").addEventListener("click", () => {
  if (!confirm(t.resetConfirm)) return;
  hideReveal();
  state = { ...fresh(state.lang || detectLang()), lang: state.lang }; // keep the chosen language
  save();
  syncSettings();
  applyTheme();
  rebuild();
  renderRows();
});

// ---------- panel / present / keys ----------
// Phones, tablets and short screens get the editor as a drawer over the wheel, closed by default.
const drawerMQ = matchMedia("(max-width: 900px), (max-height: 560px)");
const setDrawer = () => {
  document.body.classList.toggle("drawer", drawerMQ.matches);
  document.body.classList.toggle("clean", drawerMQ.matches);
  resize();
};
drawerMQ.addEventListener("change", setDrawer);
const panelOpen = () => !document.body.classList.contains("clean");
const togglePanel = () => {
  document.body.classList.remove("present");
  document.body.classList.toggle("clean");
  resize();
  if (panelOpen() && drawerMQ.matches) $("#close").focus({ preventScroll: true });
};
$("#close").addEventListener("click", togglePanel);
$("#scrim").addEventListener("click", togglePanel);
const present = () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  document.body.classList.add("clean", "present");
  document.documentElement.requestFullscreen?.().catch(() => {});
  resize();
};
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && document.body.classList.contains("present")) {
    document.body.classList.remove("present");
    document.body.classList.toggle("clean", drawerMQ.matches);
    resize();
  }
});
$("#toggle").addEventListener("click", togglePanel);
$("#present").addEventListener("click", present);
$("#present").hidden = !document.fullscreenEnabled; // iPhone Safari: Present would only close the drawer
spinBtns.forEach((b) => b.addEventListener("click", () => spin(b.dataset.spin)));
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, select, textarea")) return;
  const strength = { Space: "medium", Digit1: "light", Digit2: "medium", Digit3: "strong" }[e.code];
  if (strength) {
    e.preventDefault();
    if (reveal && e.code === "Space") hideReveal(); else spin(strength);
  } else if (e.code === "Escape") reveal ? hideReveal() : panelOpen() && drawerMQ.matches && togglePanel();
  else if (e.code === "KeyH") togglePanel();
  else if (e.code === "KeyF") present();
});

// Fit the wheel into whatever space the panel leaves, and centre it there.
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  // Only the desktop sidebar takes room; the drawer covers the wheel. offsetLeft ignores the slide transform.
  const docked = panelOpen() && !drawerMQ.matches;
  const side = docked ? w - $("#panel").offsetLeft : 0;
  const below = 90; // keeps the spin buttons off the wheel
  const fw = w - side, fh = h - below;
  camera.aspect = w / h;
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  // Half-extents to keep in view: the flapper and stand make the wheel taller than it is wide.
  const fit = Math.max(2.9 / fh, 2.5 / fw) * h;
  camera.position.copy(CAM_DIR).multiplyScalar(fit / Math.tan(halfFov));
  camera.lookAt(LOOK_AT);
  free.w = fw / w; free.h = fh / h;
  $("#caption").style.right = `${side}px`;
  camera.setViewOffset(w, h, side / 2, below / 2, w, h);
  camera.updateMatrixWorld();
  $("#spins").style.left = `${fw / 2}px`;
}
addEventListener("resize", resize);

// ---------- loop ----------
let last = performance.now(), acc = 0;
renderer.setAnimationLoop((now) => {
  const frameDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  acc += frameDt;
  const hits = [];
  while (acc >= DT) { step(sim, DT, hits); acc -= DT; }
  hits.slice(0, 3).forEach(click);
  if (spinning && (stillFor = settled(sim) ? stillFor + frameDt : 0) > 0.5) finish();

  wheel.rotation.z = sim.theta;
  flapper.rotation.z = sim.phi;
  const t = now / 1000;
  if (!theme.victorian) bulbs.forEach((b, i) => {
    b.material.emissiveIntensity = reveal ? (Math.floor(t * 6) % 2 ? 3 : 0.3)
      : spinning || drag ? ((i + Math.floor(t * 12)) % 3 === 0 ? 3 : 0.4)
      : 0.6 + 0.9 * (0.5 + 0.5 * Math.sin(t * 2.5 - i * 0.6));
  });
  animateReveal(now);
  renderer.render(scene, camera);
});

// ---------- start ----------
syncSettings();
setDrawer();
rebuild();
applyTheme();
renderRows();
save();
// Rest a random wedge under the flapper: the first spin is as fair as later ones, which start where the last stopped.
sim.theta = Math.PI / 2 - (((Math.random() * sim.n) | 0) + rand(0.2, 0.8)) * (TAU / sim.n);
