import test from "node:test";
import assert from "node:assert/strict";
import {
  Race as RaceModel,
  cornerCrashChance,
  boostTime,
  recharge,
  dt,
  laps,
} from "../src/race/model.ts";
import { length, track } from "../src/race/track.ts";
class Race extends RaceModel {
  constructor(lapCount = laps, bike = false) {
    let seed = 1381;
    super(
      lapCount,
      bike,
      () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    );
  }
}
const coast = { gas: false, brake: false, steer: 0, boost: false };
test("all 20 racers start on the same boost, countdown and pause stop movement", () => {
  const r = new Race();
  assert.equal(r.cars.length, 20);
  assert.ok(r.cars.every((c) => c.charge === 1 && c.v === 0));
  const initial = r.player.s;
  r.step({ ...coast, gas: true });
  assert.equal(r.player.s, initial);
  r.lights = 0;
  r.paused = true;
  r.step({ ...coast, gas: true });
  assert.equal(r.time, 0);
});
test("partial boost drains only while held, recharges on release and resumes", () => {
  for (const bike of [false, true])
    for (const bot of [false, true]) {
      const r = new Race(2, bike);
      r.lights = 0;
      const c = bot ? r.cars[1] : r.player;
      let held = true;
      r.ai = () => ({ ...coast, boost: held });
      c.s = (bike ? r.course.length : 0) + 100;
      r.cars[0].s = c.s + 200;
      c.charge = 0.4;
      r.step({ ...coast, boost: held });
      assert.ok(c.charge < 0.4 && c.boostLeft > 0);
      const left = c.charge;
      held = false;
      r.step(coast);
      assert.equal(c.boostLeft, 0);
      assert.equal(c.charge, left + dt / recharge);
      held = true;
      r.step({ ...coast, boost: true });
      assert.ok(c.boostLeft > 0 && c.charge < 0.4);
      c.charge = 0;
      r.step({ ...coast, boost: true });
      assert.equal(c.charge, 0);
    }
});
test("wheel contact separates cars, high-speed rear impacts and barrier crashes scrub speed", () => {
  const r = new Race(),
    [a, b] = r.cars;
  Object.assign(a, { s: 0, v: 38, lane: 0 });
  Object.assign(b, { s: 0, v: 38, lane: 1.6 });
  r.contact(a, b);
  assert.ok(b.lane - a.lane >= 1.98 && a.v < 38);
  Object.assign(a, { s: length - 4, v: 58, lane: 0, impact: 0 });
  Object.assign(b, { s: 0, v: 18, lane: 0, impact: 0 });
  r.contact(a, b);
  assert.ok(a.v < 38 && a.skid > 0 && b.v > 18);
  r.lights = 0;
  Object.assign(r.player, { s: 60, lane: 9, angle: 0.6, v: 55 });
  r.step(coast);
  assert.ok(r.player.v < 50 && r.player.skid > 0);
});
test("a full AI-driven player race reaches a stable three-lap result", () => {
  const r = new Race();
  for (let i = 0; i < 60 * 300 && !r.done; i++) r.step(r.ai(r.player));
  assert.ok(r.done);
  assert.ok(r.order[0].s >= length * laps);
  assert.ok(Number.isFinite(r.player.best));
  assert.equal(new Set(r.order.map((c) => c.id)).size, 20);
  const time = r.time;
  r.step(coast);
  assert.equal(r.time, time);
  assert.ok(
    Math.hypot(track(0).x - track(length).x, track(0).z - track(length).z) <
      0.001,
  );
  console.log(
    "Full-grid finish in",
    r.time.toFixed(2),
    "seconds; track length",
    length.toFixed(0),
    "m",
  );
});
test("a requested pit visit stops in the marked box, repairs and rejoins", () => {
  for (const damage of [15, 85, 100]) {
    const race = new Race(2);
    race.lights = 0;
    Object.assign(race.player, {
      s: length - 108.1,
      lane: 2,
      damage,
      pitRequested: true,
      v: 40,
    });
    const car = race.player;
    for (let i = 0; i < 600 && !car.serviceLeft; i++) race.step(coast);
    assert.equal(car.lane, 13);
    assert.equal(car.s, length - 32);
    assert.equal(car.v, 0);
    assert.equal(car.serviceLeft, 0.4 + damage * 0.018);
    race.paused = true;
    race.step(coast);
    assert.equal(car.serviceLeft, 0.4 + damage * 0.018);
    race.paused = false;
    for (let i = 0; i < 1500 && car.pitOrigin !== null; i++) race.step(coast);
    assert.equal(car.damage, 0);
    assert.equal(car.pitOrigin, null);
    assert.ok(car.s > length && car.s < 2 * length);
    assert.equal(car.pitRequested, false);
    assert.equal(race.done, false);
  }
});
test("impact damage scales with closing speed and the selected lap sets the finish", () => {
  const hit = (delta: number) => {
    const r = new Race(1);
    const [rear, front] = r.cars;
    Object.assign(rear, { lane: 0, s: 200, v: 20 + delta });
    Object.assign(front, { lane: 0, s: 204, v: 20 });
    r.contact(rear, front);
    return rear.damage;
  };
  assert.equal(hit(0), 0);
  assert.ok(hit(30) > hit(8) && hit(8) > 0);
  const race = new Race(1);
  race.lights = 0;
  Object.assign(race.player, { s: length - 0.1, v: 40 });
  race.step(coast);
  assert.ok(race.player.finish > 0);
  assert.equal(race.done, false);
});
test("corner curvature changes gradually over the entire circuit", () => {
  for (let s = 0; s < length; s += 0.25)
    assert.ok(Math.abs(track(s + 1).k - track(s).k) < 0.011);
});
test("holding brake stops and reverses, then throttle drives forward again", () => {
  const race = new Race();
  race.lights = 0;
  Object.assign(race.player, { s: 50, v: 12 });
  for (let i = 0; i < 120; i++) race.step({ ...coast, brake: true });
  assert.ok(race.player.v < -4 && race.player.s < 50);
  for (let i = 0; i < 90; i++) race.step({ ...coast, gas: true });
  assert.ok(race.player.v > 0);
});
test("fully damaged players and bots stay in the race under a 25% speed cap", () => {
  for (const player of [true, false]) {
    const race = new Race();
    const car = player ? race.player : race.cars[2];
    Object.assign(car, {
      s: 100,
      lane: 0,
      damage: 95,
      v: 50,
      pitRequested: true,
    });
    Object.assign(race.cars[0], { s: 104, lane: 0, v: 15 });
    race.contact(car, race.cars[0]);
    race.lights = 0;
    race.step(coast);
    assert.equal(car.damage, 100);
    assert.ok(car.v > 0 && car.v <= 65 / 4);
    assert.equal(car.pitRequested, true);
    assert.equal(race.done, false);
  }
});
test("players and bots incur the same progressive acceleration penalty from damage", () => {
  for (const id of [0, 11]) {
    const gain = (damage: number) => {
      const r = new Race();
      r.lights = 0;
      const c = r.cars[id];
      Object.assign(c, { s: 40, v: 5, damage });
      r.step({ ...coast, gas: true });
      return c.v - 5;
    };
    const healthy = gain(0);
    assert.ok(gain(25) > healthy * 0.9);
    assert.ok(gain(50) < healthy * 0.86 && gain(50) > healthy * 0.8);
    assert.ok(gain(90) < healthy * 0.45 && gain(90) > healthy * 0.35);
  }
});
test("a bot approaching a slow player brakes and passes on the clear side", () => {
  const race = new Race();
  const bot = race.cars[0],
    neighbor = race.cars[1];
  Object.assign(bot, { s: 90, lane: 0, v: 45 });
  Object.assign(race.player, { s: 112, lane: 0, v: 16 });
  for (const side of [-1, 1]) {
    Object.assign(neighbor, { s: 91, lane: side * 3, v: 45 });
    const command = race.ai(bot);
    assert.ok(command.brake && !command.boost);
    assert.ok(command.steer * side < 0);
  }
});
test("powered corners reduce acceleration and pushing beyond grip takes the car wider", () => {
  let bend = 0;
  for (let s = 0; s < length; s += 1)
    if (Math.abs(track(s).k) > Math.abs(track(bend).k)) bend = s;
  const run = (s: number, v: number, gas: boolean, ticks: number) => {
    const r = new Race();
    r.lights = 0;
    Object.assign(r.player, { s, v, lane: 0 });
    for (let i = 0; i < ticks; i++) r.step({ ...coast, gas });
    return r.player;
  };
  const corner = run(bend, 22, true, 1);
  assert.ok(corner.v > 22 && corner.v < run(40, 22, true, 1).v);
  const powered = run(bend, 48, true, 15),
    lifted = run(bend, 48, false, 15);
  assert.ok(Math.abs(powered.lane) > Math.abs(lifted.lane) + 0.1);
});
test("Beacon Coast is a larger circuit with a complete 20-bike race", () => {
  const race = new Race(1, true);
  assert.ok(race.course.length > length * 3.5);
  assert.equal(race.cars.length, 20);
  for (let i = 0; i < 60 * 180 && !race.done; i++)
    race.step(race.ai(race.player));
  assert.ok(race.done && race.order[0].s >= race.course.length);
});
test("bike contact unseats both riders for 180 unpaused ticks and allows a safe remount", () => {
  const r = new Race(1, true),
    p = r.player,
    rival = r.cars[0];
  r.lights = 0;
  Object.assign(p, { s: 500, lane: 2, v: 40 });
  Object.assign(rival, { s: 501, lane: 2, v: 37 });
  r.contact(p, rival);
  assert.equal(p.fallTicks, 180);
  assert.equal(rival.fallTicks, 180);
  r.paused = true;
  r.step(coast);
  assert.equal(p.fallTicks, 180);
  r.paused = false;
  for (let i = 0; i < 179; i++) r.step(coast);
  assert.equal(p.fallTicks, 1);
  assert.equal(p.s, 500);
  r.step(coast);
  assert.equal(p.fallTicks, 0);
  assert.ok(p.protectedTicks);
  assert.notEqual(p.lane, rival.lane);
});
test("bike boost lifts the front wheel, increases speed and ends on a barrier hit", () => {
  const r = new Race(2, true),
    normal = new Race(2, true);
  for (const race of [r, normal]) {
    race.lights = 0;
    race.cars[0].s = race.course.length + 400;
    Object.assign(race.player, { s: race.course.length + 200, lane: 0, v: 48 });
  }
  for (let i = 0; i < 24; i++) {
    r.step({ ...coast, gas: true, boost: true });
    normal.step({ ...coast, gas: true });
  }
  assert.ok(r.player.v > normal.player.v + 3 && r.player.wheelie > 0.9);
  Object.assign(r.player, { lane: 9.85, angle: 0.4 });
  r.step(coast);
  assert.equal(r.player.fallTicks, 180);
  assert.equal(r.player.boostLeft, 0);
});

