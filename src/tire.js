// Tyre model: combined-slip friction with a Pacejka-style curve and per-surface grip.
// All surface numbers are in one table so the tuning panel can edit them live.

// wet: 0 dry .. 1 pouring; scaled per surface by wl below. gk (rally game only, 15 Nov, Ats OK'd it): the tyre-choice grip multiplier per
// surface name, set every frame by main.js from weather.js (tyre x surface x weather); null = 1 everywhere (the open-world game: unchanged)
export const WEATHER = { wet: 0, gk: null };
export const SURF_PARAMS = [
  // mu: peak grip, kp: slip ratio at peak, ap: tan(slip angle) at peak,
  // C: curve shape (higher = sharper peak and bigger drop after it),
  // crr: rolling resistance, rough: bumpiness in metres
  { name: 'Tarmac', wl: 0.3, mu: 1.15, kp: 0.12, ap: 0.14, C: 1.45, crr: 0.013, rough: 0.004 },
  // (2 Dec, step 45, Ats: 'very slippery, spins, no grip off the road') C on the loose surfaces 1.35 / 1.32 / 1.3 -> 1.1 / 1.1 / 1.05: a
  // gravel tyre past its peak now keeps 97 % of its grip instead of 85 % (gravel and grass rolling under a sliding tyre), so a slide stays
  // a slide and does not snap into a spin; the peak grip is the same. The open-world game keeps the old values (main.js, SURF_C_OLD).
  { name: 'Gravel', wl: 0.14, mu: 0.8, kp: 0.2, ap: 0.24, C: 1.1, crr: 0.03, rough: 0.035 },
  { name: 'Dirt', wl: 0.2, mu: 0.72, kp: 0.22, ap: 0.26, C: 1.1, crr: 0.04, rough: 0.03 },
  { name: 'Grass', wl: 0.18, mu: 0.58, kp: 0.3, ap: 0.32, C: 1.05, crr: 0.075, rough: 0.04 },
  { name: 'Mud', wl: 0.08, mu: 0.4, kp: 0.4, ap: 0.4, C: 1.3, crr: 0.13, rough: 0.025 },
];

export const SURF_C_OLD = [1.45, 1.35, 1.32, 1.3, 1.3]; // (the curve shapes up to step 44, by surface)
export const SLIP_EPS = 2.0; // m/s, keeps slip finite near standstill
const N_REF = 2900; // typical wheel load, for load sensitivity

export const tireOut = { fx: 0, fy: 0, s: 0 };

// vx, vy: ground velocity of the contact patch in the wheel frame (x forward, y right)
// wr: wheel surface speed (angular speed * radius). Result goes to tireOut.
export function tireForce(S, N, vx, vy, wr, gripScale) {
  if (N <= 0) { tireOut.fx = 0; tireOut.fy = 0; tireOut.s = 0; return tireOut; }
  const D = Math.max(Math.abs(vx), SLIP_EPS);
  const nx = ((wr - vx) / D) / S.kp;
  const ny = (vy / D) / S.ap;
  const s = Math.hypot(nx, ny);
  tireOut.s = s;
  if (s < 1e-7) { tireOut.fx = 0; tireOut.fy = 0; return tireOut; }
  const B = Math.tan(Math.PI / (2 * S.C));
  const shape = Math.sin(S.C * Math.atan(B * s));
  // grip falls a little as load rises (stiffer wheels carry more, but give less per newton)
  const loadSens = Math.max(0.6, 1 - 0.1 * (N / N_REF - 1));
  const f = S.mu * (1 - WEATHER.wet * (S.wl || 0)) * gripScale * loadSens * N * shape * (WEATHER.gk ? WEATHER.gk[S.name] : 1);
  tireOut.fx = (f * nx) / s;
  tireOut.fy = (-f * ny) / s;
  return tireOut;
}
