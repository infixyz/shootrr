import {
  quarry,
  headland,
  bikeWallLimit,
  halfWidth,
  pit,
  pitLane,
} from "./track.ts";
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
  boostDuration: number;
  impact: number;
  damage: number;
  steering: number;
  pitRequested: boolean;
  pitOrigin: number | null;
  entryLane: number;
  serviceLeft: number;
  serviced: boolean;
  fallTicks: number;
  gripWarningTime: number;
  protectedTicks: number;
  lean: number;
  wheelie: number;
  skid: number;
  finish: number;
  nextLine: number;
  prevS: number;
  prevLane: number;
  prevAngle: number;
  lastLap: number;
  lapStart: number;
  best: number;
};
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
function steeringRange(speed: number, bike: boolean, load: number) {
  const range = 0.49 / (1 + Math.abs(speed) / 62);
  if (!bike) return range;
  // On fast straights, a keypress should change lanes progressively.
  // Blend back to full steering authority as cornering demand builds.
  const straightRange = Math.atan2(6, Math.max(1, Math.abs(speed)));
  return (
    range - Math.max(0, range - straightRange) * (1 - clamp(load / 0.6, 0, 1))
  );
}
// Lateral demand rises with speed squared. Driving the rear wheels takes
// some grip away from cornering, especially during a boost.
function cornerLoad(k: number, v: number, lane: number) {
  return (Math.abs(k) * v * v) / Math.max(0.7, 1 - k * lane) / 62;
}
function cornerGrip(load: number, power: number) {
  const excess = Math.max(0, load * (1 + 0.24 * power) - 0.78);
  return 1 / (1 + 0.85 * excess * excess);
}
function cornerDrift(k: number, load: number, grip: number) {
  return -Math.sign(k) * (0.14 * Math.tanh(load) + 0.8 * (1 - grip));
}
// Convert a rate per simulated second to a probability for one fixed tick.
export function cornerCrashChance(load: number, boosting: boolean) {
  const excess = Math.max(0, load - (boosting ? 0.65 : 0.95));
  const rate = Math.min(0.5, excess * (boosting ? 0.38 : 0.22));
  return -Math.expm1(-rate * dt);
}
function damageFromImpact(car: Car, closingSpeed: number) {
  car.damage = Math.min(
    100,
    car.damage + Math.max(0, closingSpeed - 1.5) ** 1.4 * 0.45,
  );
}
const normalTopSpeed = 65;
function powerCondition(c: Car) {
  const damage = c.damage / 100;
  return 1 - 0.15 * damage - 0.6 * damage ** 3;
}
function limitWreckSpeed(car: Car) {
  if (car.damage >= 100) {
    car.v = Math.min(car.v, normalTopSpeed * 0.25);
    car.boostLeft = 0;
  }
}
// Vary the traits independently so a late braker can still prefer a
// wide line or leave extra passing room. Profiles stay stable across laps.
const riders = Array.from({ length: 20 }, (_, id) => {
  const trait = (stride: number, offset: number) =>
    ((id * stride + offset) % 20) / 19;
  return {
    lane: -2.8 + 5.6 * trait(7, 2),
    apex: 5 + 13 * trait(13, 5),
    cornerForce: 36 + 10 * trait(9, 3),
    braking: 23 + 7 * trait(7, 9),
    clearance: 2.4 + 1.4 * trait(11, 2),
    boostSpeed: 14 + 31 * trait(3, 4),
  };
});
const timingInterval = 25; // metres along cumulative race distance
export class Race {
  private splits: number[][] = [];
  cars: Car[] = [];
  time = 0;
  lights = 3;
  paused = false;
  done = false;
  laps: number;
  bike: boolean;
  course: typeof quarry;
  private readonly riderProfiles = [...riders];
  private random: () => number;
  constructor(lapCount = laps, bike = false, random = Math.random) {
    this.random = random;
    this.bike = bike;
    if (bike) {
      // Deal riding styles without replacement each race, independently of grid position.
      for (let i = this.riderProfiles.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [this.riderProfiles[i], this.riderProfiles[j]] = [this.riderProfiles[j], this.riderProfiles[i]];
      }
    }
    this.course = bike ? headland : quarry;
    this.laps = Number.isFinite(lapCount)
      ? clamp(Math.round(lapCount), 1, 99)
      : laps;
    this.splits = Array.from({ length: 20 }, () => []);
    for (let i = 0; i < 20; i++)
      this.cars.push({
        id: i,
        s: -3 - i * 3.65,
        lane: i % 2 ? 2.8 : -2.8,
        angle: 0,
        v: 0,
        charge: 1,
        boostLeft: 0,
        boostDuration: boostTime,
        impact: 0,
        damage: 0,
        steering: 0,
        pitRequested: false,
        pitOrigin: null,
        entryLane: 0,
        serviceLeft: 0,
        serviced: false,
        fallTicks: 0,
        gripWarningTime: 0,
        protectedTicks: 0,
        lean: 0,
        wheelie: 0,
        skid: 0,
        finish: 0,
        nextLine: 0,
        prevS: -3 - i * 3.65,
        prevLane: i % 2 ? 2.8 : -2.8,
        prevAngle: 0,
        lastLap: 0,
        lapStart: 0,
        best: Infinity,
      });
  }
  gapToLeader(racer: Car, leader: Car): number | undefined {
    if (racer.finish && leader.finish) return racer.finish - leader.finish;
    const times = this.splits[racer.id];
    const leadingTimes = this.splits[leader.id];
    const split = Math.min(times.length, leadingTimes.length) - 1;
    if (split < 0) return undefined;
    return Math.max(0, times[split] - leadingTimes[split]);
  }
  get player() {
    return this.cars[11];
  }
  get order() {
    return [...this.cars].sort((a, b) =>
      a.finish || b.finish
        ? (a.finish || Infinity) - (b.finish || Infinity)
        : b.s - a.s,
    );
  }
  boostUnlocked(c: Car) {
    return !this.bike || c.s >= this.course.length / 2;
  }
  private catchUp(c: Car, leaderDistance: number) {
    if (!this.boostUnlocked(c) || c.damage >= 100 || c.pitOrigin !== null) return 0;
    const extra = Math.max(0, leaderDistance - c.s - 180);
    return extra / (180 + extra);
  }
  ai(c: Car, pace = this.catchUp(c, this.order[0].s)): Drive {
    const { track, length } = this.course;
    const rider = this.bike ? this.riderProfiles[c.id] : undefined;
    const here = track(c.s),
      ahead = track(c.s + Math.max(14, c.v * 0.85));
    // Open the entry, then aim for the inside once the turn develops.
    const apex = track(c.s + (rider?.apex ?? 8)).k;
    const line = clamp(
      apex * 245 - ahead.k * 95 + (rider?.lane ?? 0),
      -5.5,
      5.5,
    );
    const nearby = [];
    let trafficLimit = Infinity;
    for (const rival of this.cars) {
      if (rival === c || rival.finish || rival.fallTicks) continue;
      const gap =
        ((((rival.s - c.s + length / 2) % length) + length) % length) -
        length / 2;
      if (gap < -28 || gap > 95) continue;
      const closing = c.v - rival.v;
      const lateralSpeed = rival.v * Math.sin(rival.angle);
      nearby.push({ gap, closing, lane: rival.lane, lateralSpeed });
      if (gap > 0 && Math.abs(c.lane - rival.lane) < 2.9) {
        const room = Math.max(0, gap - 5.5 - Math.max(0, c.v) * 0.12);
        trafficLimit = Math.min(
          trafficLimit,
          Math.max(0, rival.v) + Math.sqrt(36 * room),
        );
      }
    }
    // Compare reachable lines against projected wheel clearance, including cars
    // alongside and faster traffic behind. Prefer holding the lane in a pack.
    const inPack = nearby.some((other) => Math.abs(other.gap) < 18);
    let target = line,
      lowestCost = Infinity;
    for (const lane of [line, c.lane, -5.8, -2.9, 0, 2.9, 5.8]) {
      let cost =
        Math.abs(lane - line) * 0.42 +
        Math.abs(lane - c.lane) * (inPack ? 0.6 : 0.12);
      for (const other of nearby) {
        for (const t of [0.3, 0.75, 1.3]) {
          const gap = Math.abs(other.gap - other.closing * t);
          if (gap > 14) continue;
          const ownLane = c.lane + (lane - c.lane) * Math.min(1, t / 0.65);
          const side = Math.abs(
            ownLane - other.lane - other.lateralSpeed * Math.min(t, 0.5),
          );
          cost +=
            (Math.max(0, (rider?.clearance ?? 3.9) - side) *
              Math.max(0, 14 - gap)) /
            (1 + t);
        }
      }
      if (cost < lowestCost) {
        lowestCost = cost;
        target = lane;
      }
    }
    // Brake for the tightest upcoming radius at the last safe braking distance.
    let limit = Math.min((rider ? 93 : 81) * (1 + 0.35 * pace), trafficLimit);
    for (const distance of [0, 6, 13, 22, 34, 50, 70, 96]) {
      const k = track(c.s + distance).k;
      limit = Math.min(
        limit,
        Math.sqrt(
          ((rider?.cornerForce ?? 60) * Math.max(0.7, 1 - target * k)) /
            Math.max(0.001, Math.abs(k)) +
            2 * (rider?.braking ?? 32) * distance,
        ),
      );
    }
    const gas = c.v < limit + 0.4;
    const clearStraight =
      !rider ||
      [0.6, 1.3, 2.2].every(
        (t) =>
          Math.abs(track(c.s + t * (c.v + 12)).k) * (c.v + 12) ** 2 <
          rider.cornerForce * 0.76,
      );
    const boost =
      this.boostUnlocked(c) &&
      c.charge > (c.boostLeft > 0 ? 0 : 0.12) &&
      c.v > (rider?.boostSpeed ?? 8) &&
      limit > c.v + 7 &&
      trafficLimit > c.v + 18 &&
      clearStraight;
    const load = cornerLoad(here.k, c.v, c.lane);
    const grip = cornerGrip(load, boost ? 1.5 : Number(gas));
    // Account for roll-in distance: at racing speed the bike is still
    // travelling sideways while a new steering command takes effect.
    const projectedLane = c.lane + (rider ? Math.sin(c.angle) * c.v * 0.25 : 0);
    const desiredAngle = clamp(
      (target - projectedLane) / Math.max(7, c.v * (rider ? 0.5 : 0.36)),
      -0.4,
      0.4,
    );
    return {
      gas,
      brake: c.v > limit + 1.4,
      steer: clamp(
        (desiredAngle - cornerDrift(here.k, load, grip)) /
          (steeringRange(c.v, this.bike, load) * grip * (1 - 0.45 * c.wheelie)),
        -1,
        1,
      ),
      boost,
    };
  }

