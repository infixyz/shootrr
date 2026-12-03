import { findRoute } from "./routes.ts";
import { gateNodes, gateLinks } from "./gate.ts";
import { gate, floor, tuning as T } from "./map.ts";
import { clear, free, move, support, type Actor, type Game } from "./sim.ts";
export const nodes = gate
  ? gateNodes
  : [
      [-17, -16],
      [-17, -5],
      [3, -7],
      [3, 7],
      [22, 7],
      [24, 15],
      [33, 18],
      [39, -30],
      [12, -32],
      [-17, -33],
      [-38, -29],
      [-38, 0],
      [-36, 17],
      [-16, 18],
      [1, 18],
      [0, 39],
      [23, -8],
      [33, -12],
    ];
export const links = gate
  ? gateLinks
  : [
      [1],
      [0, 2, 13],
      [1, 3, 8, 16],
      [2, 4, 14],
      [3, 5, 16],
      [4, 6, 14],
      [5, 7, 15, 17],
      [6, 8, 17],
      [2, 7, 9],
      [8, 10],
      [9, 11],
      [10, 12],
      [11, 13],
      [1, 12, 14, 15],
      [3, 5, 13, 15],
      [6, 13, 14],
      [2, 4, 17],
      [6, 7, 16],
    ];
// Polylines meet at shared coordinates so bots can rotate between the yards.
if (!gate) {
  function lane(points: number[][]) {
    let prev = -1;
    for (const [x, z] of points) {
      let id = nodes.findIndex((n) => n[0] === x && n[1] === z);
      if (id < 0) {
        id = nodes.push([x, z]) - 1;
        links.push([]);
      }
      if (prev >= 0 && !links[prev].includes(id)) {
        links[prev].push(id);
        links[id].push(prev);
      }
      prev = id;
    }
  }
  lane([
    [-36, 17],
    [-52, 17],
    [-76, 17],
    [-76, -5],
    [-76, -36],
    [-76, -58],
    [-78, -76],
    [-76, -82],
    [-60, -82],
    [-46, -84],
    [-24, -78],
    [2, -77],
    [30, -77],
    [50, -73],
    [71, -76],
    [74, -80],
    [92, -80],
  ]);
  lane([
    [-38, 0],
    [-46, 0],
    [-46, -17],
    [-46, -40],
    [-46, -62],
    [-46, -84],
  ]);
  lane([
    [3, -7],
    [0, -18],
    [0, -33],
    [2, -42],
    [2, -55],
    [2, -65],
    [2, -77],
  ]);
  lane([
    [12, -32],
    [14, -40],
    [42, -39],
    [58, -39],
    [71, -36],
    [71, -54],
    [71, -68],
    [71, -76],
  ]);
  lane([
    [33, 18],
    [52, 18],
    [70, 12],
    [71, -5],
    [71, -21],
    [71, -36],
  ]);
  lane([
    [-76, 17],
    [-74, 39],
    [-72, 64],
    [-52, 77],
    [-28, 67],
    [0, 56],
    [26, 60],
    [37, 76],
    [54, 76],
    [77, 67],
    [77, 40],
    [70, 12],
  ]);
  lane([
    [0, 56],
    [0, 39],
  ]);

  lane([
    [39, -30],
    [38, -39],
    [42, -39],
  ]);
}
export function nearestNode(x: number, z: number) {
  return nodes.reduce(
    (best, n, i) =>
      Math.hypot(n[0] - x, n[1] - z) <
      Math.hypot(nodes[best][0] - x, nodes[best][1] - z)
        ? i
        : best,
    0,
  );
}
export function investigate(a: Actor, x: number, z: number) {
  const goal = nearestNode(x, z);
  a.goal = nearestNode(a.x, a.z);
  a.route = findRoute(links, a.goal, goal);
}
function visiblePoint(a: Actor, b: Actor) {
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw);
  for (const [offset, h] of [
    [0, 1.08],
    [-0.25, 1.1],
    [0.25, 1.1],
    [-0.17, 0.38],
    [0.17, 0.38],
    [0, 1.66],
  ]) {
    const x = b.x + offset * c,
      z = b.z - offset * s;
    const dx = x - a.x,
      dy = b.y + h - a.y - 1.65,
      dz = z - a.z,
      d = Math.hypot(dx, dy, dz);
    if (d > 0.01 && clear(a.x, a.y + 1.65, a.z, dx / d, dy / d, dz / d, d) >= d)
      return { x, z, h };
  }
}
// Score reachable positions around the last visible threat. Cover needs an
// actual obstruction at eye height, and the bot must fit along the approach.
export function chooseManeuver(a: Actor, b: Actor, time: number) {
  const heading = Math.atan2(b.x - a.x, b.z - a.z);
  const wounded = time - a.woundedAt < 2;
  let best = -Infinity;
  a.maneuver = null;
  a.peek = null;
  for (const range of [3, 6, 10])
    for (let k = 0; k < 8; k++) {
      const angle = heading + (k * Math.PI) / 4;
      const dx = Math.sin(angle),
        dz = Math.cos(angle);
      let accessible = true,
        ground = a.y;
      for (let t = 0.5; t <= range; t += 0.5) {
        const x = a.x + dx * t,
          z = a.z + dz * t,
          y = support(x, z, ground + 0.76);
        if (Math.abs(y - ground) > 0.76 || !free(x, y, z)) {
          accessible = false;
          break;
        }
        ground = y;
      }
      if (!accessible) continue;
      const x = a.x + dx * range,
        z = a.z + dz * range;
      const tx = b.x - x,
        ty = b.y - ground,
        tz = b.z - z,
        d = Math.hypot(tx, ty, tz);
      if (d < 1) continue;
      const hidden =
        clear(x, ground + 1.6, z, tx / d, ty / d, tz / d, d) < d - 0.4;
      const side = Math.sin(angle - heading) * (a.id % 2 ? 1 : -1);
      let score =
        a.style === "aggressive"
          ? -Math.abs(d - 7)
          : a.style === "flanker"
            ? side * range + (hidden ? 2 : 0)
            : -range + (hidden ? 18 : 0);
      if (wounded) score += hidden ? 25 : 0;
      if (score > best) {
        best = score;
        a.maneuver = { x, z, until: time + 2.2 };
      }
    }
  a.decideAt = time + 2.5;
}
export function updateBot(this: Game, a: Actor) {
  let dt = T.dt;
  if (gate && !this.cacheUsed && a.stock < T.clip * 6) this.useCache(a);
  a.wait -= dt;
  if (a.wait <= 0) {
    let best = 46,
      found: Actor | undefined;
    for (let b of this.actors) {
      if (b === a || b.hp <= 0) continue;
      let x = b.x - a.x,
        z = b.z - a.z,
        y = b.y - a.y,
        d = Math.hypot(x, y, z);
      if (d >= best || d < 0.01) continue;
      // With a clear torso or a visible extremity, acquire the opponent.
      if (visiblePoint(a, b)) {
        best = d;
        found = b;
      }
    }
    if (found) {
      a.yaw = Math.atan2(a.x - found.x, a.z - found.z);
      const point = visiblePoint(a, found)!;
      a.aimPitch = Math.atan2(
        found.y + point.h - a.y - 1.65,
        Math.hypot(point.x - a.x, point.z - a.z),
      );
      if (this.time >= a.decideAt) chooseManeuver(a, found, this.time);
      if (!a.magazine && a.stock && this.time >= a.readyAt) {
        a.magazine = Math.min(T.clip, a.stock);
        a.stock -= a.magazine;
      }
      if (a.target === found.id && a.magazine > 0 && this.time >= a.readyAt) {
        a.magazine--;
        a.lastShot = this.time;
        this.noise("shot", a.x, a.z, a.id);
        if (Math.random() < 0.57)
          this.damage(
            found,
            point.h > 1.4 ? 100 : point.h < 0.7 ? 20 : 38,
            point.x,
            found.y + point.h,
            point.z,
            a.id,
          );
        if (!a.magazine && a.stock) {
          a.readyAt = this.time + T.reload;
          this.noise("reload", a.x, a.z, a.id, 12);
        }
      }
      a.target = found.id;
    } else {
      // After breaking sight, peek around the nearer edge using the stored
      // cover position. Never read the unseen target's current coordinates.
      if (a.style === "cautious" && a.target >= 0 && a.maneuver) {
        const m = a.maneuver,
          side = a.id % 2 ? 1 : -1;
        for (const sign of [side, -side]) {
          const x = m.x + Math.cos(a.yaw) * sign * 2.2,
            z = m.z - Math.sin(a.yaw) * sign * 2.2;
          if (free(x, support(x, z, a.y + 0.76), z)) {
            a.peek = { x, z, until: m.until + 1 };
            break;
          }
        }
      }
      a.target = -1;
    }
    a.wait = 0.45 + Math.random() * 0.7;
  }
  if (a.peek && a.maneuver && this.time >= a.maneuver.until) {
    a.maneuver = a.peek;
    a.peek = null;
  }
  if (a.maneuver && this.time < a.maneuver.until) {
    const dx = a.maneuver.x - a.x,
      dz = a.maneuver.z - a.z,
      d = Math.hypot(dx, dz);
    if (d > 0.25) move(a, (dx / d) * dt * 3.8, (dz / d) * dt * 3.8);
    return;
  }
  let n = nodes[a.goal],
    dx = n[0] - a.x,
    dz = n[1] - a.z,
    d = Math.hypot(dx, dz);
  if (d < 1 || a.stuck > 1) {
    if (a.route.length && a.stuck <= 1) {
      a.goal = a.route.shift()!;
      return;
    }
    a.route = [];
    let options = links[a.goal];
    if (!options.length) {
      a.goal = nodes.findIndex((_, i) => links[i].length > 0);
      return;
    }
    a.goal = options[Math.floor(Math.random() * options.length)];
    if (this.warned && !this.dropped && a.goal === 3) a.goal = 14;
    a.stuck = 0;
    return;
  }
  let x = a.x,
    z = a.z;
  if (
    !gate &&
    a.x > 17 &&
    a.x < 32 &&
    a.z > 10 &&
    a.z < 14 &&
    a.y <= floor(a.x, a.z) + 0.02
  )
    a.vy = T.jump;
  const enemy = this.actors[a.target];
  if (enemy && enemy.hp > 0 && Math.hypot(a.x - enemy.x, a.z - enemy.z) < 22) {
    const dodge = Math.sin(this.time * 2.2 + a.id) * 2.1;
    move(a, Math.cos(a.yaw) * dodge * dt, -Math.sin(a.yaw) * dodge * dt);
  }
  if (a.stuck > 0.3 && a.y <= support(a.x, a.z, a.y) + 0.01) a.vy = T.jump;
  move(a, (dx / d) * dt * 2.9, (dz / d) * dt * 2.9);
  if (Math.hypot(x - a.x, z - a.z) < 0.015) a.stuck += dt;
  if (a.target < 0) a.yaw = Math.atan2(-dx, -dz);
}