test("each racer finishes independently on their own final crossing", () => {
  for (const bike of [false, true]) {
    const r = new Race(3, bike);
    r.lights = 0;
    const line = 3 * r.course.length,
      leader = r.cars[0];
    Object.assign(leader, { s: line - 0.05, v: 30 });
    r.step(coast);
    const winningTime = leader.finish;
    assert.ok(winningTime && !r.player.finish && !r.done);
    Object.assign(r.player, { s: line - 0.05, v: 30 });
    r.step(coast);
    assert.ok(r.player.finish > winningTime && !r.done);
    assert.equal(r.order.indexOf(r.player), 1);
    const playerTime = r.player.finish;
    r.step(coast);
    assert.equal(r.player.finish, playerTime);
    assert.equal(leader.finish, winningTime);
  }
});
test("corner risk rises with overspeed and boost, and a risky bend can go either way", () => {
  assert.equal(cornerCrashChance(0, true), 0);
  assert.equal(cornerCrashChance(0.5, false), 0);
  assert.ok(cornerCrashChance(1.5, false) > cornerCrashChance(1.1, false));
  assert.ok(cornerCrashChance(1.5, true) > cornerCrashChance(1.5, false));
  for (const bike of [false, true])
    for (const roll of [0, 0.999]) {
      const r = new RaceModel(1, bike, () => roll);
      let bend = 0;
      for (let s = 0; s < r.course.length; s += 2)
        if (Math.abs(r.course.track(s).k) > Math.abs(r.course.track(bend).k))
          bend = s;
      r.lights = 0;
      r.cars[0].s = bend + 30;
      Object.assign(r.player, { s: bend, v: 78, lane: 0 });
      if (bike) r.player.gripWarningTime = 0.75;
      r.step({ ...coast, gas: true, boost: true });
      assert.equal((bike ? r.player.fallTicks : r.player.skid) > 0, roll === 0);
    }
});