  step(input: Drive) {
    if (this.done || this.paused) return;
    if (this.lights > 0) {
      this.lights = Math.max(0, this.lights - dt);
      return;
    }
    const { track, length } = this.course;
    // Snapshot cumulative distance before any racer moves in this tick.
    const leader = this.order[0];
    const leaderDistance = leader.s;
    this.time += dt;
    for (const c of this.cars) {
      c.prevS = c.s;
      c.prevLane = c.lane;
      c.prevAngle = c.angle;
      if (c.finish) continue;
      if (c.fallTicks) {
        if (--c.fallTicks === 0) {
          const lanes = [0, -2.8, 2.8, -5.6, 5.6];
          const clear = (lane: number) =>
            this.cars.every(
              (other) =>
                other === c ||
                other.finish ||
                other.fallTicks ||
                Math.abs(
                  ((((other.s - c.s) % length) + 1.5 * length) % length) -
                    length / 2,
                ) > 8 ||
                Math.abs(other.lane - lane) > 1.4,
            );
          c.lane = lanes.find(clear) ?? 0;
          c.prevLane = c.lane;
          c.angle = c.prevAngle = c.steering = c.lean = 0;
          c.protectedTicks = 75;
        }
        continue;
      }
      c.protectedTicks = Math.max(0, c.protectedTicks - 1);
      const limp = c.damage >= 100;
      if (limp) c.boostLeft = 0;
      if (!this.bike && c !== this.player && c.damage >= 48)
        c.pitRequested = true;
      if (c.pitOrigin !== null && c.serviceLeft > 0) {
        const used = Math.min(dt, c.serviceLeft);
        c.damage *= 1 - used / c.serviceLeft;
        c.serviceLeft -= used;
        continue;
      }
      const pace = this.catchUp(c, leaderDistance);
      const cmd = c === this.player ? input : this.ai(c, pace),
        p = track(c.s);
      c.skid = Math.max(0, c.skid - dt);
      c.impact = Math.max(0, c.impact - dt);
      const permitted =
        this.boostUnlocked(c) &&
        (c !== leader || c.boostLeft > 0) &&
        c.pitOrigin === null &&
        !limp &&
        !cmd.brake &&
        c.v >= 0;
      const held = permitted && cmd.boost;
      const boosting = held && c.charge > 0;
      if (boosting) {
        c.boostDuration = boostTime * (1 + 2.5 * pace);
        c.charge = Math.max(0, c.charge - dt / c.boostDuration);
      } else if (!held && c !== leader) {
        c.charge = Math.min(1, c.charge + dt / recharge);
      }
      c.boostLeft = boosting ? c.charge * c.boostDuration : 0;
      if (this.bike) {
        c.wheelie += ((boosting ? 1 : 0) - c.wheelie) * (1 - Math.exp(-8 * dt));
        const leanTarget = clamp(
          Math.atan(
            (p.k * c.v * c.v + cmd.steer * Math.min(c.v, 32) * 0.5) / 22,
          ),
          -0.99,
          0.99,
        );
        c.lean += (leanTarget - c.lean) * (1 - Math.exp(-5 * dt));
      }
      const drafting =
        this.bike &&
        this.cars.some((other) => {
          if (
            other === c ||
            other.finish ||
            other.fallTicks ||
            Math.abs(other.lane - c.lane) > 1.25
          )
            return false;
          const gap = (((other.s - c.s) % length) + length) % length;
          return gap > 2.6 && gap < 18;
        });
      const load = cornerLoad(p.k, c.v, c.lane);
      if (c.pitOrigin === null && !c.protectedTicks && !c.skid && c.v > 0) {
        if (this.bike) {
          const overloaded = load > (boosting ? 1.05 : 1.28) && !cmd.brake;
          c.gripWarningTime = overloaded ? c.gripWarningTime + dt : 0;
        }
        const chance = !this.bike || c.gripWarningTime >= 0.75
          ? cornerCrashChance(load, boosting)
          : 0;
        if (chance > 0 && this.random() < chance) {
          if (this.bike) {
            this.fall(c);
            continue;
          }
          c.skid = 1.1;
          c.angle -= Math.sign(p.k) * 0.32;
          c.v *= 0.78;
          c.boostLeft = 0;
        }
      }
      const power = cmd.brake ? 0 : boosting ? 1.5 : Number(cmd.gas);
      const balance = this.bike
        ? Math.min(1, Math.abs(Math.atan((p.k * c.v * c.v) / 22) - c.lean))
        : 0;
      const grip =
        cornerGrip(load, power) * (1 - 0.24 * balance * Math.min(1, load));
      const traction = 1 / (1 + 0.23 * load * load);
      const condition = powerCondition(c);
      const speedLimit =
        (this.bike ? (boosting ? 93 : 78) : boosting ? 81 : normalTopSpeed) *
        condition * (1 + 0.35 * pace);
      if (c.pitOrigin === null) {
        const reverse =
          !this.bike && c === this.player && cmd.brake && !cmd.gas && c.v <= 0;
        const drive = reverse
          ? -6 * condition
          : ((cmd.gas ? (this.bike ? 22 : 17) : 0) +
              (boosting && !cmd.brake ? 15 : 0)) *
              condition *
              traction * (1 + 0.8 * pace) -
            (cmd.brake && c.v > 0 ? 33 : 0);
        const grade = drive !== 0 || c.v !== 0 ? 4 * p.slope : 0;
        const powered = c.v + (drive - grade) * dt;
        const drag =
          (1.2 +
            (this.bike ? (drafting ? 0.00245 : 0.003) : 0.0035) * c.v * c.v) *
          dt;
        const signed =
          Math.sign(powered) * Math.max(0, Math.abs(powered) - drag);
        c.v = clamp(
          signed,
          reverse || c.v < 0 ? -8 : 0,
          limp ? speedLimit : Math.max(speedLimit, c.v - 8 * dt),
        );
      }
      const last = c.s;
      if (c.pitOrigin !== null) {
        // Assisted transit through the marked lane, with a stop in the service box.

        c.v += clamp(Math.min(pit.speed, speedLimit) - c.v, -38 * dt, 42 * dt);
        c.s += c.v * dt;
        if (!c.serviced && c.s >= c.pitOrigin + pit.box) {
          c.s = c.pitOrigin + pit.box;
          c.v = 0;
          c.serviced = true;
          c.serviceLeft = pit.setupTime + c.damage * pit.secondsPerDamage;
        }
        const nextLane = pitLane(c.s - c.pitOrigin, c.entryLane);
        c.angle = Math.atan2(nextLane - c.lane, Math.max(0.01, c.s - last));
        c.lane = nextLane;
        if (c.s - c.pitOrigin >= pit.exit) {
          c.pitOrigin = null;
          c.pitRequested = false;
        }
      } else {
        const response = this.bike && cmd.steer !== 0 ? 4.7 : 7.5;
        c.steering += (cmd.steer - c.steering) * (1 - Math.exp(-response * dt));
        const desired =
          c.steering *
            steeringRange(c.v, this.bike, load) *
            grip *
            (1 - 0.45 * c.wheelie) +
          cornerDrift(p.k, load, grip);
        c.angle +=
          (desired - c.angle) * (1 - Math.exp(-(c.skid > 0 ? 2 : 8) * dt));
        c.lane += Math.sin(c.angle) * c.v * dt;
        const wallLimit = this.bike ? bikeWallLimit : halfWidth + 0.65;
        if (Math.abs(c.lane) > wallLimit) {
          c.lane = Math.sign(c.lane) * wallLimit;
          if (this.bike) {
            this.fall(c);
            continue;
          }
          const normalSpeed = Math.abs(c.v * Math.sin(c.angle));
          if (c.impact <= 0) {
            damageFromImpact(c, normalSpeed);
            limitWreckSpeed(c);
            if (normalSpeed > 10) c.skid = 0.85;
            c.v *= 1 - Math.min(0.48, Math.abs(c.angle) * 0.8);
          }
          c.angle *= 0.35;
          c.impact = 0.32;
        }
        if (Math.abs(c.lane) > halfWidth - 0.7)
          c.v =
            Math.sign(c.v) *
            Math.max(
              0,
              Math.abs(c.v) - (4 + 22 * Math.min(1, Math.abs(c.angle))) * dt,
            );
        c.s += (Math.cos(c.angle) * c.v * dt) / Math.max(0.7, 1 - c.lane * p.k);
        const line = Math.ceil((last - pit.entry) / length) * length;
        if (!this.bike && c.pitRequested && c.s >= line + pit.entry) {
          c.pitOrigin = line;
          c.entryLane = c.lane;
          c.serviced = false;
          c.boostLeft = 0;
        }
      }
      if (
        Math.floor(c.s / length) > Math.floor(last / length) &&
        c.s >= c.nextLine
      ) {
        if (last >= 0) {
          c.lastLap = this.time - c.lapStart;
          c.best = Math.min(c.best, c.lastLap);
        }
        c.nextLine = (Math.floor(c.s / length) + 1) * length;
        c.lapStart = this.time;
      }
      const finishLine = this.laps * length;
      const times = this.splits[c.id];
      for (let mark = times.length * timingInterval;
        mark <= Math.min(c.s, finishLine) && c.s > last;
        mark += timingInterval) {
        const fraction = clamp((mark - last) / (c.s - last), 0, 1);
        times.push(this.time - (1 - fraction) * dt);
      }
      if (c.s >= finishLine) {
        const fraction = clamp(
          (finishLine - last) / Math.max(0.000001, c.s - last),
          0,
          1,
        );
        c.finish = this.time - (1 - fraction) * dt;
      }
    }
    for (let i = 0; i < 20; i++)
      for (let j = i + 1; j < 20; j++) this.contact(this.cars[i], this.cars[j]);
    this.done = this.cars.every((c) => c.finish > 0);
  }
  private fall(c: Car) {
    if (c.protectedTicks) return;
    c.fallTicks = 180;
    c.gripWarningTime = 0;
    c.v = c.wheelie = c.boostLeft = 0;
    c.impact = 0.3;
  }
  contact(a: Car, b: Car) {
    const { length } = this.course;
    if (a.finish || b.finish || a.pitOrigin !== null || b.pitOrigin !== null)
      return;
    const ds =
        ((((b.s - a.s + length / 2) % length) + length) % length) - length / 2,
      dl = b.lane - a.lane;
    const lateral = (this.bike ? 0.94 : 1.98) - Math.abs(dl),
      longitudinal = (this.bike ? 2.55 : 4.45) - Math.abs(ds);
    if (lateral <= 0 || longitudinal <= 0) return;
    if (this.bike) {
      if (
        !a.fallTicks &&
        !b.fallTicks &&
        !a.protectedTicks &&
        !b.protectedTicks
      ) {
        this.fall(a);
        this.fall(b);
      }
      return;
    }
    const fresh = !a.impact && !b.impact;
    if (longitudinal < lateral) {
      const front = ds >= 0 ? b : a,
        rear = front === b ? a : b;
      rear.s -= longitudinal + 0.01;
      const diff = Math.max(0, rear.v - front.v);
      if (fresh) {
        damageFromImpact(rear, diff);
        damageFromImpact(front, diff * 0.82);
      }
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
        const normalSpeed = Math.max(
          0,
          dir * (a.v * Math.sin(a.angle) - b.v * Math.sin(b.angle)),
        );
        damageFromImpact(a, normalSpeed);
        damageFromImpact(b, normalSpeed);
        a.angle -= dir * 0.07;
        b.angle += dir * 0.07;
        a.v *= 0.95;
        b.v *= 0.95;
      }
    }
    limitWreckSpeed(a);
    limitWreckSpeed(b);
    a.impact = b.impact = 0.25;
  }
}
