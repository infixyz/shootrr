import test from "node:test";
import assert from "node:assert/strict";
import { Game, free, clear } from "../src/sim.ts";
import { floor, tuning } from "../src/map.ts";
const idle = { forward: 0, side: 0, jump: false, brake: false };
function start(n: number) {
  let g = new Game(n);
  g.paused = false;
  return g;
}
test("three bots recognize and eliminate independent opponents", () => {
  let g = start(3);
  Object.assign(g.p, { x: 44, z: 45, y: 12 });
  g.actors
    .slice(1)
    .forEach((b, i) =>
      Object.assign(b, { x: i * 2, z: 1, y: 0, hp: 13, wait: 0 }),
    );
  for (let i = 0; i < 1800 && g.alive.length === 4; i++) g.tick(idle);
  assert.ok(g.alive.length < 4);
  assert.equal(g.kills, 0);
});
test("fixed-step drop rings once and only kills inside the footprint", () => {
  let g = start(3);
  Object.assign(g.actors[1], { x: 3, z: 0, wait: 100 });
  Object.assign(g.actors[2], { x: 5.7, z: 0, wait: 100 });
  g.time = 24.99;
  g.tick(idle);
  assert.equal(g.warned, true);
  g.paused = true;
  let clock = g.time;
  g.tick(idle);
  assert.equal(clock, g.time);
  g.paused = false;
  g.time = 29.99;
  g.tick(idle);
  assert.equal(g.actors[1].hp, 0);
  assert.equal(g.actors[2].hp, 100);
  g.time = 59.99;
  g.tick(idle);
  assert.equal(g.events.filter((e) => e.type === "impact").length, 1);
});
test("rifle cover, damage, ammo and reload", () => {
  let g = start(1);
  Object.assign(g.p, { x: -11, z: 8, y: 0 });
  Object.assign(g.actors[1], { x: -11, z: 0, y: 0, wait: 100 });
  g.fire();
  assert.equal(g.actors[1].hp, 100);
  g.p.z = 2;
  g.pitch = Math.atan2(-0.6, 2);
  g.cool = 0;
  g.fire();
  assert.equal(g.actors[1].hp, 62);
  g.reload();
  for (let i = 0; i < 100; i++) g.tick(idle);
  assert.equal(g.ammo, 24);
});
test("broken stair jump and lower route recovery", () => {
  for (let jump of [true, false]) {
    let g = start(1);
    Object.assign(g.p, { x: 24, z: 13.3, y: floor(24, 13.3) });
    for (let i = 0; i < 38; i++)
      g.tick({ ...idle, forward: 1, jump: jump && i === 0 });
    if (jump) {
      assert.ok(g.p.z < 11);
      assert.ok(g.p.y >= 3);
    } else {
      assert.ok(g.p.z > 11);
      assert.equal(g.p.y, 0);
      for (let i = 0; i < 110; i++) g.tick({ ...idle, side: 1 });
      assert.ok(g.p.x > 32);
    }
  }
});
test("motorbike drives, brakes and dismounts clear of the shed wall", () => {
  let g = start(1);
  Object.assign(g.p, { x: -33, z: 11, y: 0 });
  assert.ok(g.mount());
  for (let i = 0; i < 120; i++) g.tick({ ...idle, forward: 1 });
  assert.ok(g.p.z < 11 && g.p.z > 3);
  assert.ok(free(g.p.x, 0, g.p.z, 0.79));
  g.tick({ ...idle, brake: true });
  assert.ok(g.mount());
  assert.ok(!g.riding && free(g.p.x, g.p.y, g.p.z));
});
test("full population simulation including AI and movement", (context) => {
  // Use a repeatable match so a random early elimination cannot end the timing sample.
  let seed=771;
  context.mock.method(Math,"random",()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296});
  let g = start(30);
  Object.assign(g.p, { x: -103, z: -103, y: floor(-103, -103) });
  assert.equal(g.alive.length, 31);
  let t = performance.now();
  for (let i = 0; i < 300; i++) g.tick(idle);
  assert.ok(g.time > 4.9);
  console.log(
    "30 starting bots, 300 ticks in " +
      (performance.now() - t).toFixed(1) +
      " ms, " +
      g.alive.length +
      " contestants at finish",
  );
  assert.equal(tuning.dt, 1 / 60);
});

test("final districts, victory, elimination and fresh match", () => {
  const g = start(1);
  g.tick(idle);
  assert.match(g.reveal, /Ridge overlook/);
  g.actors[1].hp = 0;
  g.tick(idle);
  assert.equal(g.result, "Last one standing");
  const end = g.time;
  g.tick(idle);
  assert.equal(g.time, end);
  const next = start(30);
  next.p.hp = 0;
  next.tick(idle);
  assert.equal(next.result, "Eliminated");
  const replay = new Game();
  assert.equal(replay.alive.length, 31);
  assert.equal(replay.time, 0);
  assert.ok(!replay.dropped);
});