test("bike rivals choose individual lines from the same clear approach", () => {
  const race = new Race(1, true);
  const rivals = race.cars.filter((c) => c !== race.player);
  const commands = rivals.map((c) => {
    Object.assign(c, { s: 160, lane: 0, v: 40 });
    const steer = race.ai(c).steer;
    c.s = -100;
    return steer.toFixed(4);
  });
  assert.equal(new Set(commands).size, rivals.length);
});
test("bike field avoids repeated pileups in the same 50 metre sector", () => {
  const r = new Race(3, true);
  const falls = new Map<number, number>();
  for (let step = 0; step < 60 * 240 && !r.done; step++) {
    r.step(r.ai(r.player));
    for (const rider of r.cars) {
      if (rider === r.player || rider.fallTicks !== 180) continue;
      const sector = Math.floor((rider.s % r.course.length) / 50);
      falls.set(sector, (falls.get(sector) ?? 0) + 1);
    }
  }
  assert.ok(r.done);
  assert.ok(Math.max(0, ...falls.values()) < 10);
});
test("boost drain scales live as racers close their distance gap across laps", () => {
  for (const bike of [false, true])
    for (const bot of [false, true]) {
      const r = new Race(5, bike);
      r.lights = 0;
      const c = bot ? r.cars[1] : r.player;
      r.ai = () => ({ ...coast, boost: true });
      const lap = r.course.length;
      r.cars[0].s = 2 * lap + 100;
      for (const gap of [lap + 60, 720, 360, 180, 60, 360]) {
        c.s = r.cars[0].s - gap;
        const before = c.charge;
        r.step({ ...coast, boost: true });
        const extra = Math.max(0, gap - 180);
        const expected = boostTime * (1 + 2.5 * extra / (180 + extra));
        assert.ok(Math.abs(c.boostDuration - expected) < 1e-10);
        assert.ok(Math.abs(before - c.charge - dt / expected) < 1e-10);
      }
    }
});
test("players and bots carry boost into P1, hold their charge there and resume recharging after losing the lead", () => {
  for (const bike of [true, false])
    for (const bot of [true, false])
      for (const release of [true, false]) {
        const r = new Race(2, bike);
        r.lights = 0;
        const c = bot ? r.cars[1] : r.player,
          rival = r.cars[0];
        Object.assign(c, { s: r.course.length + 100, v: 40, lane: 3, charge: 0.05 });
        Object.assign(rival, { s: c.s + 0.3, v: 0, lane: -3 });
        let held = true;
        r.ai = () => ({ ...coast, boost: held });
        const tick = () => r.step({ ...coast, boost: held });
        tick();
        assert.equal(r.order[0], c);
        assert.ok(c.boostLeft > 0);
        const atPass = c.charge;
        tick();
        assert.ok(c.charge < atPass && c.boostLeft > 0);
        if (release) {
          held = false;
          tick();
        } else {
          while (c.boostLeft > 0) tick();
        }
        assert.equal(c.boostLeft, 0);
        const left = c.charge;
        held = true;
        for (let i = 0; i < 12; i++) {
          tick();
          assert.equal(c.boostLeft, 0);
          assert.equal(c.charge, left);
        }
        held = false;
        tick();
        assert.equal(c.charge, left);
        rival.s = c.s + 20;
        tick();
        assert.equal(c.charge, left + dt / recharge);
        for (let i = 0; i < 10; i++) tick();
        held = true;
        tick();
        assert.ok(c.boostLeft > 0);
      }
});

