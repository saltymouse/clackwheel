// Planar model: the wheel turns about z at the origin; a spring-loaded flapper hangs from a pivot above the
// rim and collides with the pegs (circles) through stiff penalty contacts. No scripted easing: where it stops falls out of the sim.
export const R_PEG = 2.05, PIVOT_Y = 2.45, FLAP_LEN = 0.55, PEG_R = 0.045, FLAP_R = 0.03;
export const MAX_ITEMS = 60; // above this the pegs crowd the hanging flapper
const I_WHEEL = 8, FLAP_MAX = 1.25, B_VISC = 0.3, B_COUL = 4; // bearing friction does most braking, so spin length barely depends on wedge count
const I_FLAP = 0.003, K_FLAP = 3.5, C_FLAP = 0.05, F_FLAP = 0.006, K_CONTACT = 4000, C_CONTACT = 6;
const K_GRAB = 4000, C_GRAB = 150; // hand-on-wheel spring: stiff enough to follow the pointer, soft enough to feel the pegs
export const SPINS = { light: [4, 6], medium: [8, 11], strong: [13, 17] }; // starting speed ranges, rad/s
const TAU = Math.PI * 2;

export function createSim(n) {
  return { n, theta: 0, omega: 0, phi: 0, phiDot: 0, grab: null, contact: new Uint8Array(n) };
}

export const tip = (s) => [FLAP_LEN * Math.sin(s.phi), PIVOT_Y - FLAP_LEN * Math.cos(s.phi)];

// Advances the sim by dt; pushes the closing speed of each new peg strike into `hits` (for click sounds).
export function step(s, dt, hits) {
  const seg = TAU / s.n;
  const [dx, ty] = tip(s), dy = ty - PIVOT_Y;
  let tw = 0, tf = 0;
  const base = Math.round((Math.PI / 2 - s.theta) / seg);
  for (let k = base - 2; k <= base + 2; k++) {
    const a = s.theta + k * seg, px = R_PEG * Math.cos(a), py = R_PEG * Math.sin(a);
    const t = Math.min(1, Math.max(0, (px * dx + (py - PIVOT_Y) * dy) / (FLAP_LEN * FLAP_LEN)));
    const cx = t * dx, cy = PIVOT_Y + t * dy;
    let nx = px - cx, ny = py - cy;
    const d = Math.hypot(nx, ny), pen = PEG_R + FLAP_R - d, i = ((k % s.n) + s.n) % s.n;
    if (pen <= 0 || d === 0) { s.contact[i] = 0; continue; }
    nx /= d; ny /= d;
    const vn = (-s.omega * py + s.phiDot * (cy - PIVOT_Y)) * nx + (s.omega * px - s.phiDot * cx) * ny;
    const f = Math.max(0, K_CONTACT * pen - C_CONTACT * vn);
    if (!s.contact[i]) { s.contact[i] = 1; hits?.push(Math.abs(vn)); }
    tw += f * (px * ny - py * nx);
    tf -= f * (cx * ny - (cy - PIVOT_Y) * nx);
  }
  tw -= B_VISC * s.omega + B_COUL * Math.tanh(s.omega / 0.05);
  if (s.grab !== null) tw += K_GRAB * (s.grab - s.theta) - C_GRAB * s.omega; // s.grab: pointer's target angle
  tf -= K_FLAP * s.phi + C_FLAP * s.phiDot + F_FLAP * Math.tanh(s.phiDot / 0.3);
  s.omega += (tw / I_WHEEL) * dt; s.theta += s.omega * dt;
  s.phiDot += (tf / I_FLAP) * dt; s.phi += s.phiDot * dt;
  if (Math.abs(s.phi) > FLAP_MAX) { s.phi = Math.sign(s.phi) * FLAP_MAX; s.phiDot *= -0.3; }
}

// Wedge k spans local angles [k*seg, (k+1)*seg]; the winner is whichever sits under the flapper tip.
export function winner(s) {
  const [x, y] = tip(s);
  const a = (((Math.atan2(y, x) - s.theta) % TAU) + TAU) % TAU;
  return Math.floor(a / (TAU / s.n)) % s.n;
}

export const settled = (s) => s.grab === null && Math.abs(s.omega) < 0.02 && Math.abs(s.phiDot) < 0.05 && Math.abs(s.phi) < 0.1;
