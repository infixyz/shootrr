import { findRoute } from "./routes.ts";
import { gateNodes, gateLinks } from "./gate.ts";
import { gate, floor, tuning as T } from "./map.ts";
import { clear, move, support, type Actor, type Game } from "./sim.ts";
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
export function updateBot(this: Game, a: Actor) {
  let dt = T.dt;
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
      if (a.target === found.id && Math.random() < 0.57) {
        const point = visiblePoint(a, found);
        if (point)
          this.damage(
            found,
            point.h > 1.4 ? 100 : point.h < 0.7 ? 20 : 26,
            point.x,
            found.y + point.h,
            point.z,
          );
        this.noise("shot", a.x, a.z);
      }
      a.target = found.id;
    } else a.target = -1;
    a.wait = 0.45 + Math.random() * 0.7;
  }
  let n = nodes[a.goal],
    dx = n[0] - a.x,
    dz = n[1] - a.z,
    d = Math.hypot(dx, dz);
  if (d < 1 || a.stuck > 1) {
    if (this.reveal && !a.route.length) {
      const other = this.actors.find((b) => b !== a && b.hp > 0);
      if (other) investigate(a, other.x, other.z);
    }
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
