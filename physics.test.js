import { test, expect } from "bun:test";
import { createSim, step, winner, settled, SPINS } from "./physics.js";

const DT = 1 / 2000;

// Each spin starts from wedge `start` under the flapper, as the page does (it starts where the last spin ended).
function spin(n, omega, start = 0) {
  const s = createSim(n);
  s.theta = Math.PI / 2 - ((start + 0.5) * 2 * Math.PI) / n;
  s.omega = omega;
  let t = 0, still = 0, clicks = [];
  while (still < 0.4 && t < 60) {
    step(s, DT, clicks);
    t += DT;
    still = settled(s) ? still + DT : 0;
  }
  return { s, t, clicks: clicks.length };
}

// Average spin length per strength, in seconds: light is a short nudge, strong a long show.
const LIMITS = { light: [2, 9], medium: [5, 14], strong: [8, 20] };

for (const [name, [lo, hi]] of Object.entries(SPINS)) {
  for (const n of [2, 5, 12, 30, 60]) {
    test(`${name}, ${n} wedges: sane length, flapper hangs free, every wedge reachable`, () => {
      const counts = new Array(n).fill(0), times = [];
      for (let i = 0; i < 60; i++) {
        const { s, t, clicks } = spin(n, -(lo + (((i * 37) % 60) / 60) * (hi - lo)), i % n); // deterministic spread of speeds
        times.push(t);
        expect(clicks).toBeGreaterThan(n); // pegs actually hit the flapper
        expect(Math.abs(s.phi)).toBeLessThan(0.1); // not propped on a peg
        counts[winner(s)]++;
      }
      const avg = times.reduce((a, b) => a + b) / times.length;
      console.log(name.padEnd(6), String(n).padStart(2), "avg", avg.toFixed(1), "s, range", Math.min(...times).toFixed(1), "-", Math.max(...times).toFixed(1));
      expect(avg).toBeGreaterThan(LIMITS[name][0]);
      expect(avg).toBeLessThan(LIMITS[name][1]);
      if (n <= 12) expect(counts.every((c) => c > 0)).toBe(true);
    });
  }
}

test("grabbing drags the wheel along and releasing flings it", () => {
  const s = createSim(12);
  for (let i = 0; i < 1000; i++) { s.grab = -i * 0.005; step(s, DT); } // pointer sweeps at 10 rad/s
  expect(Math.abs(s.theta - s.grab)).toBeLessThan(0.6);
  s.grab = null;
  expect(s.omega).toBeLessThan(-5);
  let t = 0;
  while (!settled(s) && t < 60) { step(s, DT); t += DT; }
  expect(t).toBeLessThan(30);
});
