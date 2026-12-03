import { track, length, halfWidth } from "./track.ts";
export const dt = 1 / 60,
  laps = 3,
  boostTime = 2.4,
  recharge = 11;
export type Drive = {
  gas: boolean;
  brake: boolean;
  steer: number;
  boost: boolean;
};
export type Car = {
  id: number;
  s: number;
  lane: number;
  angle: number;
  v: number;
  charge: number;
  boostLeft: number;
  impact: number;
  skid: number;
  finish: number;
  lastLap: number;
  lapStart: number;
  best: number;
};
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
export class Race {
  cars: Car[] = [];
  time = 0;
  lights = 3;
  paused = false;
  done = false;
  constructor() {
    for (let i = 0; i < 20; i++)
      this.cars.push({
        id: i,
        s: -3 - i * 3.65,
        lane: i % 2 ? 2.8 : -2.8,
        angle: 0,
        v: 0,
        charge: 1,
        boostLeft: 0,
        impact: 0,
        skid: 0,
        finish: 0,
        lastLap: 0,
        lapStart: 0,
        best: Infinity,
      });
  }
  get player() {
    return this.cars[11];
  }
  get order() {
    return [...this.cars].sort((a, b) =>
      a.finish && b.finish ? a.finish - b.finish : b.s - a.s,
    );
  }
  ai(c: Car): Drive {
    const here = track(c.s),
      ahead = track(c.s + Math.max(14, c.v * 0.85));
    const bend = Math.abs(ahead.k) > Math.abs(here.k) ? ahead.k : here.k;
    let target = clamp(bend * 110, -3, 3) + Math.sin(c.s * 0.016 + c.id) * 1.1;
    let brakeForCar = false;
    for (const rival of this.cars) {
      if (rival === c || rival.finish) continue;
      const gap = (((rival.s - c.s) % length) + length) % length;
      if (gap < 14 && Math.abs(c.lane - rival.lane) < 3) {
        target =
          rival.lane +
          (rival.lane > 1 ? -1 : rival.lane < -1 ? 1 : c.id % 2 ? 1 : -1) * 3.2;
        brakeForCar = gap < 6 && c.v > rival.v + 3;
        break;
      }
    }
    target = clamp(target, -5.4, 5.4);
    const limit =
      Math.min(65, Math.sqrt(19 / Math.max(0.001, Math.abs(bend)))) *
      (0.95 + 0.05 * Math.sin(c.id * 12.7));
    return {
      gas: c.v < limit + 1,
      brake: c.v > limit + 2 || brakeForCar,
      steer: clamp(
        (here.k * c.v + (target - c.lane) * 0.12 - c.angle * 2.7) / 1.05,
        -1,
        1,
      ),
      boost: c.v > 28 && Math.abs(ahead.k) < 0.005 && Math.abs(here.k) < 0.005,
    };
  }
  step(input: Drive) {
    if (this.done || this.paused) return;
    if (this.lights > 0) {
      this.lights = Math.max(0, this.lights - dt);
      return;
    }
    this.time += dt;
    for (const c of this.cars) {
      if (c.finish) continue;
      const cmd = c === this.player ? input : this.ai(c),
        p = track(c.s);
      c.skid = Math.max(0, c.skid - dt);
      c.impact = Math.max(0, c.impact - dt);
      if (cmd.boost && c.charge >= 1 && c.boostLeft === 0) {
        c.boostLeft = boostTime;
        c.charge = 0;
      }
      const boosting = c.boostLeft > 0;
      if (boosting) c.boostLeft = Math.max(0, c.boostLeft - dt);
      else c.charge = Math.min(1, c.charge + dt / recharge);
      const speedLimit = boosting ? 81 : 65;
      c.v = clamp(
        c.v +
          dt *
            ((cmd.gas ? 17 : 0) +
              (boosting ? 15 : 0) -
              (cmd.brake ? 33 : 0) -
              1.2 -
              0.0035 * c.v * c.v -
              4 * p.slope),
        0,
        Math.max(speedLimit, c.v - 8 * dt),
      );
      const rate = Math.min(1, c.v / 7) * 1.05;
      c.angle = clamp(
        c.angle +
          dt *
            (cmd.steer * rate * (c.skid > 0 ? 0.35 : 1) -
              p.k * c.v -
              c.angle * 1.8),
        -0.74,
        0.74,
      );
      c.lane += Math.sin(c.angle) * c.v * dt;
      if (Math.abs(c.lane) > halfWidth + 0.65) {
        c.lane = Math.sign(c.lane) * (halfWidth + 0.65);
        if (c.impact <= 0) {
          if (c.v * Math.abs(Math.sin(c.angle)) > 10) c.skid = 0.85;
          c.v *= 1 - Math.min(0.48, Math.abs(c.angle) * 0.8);
        }
        c.angle *= -0.35;
        c.impact = 0.32;
      }
      if (Math.abs(c.lane) > halfWidth - 0.7) c.v = Math.max(0, c.v - 5 * dt);
      const last = c.s;
      c.s += (Math.cos(c.angle) * c.v * dt) / Math.max(0.7, 1 - c.lane * p.k);
      if (Math.floor(c.s / length) > Math.floor(last / length)) {
        if (last >= 0) {
          c.lastLap = this.time - c.lapStart;
          c.best = Math.min(c.best, c.lastLap);
        }
        c.lapStart = this.time;
        if (c.s >= laps * length) c.finish = this.time;
      }
    }
    for (let i = 0; i < 20; i++)
      for (let j = i + 1; j < 20; j++) this.contact(this.cars[i], this.cars[j]);
    this.done = this.player.finish > 0;
  }
  contact(a: Car, b: Car) {
    if (a.finish || b.finish) return;
    const ds = ((b.s - a.s + length * 4.5) % length) - length / 2,
      dl = b.lane - a.lane;
    const lateral = 1.98 - Math.abs(dl),
      longitudinal = 4.45 - Math.abs(ds);
    if (lateral <= 0 || longitudinal <= 0) return;
    const fresh = !a.impact && !b.impact;
    if (longitudinal < lateral) {
      const front = ds >= 0 ? b : a,
        rear = front === b ? a : b;
      rear.s -= longitudinal + 0.01;
      const diff = Math.max(0, rear.v - front.v);
      if (fresh && diff > 12) {
        rear.skid = 0.8;
        front.skid = 0.45;
        rear.angle += dl >= 0 ? -0.18 : 0.18;
      }
      rear.v = Math.max(0, rear.v - diff * 0.75 - (fresh ? 1 : 0));
      front.v += diff * 0.2;
    } else {
      const dir = dl >= 0 ? 1 : -1;
      a.lane = clamp(
        a.lane - dir * (lateral + 0.01) * 0.5,
        -halfWidth - 0.65,
        halfWidth + 0.65,
      );
      b.lane = clamp(
        b.lane + dir * (lateral + 0.01) * 0.5,
        -halfWidth - 0.65,
        halfWidth + 0.65,
      );
      if (fresh) {
        a.angle -= dir * 0.07;
        b.angle += dir * 0.07;
        a.v *= 0.95;
        b.v *= 0.95;
      }
    }
    a.impact = b.impact = 0.25;
  }
}
