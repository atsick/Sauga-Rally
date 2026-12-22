// (step 116, 23 Dec) CAR CHARACTERS: the five other rally cars each drive a little differently; the Nitsubishi is the car as it always was (no
// entry here: nothing is touched, the same line to the digit). car.js stays as it is: only while a physics step runs are a few of its values
// scaled (x) or shifted (awdFront, +), then put back exactly, so the Car setup, its standard values and the records never see it.
// Balanced with a scripted driver over all 12 stages (test/carchar116.test.mjs): each car is within about 1 % of the Nitsubishi over a rally.
const soft = (k) => ({ kF: k, kR: k, arbF: k, arbR: k, cBump: k, cReb: k });
export const CHARS = {
  cubN: { text: 'Light and quick to turn, short on power', x: { mass: 0.86, engineScale: 0.86, inertiaYaw: 0.78, steerRate: 1.15, finalDrive: 1.05, ...soft(0.86) }, awd: 0.1 },
  sapphireN: { text: 'Calm and planted, soft over bumps', x: { mass: 1.03, engineScale: 1.03, inertiaYaw: 1.08, ...soft(0.95) }, awd: 0 },
  trioN: { text: 'Nimble, short gears, a little less power', x: { mass: 0.96, engineScale: 0.95, inertiaYaw: 0.9, steerRate: 1.06, finalDrive: 1.06, ...soft(0.97) }, awd: 0 },
  solarN: { text: 'The most power, long gears, a heavy nose', x: { mass: 1.05, engineScale: 1.1, inertiaYaw: 0.96, finalDrive: 0.95, ...soft(1.05) }, awd: 0.06 },
  savannaN: { text: 'Rear-biased: the tail steps out on the throttle', x: { mass: 1.0, engineScale: 1.02, inertiaYaw: 1.04 }, awd: -0.14 },
};
export function stepWith(car, ch, dt, keys) { // car.step with the character's values
  if (!ch) { car.step(dt, keys); return; }
  const P = car.P, old = {}; for (const k in ch.x) { old[k] = P[k]; P[k] *= ch.x[k]; }
  const a = P.awdFront, f = P.awdFrontFast; if (ch.awd) { P.awdFront = a + ch.awd; if (typeof f === 'number') P.awdFrontFast = f + ch.awd; }
  try { car.step(dt, keys); } finally { for (const k in old) P[k] = old[k]; P.awdFront = a; P.awdFrontFast = f; }
}
