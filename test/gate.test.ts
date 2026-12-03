import assert from "node:assert/strict";
import test from "node:test";
Object.defineProperty(globalThis, "location", {
  value: new URL("http://localhost/?map=gate"),
});
const { Game, free, move } = await import("../src/sim.ts");
const { gate, gateDistrict } = await import("../src/map.ts").then(
  async (m) => ({ ...m, ...(await import("../src/gate.ts")) }),
);
const idle = { forward: 0, side: 0, jump: false, brake: false };
test("city spawns 31 and the supply cache announces one refill", () => {
  assert.ok(gate);
  const g = new Game();
  assert.equal(gateDistrict(g.p.x, g.p.z), "South gate");
  assert.ok(g.actors.every((a) => free(a.x, a.y, a.z)));
  Object.assign(g.p, { x: -8, z: 11 });
  g.paused = false;
  assert.ok(g.useCache());
  assert.equal(g.reserve, 192);
  assert.equal(g.events.at(-1)?.type, "bell");
  assert.ok(!g.useCache());
  g.time = 30;
  g.tick(idle);
  assert.ok(!g.dropped);
});
test("customs crate blocks walking and supports a jump landing", () => {
  const g = new Game(1);
  g.paused = false;
  Object.assign(g.p, { x: 31, y: 0, z: 29 });
  for (let i = 0; i < 45; i++) g.tick({ ...idle, forward: 1 });
  assert.ok(g.p.z > 26.5);
  assert.equal(g.p.y, 0);
  for (let i = 0; i < 60; i++)
    g.tick({ ...idle, forward: i < 20 ? 1 : 0, jump: i === 0 });
  assert.equal(g.p.y, 1.1);
  const bot = g.actors[1];
  Object.assign(bot, { x: 31, y: 0, z: 29, vy: 0 });
  for (let i = 0; i < 60; i++) move(bot, 0, -0.1);
  assert.ok(bot.z > 26.5);
});
test("visible head over a crate is lethal; the crate stops a low shot", () => {
  const g = new Game(1);
  g.paused = false;
  Object.assign(g.p, { x: 31, y: 0, z: 30 });
  Object.assign(g.actors[1], { x: 31, y: 0, z: 22, yaw: 0 });
  g.pitch = Math.atan2(-1.3, 8);
  g.fire();
  assert.equal(g.actors[1].hp, 100);
  g.pitch = 0;
  g.cool = 0;
  g.fire();
  assert.equal(g.kills, 1);
  assert.equal(g.splashes.length, 1);
});
test("leg wound, finite reload and missing between the legs", () => {
  const g = new Game(1);
  g.paused = false;
  Object.assign(g.p, { x: 26.17, y: 0, z: 36 });
  Object.assign(g.actors[1], { x: 26, y: 0, z: 28, yaw: 0 });
  g.pitch = Math.atan2(-1.28, 8);
  g.fire();
  assert.equal(g.actors[1].hp, 80);
  assert.equal(g.kills, 0);
  g.p.x = 26;
  g.cool = 0;
  g.fire();
  assert.equal(g.actors[1].hp, 80);
  g.ammo = 0;
  g.reserve = 3;
  g.reload();
  g.fire();
  assert.equal(g.ammo, 0);
  for (let i = 0; i < 95; i++) g.tick(idle);
  assert.equal(g.ammo, 3);
  assert.equal(g.reserve, 0);
});