test("leaning either way on the Beacon Coast straight leaves room to release and recover", () => {
  for (const side of [-1, 1]) {
    const race = new RaceModel(2, true, () => 0);
    race.lights = 0;
    const p = race.player;
    Object.assign(p, { s: 20, lane: 2.8 * side, v: 74 });
    for (let tick = 0; tick < 90; tick++) {
      race.step({ ...coast, gas: true, steer: tick < 45 ? side : 0 });
      assert.equal(p.fallTicks, 0);
    }
    assert.ok(p.lane * side > 4 && Math.abs(p.lane) < 8.4);
  }
});

test("Beacon Coast eastern bend allows clean cornering and time to brake on overload", () => {
  // Force the lowest random roll so any eligible corner fall actually occurs.
  for (const speed of [60, 85]) {
    const r = new RaceModel(12, true, () => 0);
    r.lights = 0;
    const p = r.player;
    Object.assign(p, { s: 9 * r.course.length + 2125, v: speed, lane: 0 });
    for (let i = 0; i < 12; i++) {
      r.step(coast);
      assert.equal(p.fallTicks, 0);
    }
    assert.equal(p.gripWarningTime > 0, speed === 85);
    r.step({ ...coast, brake: true });
    assert.equal(p.gripWarningTime, 0);
    assert.equal(p.fallTicks, 0);
  }
});