test("quarry channel walls and ridge rails block movement and shots", () => {
  assert.equal(free(20, 0, -26), false);
  assert.ok(clear(18, 0.6, -26, 1, 0, 0, 6) < 2);
  assert.equal(free(10, 12, 39), false);
  assert.ok(clear(10, 13.14, 37, 0, 0, 1, 6) < 2);
  assert.equal(free(0, 12, 39), true);
});

test("expanded quarry routes connect both outer yards and clear physical cover", async () => {
  const { nodes, links } = await import("../src/bots.ts");
  const { findRoute } = await import("../src/routes.ts");
  const { support } = await import("../src/sim.ts");
  const entry = nodes.findIndex(([x, z]) => x === 0 && z === 39);
  for (let i = 0; i < nodes.length; i++) {
    if (i !== entry) assert.ok(findRoute(links, entry, i).length);
    for (const j of links[i]) {
      if (
        i >= j ||
        (nodes[i].every((n) => Math.abs(n) <= 40) &&
          nodes[j].every((n) => Math.abs(n) <= 40))
      )
        continue;
      const [x, z] = nodes[i],
        [tx, tz] = nodes[j];
      const steps = Math.ceil(Math.hypot(tx - x, tz - z) * 4);
      let previous = floor(x, z);
      for (let k = 0; k <= steps; k++) {
        const nx = x + ((tx - x) * k) / steps,
          nz = z + ((tz - z) * k) / steps;
        const y = support(nx, nz, previous + 0.768);
        assert.ok(
          free(nx, y, nz) && y <= previous + 0.77,
          `Blocked path ${i} to ${j} near ${nx}, ${nz}`,
        );
        previous = y;
      }
    }
  }
  assert.ok(
    new Game().actors.filter((a) => Math.abs(a.x) > 48 || Math.abs(a.z) > 48)
      .length >= 10,
  );
});

test("footfalls distinguish terrain and quiet walking, without stationary sounds", () => {
  const g = start(1),
    a = g.p;
  Object.assign(a, { x: -46, z: -40 });
  g.step(a, 2, false);
  assert.equal(g.events.at(-1)?.type, "step-metal");
  Object.assign(a, { x: 71, z: -28 });
  g.step(a, 2, false);
  assert.equal(g.events.at(-1)?.type, "step-tunnel");
  Object.assign(a, { x: 0, z: 8 });
  g.step(a, 2, true);
  assert.equal(g.events.at(-1)?.type, "soft-gravel");
  const count = g.events.length;
  g.step(a, 0, false);
  assert.equal(g.events.length, count);
});
test("duel intel samples a sound and keeps its location fixed until expiry", () => {
  const g = start(1),
    bot = g.actors[1];
  g.noise("shot", 67, 14, bot.id);
  g.tick(idle);
  const mark = g.duelPing!;
  assert.equal(mark.x, 65);
  assert.equal(mark.z, 15);
  bot.x = 24;
  bot.z = 70;
  g.tick(idle);
  assert.deepEqual(g.duelPing, mark);
  g.time = 4;
  assert.ok(g.time > mark.expires);
});
test("death replay keeps a bounded independent history and credits lethal hits", () => {
  const g = start(1);
  Object.assign(g.actors[1], { wait: 100 });
  for (let i = 0; i < 240; i++) g.tick(idle);
  const first = g.history.frames[0];
  assert.ok(first.time > 0.9 && first.time <= 1.01);
  assert.ok(g.history.frames.length <= 63);
  g.p.x += 4;
  assert.notEqual(first.actors[0].x, g.p.x);
  g.damage(g.p, 100, g.p.x, g.p.y, g.p.z, 1);
  g.tick(idle);
  assert.equal(g.killer, 1);
  assert.equal(g.result, "Eliminated");
  assert.equal(g.history.frames.at(-1)?.actors[0].hp, 0);
});
test("different styles choose different moves with identical kit", async () => {
  const { chooseManeuver } = await import("../src/bots.ts");
  const g = start(3);
  assert.equal(new Set(g.actors.slice(1).map((a) => a.style)).size, 3);
  const [c, b, f] = g.actors.slice(1);
  for (const [a, style] of [
    [c, "cautious"],
    [b, "aggressive"],
    [f, "flanker"],
  ] as const) {
    Object.assign(a, { x: -11, z: 8, y: 0, style });
    Object.assign(g.p, { x: -11, z: -10, y: 0 });
    chooseManeuver(a, g.p, 2);
    assert.ok(a.maneuver);
    assert.equal(a.magazine, 24);
    assert.equal(a.stock, 144);
  }
  assert.notDeepEqual(b.maneuver, f.maneuver);
  assert.notDeepEqual(c.maneuver, b.maneuver);
});
