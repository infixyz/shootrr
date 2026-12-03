import test from "node:test";
import assert from "node:assert/strict";
import { Race, boostTime, recharge, dt, laps } from "../src/race/model.ts";
import { length, track } from "../src/race/track.ts";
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
test("boost runs one burst and cannot activate while recharging", () => {
  const r = new Race();
  r.lights = 0;
  const c = r.player;
  c.s = 100;
  r.step({ ...coast, gas: true, boost: true });
  assert.ok(c.boostLeft > 2 && c.charge === 0);
  for (let i = 0; i < Math.ceil(boostTime / dt) + 2; i++) r.step(coast);
  assert.equal(c.boostLeft, 0);
  r.step({ ...coast, boost: true });
  assert.ok(c.charge < 1 && c.boostLeft === 0);
  for (let i = 0; i < Math.ceil(recharge / dt); i++) r.step(coast);
  assert.equal(c.charge, 1);
  r.step({ ...coast, boost: true });
  assert.ok(c.boostLeft > 2);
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
  assert.ok(r.player.s >= length * laps);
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