test("timing tower uses the latest shared crossing and exact finish times", () => {
  for (const bike of [false, true]) {
    const r = new Race(1, bike);
    r.lights = 0;
    const leader = r.cars[0], racer = r.player;
    Object.assign(leader, { s: -0.1, lane: -4, v: 45 });
    Object.assign(racer, { s: -10, lane: 4, v: 40 });
    r.step(coast);
    assert.equal(r.gapToLeader(racer, leader), undefined);
    for (let i = 0; i < 30; i++) r.step(coast);
    const gap = r.gapToLeader(racer, leader);
    assert.ok(gap !== undefined && gap > 0.23 && gap < 0.27);
    leader.finish = 70;
    racer.finish = 71.5;
    assert.equal(r.gapToLeader(racer, leader), 1.5);
  }
});

test("each bike unlocks boost and catch-up power at its own first half-lap", () => {
  for (const bot of [false, true]) {
    function drive(offset: number, gap: number, boost: boolean) {
      const r = new Race(2, true);
      const c = bot ? r.cars[1] : r.player;
      r.lights = 0;
      c.s = r.course.length / 2 + offset;
      c.v = 25;
      r.cars[0].s = c.s + gap;
      const input = { ...coast, gas: true, boost };
      r.ai = () => input;
      r.step(input);
      return c;
    }
    const locked = drive(-0.01, 500, true);
    assert.equal(locked.charge, 1);
    assert.equal(locked.v, drive(-0.01, 50, false).v);
    assert.ok(drive(0, 500, false).v > drive(0, 50, false).v);
    assert.ok(drive(0, 500, true).boostDuration > boostTime);
  }
});
