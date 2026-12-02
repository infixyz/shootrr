import { floor, tuning as T } from "./map.ts";
import { clear, move, type Actor, type Game } from "./sim.ts";
export const nodes = [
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
const links = [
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
      if (clear(a.x, a.y + 1.3, a.z, x / d, y / d, z / d, d) >= d) {
        best = d;
        found = b;
      }
    }
    if (found) {
      a.yaw = Math.atan2(a.x - found.x, a.z - found.z);
      if (a.target === found.id && Math.random() < 0.57) {
        found.hp -= 13;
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
    let options = links[a.goal];
    a.goal = options[Math.floor(Math.random() * options.length)];
    if (this.reveal) {
      let other = this.actors.find((b) => b !== a && b.hp > 0);
      if (other) {
        a.goal = options.reduce(
          (best, i) =>
            Math.hypot(nodes[i][0] - other.x, nodes[i][1] - other.z) <
            Math.hypot(nodes[best][0] - other.x, nodes[best][1] - other.z)
              ? i
              : best,
          options[0],
        );
      }
    }
    if (this.warned && !this.dropped && a.goal === 3) a.goal = 14;
    a.stuck = 0;
    return;
  }
  let x = a.x,
    z = a.z;
  if (
    a.x > 17 &&
    a.x < 32 &&
    a.z > 10 &&
    a.z < 14 &&
    a.y <= floor(a.x, a.z) + 0.02
  )
    a.vy = T.jump;
  move(a, (dx / d) * dt * 2.9, (dz / d) * dt * 2.9);
  if (Math.hypot(x - a.x, z - a.z) < 0.015) a.stuck += dt;
  if (a.target < 0) a.yaw = Math.atan2(-dx, -dz);
}
