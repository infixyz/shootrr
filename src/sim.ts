import { resolveSurvival } from "./survival.ts";
import { floor, solids, tuning as T, footprint as f, district } from "./map.ts";
export type Actor = {
  id: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  hp: number;
  yaw: number;
  wait: number;
  goal: number;
  target: number;
  stuck: number;
};
export type Input = {
  forward: number;
  side: number;
  jump: boolean;
  brake: boolean;
};
import { nodes, updateBot } from "./bots.ts";
export function clear(
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) {
  let near = max;
  for (const b of solids) {
    let a = 0,
      e = near;
    for (const [p, v, c, r] of [
      [x, dx, b.x, b.w / 2],
      [y, dy, b.y, b.h / 2],
      [z, dz, b.z, b.d / 2],
    ]) {
      if (Math.abs(v) < 1e-8) {
        if (Math.abs(p - c) > r) {
          e = -1;
          break;
        }
      } else {
        let l = (c - r - p) / v,
          h = (c + r - p) / v;
        a = Math.max(a, Math.min(l, h));
        e = Math.min(e, Math.max(l, h));
      }
    }
    if (e >= a) near = a;
  } // Sample stepped ground only where the ray enters an elevated district.
  if (
    (z > 22 || z + dz * near > 22 || Math.max(x, x + dx * near) > 17) &&
    near > 0
  ) {
    for (let t = 0.35; t < near; t += 0.45)
      if (y + dy * t < floor(x + dx * t, z + dz * t)) {
        near = t;
        break;
      }
  }
  return near;
}
export function free(x: number, y: number, z: number, r = 0.42) {
  return (
    Math.abs(x) < T.limit - r &&
    Math.abs(z) < T.limit - r &&
    !solids.some(
      (b) =>
        Math.abs(x - b.x) < r + b.w / 2 &&
        Math.abs(z - b.z) < r + b.d / 2 &&
        y < b.y + b.h / 2 - 0.02 &&
        y + 1.75 > b.y - b.h / 2,
    )
  );
}
export function move(a: Actor, dx: number, dz: number, r = 0.4) {
  for (const [x, z] of [
    [a.x + dx, a.z],
    [NaN, a.z + dz],
  ]) {
    let nx = Number.isNaN(x) ? a.x : x;
    if (floor(nx, z) <= a.y + 0.42 && free(nx, a.y, z, r)) {
      a.x = nx;
      a.z = z;
      a.y = Math.max(a.y, floor(nx, z));
    }
  }
}
export class Game {
  actors: Actor[] = [];
  time = 0;
  paused = true;
  dropped = false;
  warned = false;
  result = "";
  ammo = T.clip;
  loading = 0;
  cool = 0;
  kills = 0;
  hit = 0;
  pitch = 0;
  bike = { x: -33, z: 11, yaw: 0, speed: 0 };
  riding = false;
  events: { type: string; x: number; z: number }[] = [];
  reveal = "";
  nextReveal = 0;
  constructor(count = 30) {
    for (let i = 0; i <= count; i++) {
      let n = nodes[(i * 7) % nodes.length],
        x = i ? n[0] + Math.random() * 3 - 1.5 : 0,
        z = i ? n[1] + Math.random() * 3 - 1.5 : 40;
      if (i) {
        for (let attempt = 0; attempt < 100; attempt++) {
          x = n[0] + Math.random() * 9 - 4.5;
          z = n[1] + Math.random() * 9 - 4.5;
          if (
            free(x, floor(x, z), z) &&
            Math.hypot(x, z - 40) > 9 &&
            this.actors.every((a) => Math.hypot(a.x - x, a.z - z) > 2)
          )
            break;
          if (attempt === 45) n = nodes[(i + 5) % 14];
        }
      }
      this.actors.push({
        id: i,
        x,
        y: floor(x, z),
        z,
        vy: 0,
        hp: 100,
        yaw: 0,
        wait: 0.8 + Math.random() * 2,
        goal: (i * 7) % nodes.length,
        target: -1,
        stuck: 0,
      });
    }
  }
  get p() {
    return this.actors[0];
  }
  get alive() {
    return this.actors.filter((a) => a.hp > 0);
  }
  noise(type: string, x: number, z: number) {
    this.events.push({ type, x, z });
    for (const a of this.actors.slice(1))
      if (a.hp > 0 && Math.hypot(a.x - x, a.z - z) < 23 && a.target < 0) {
        a.goal = nodes.reduce(
          (best, n, i) =>
            Math.hypot(n[0] - x, n[1] - z) <
            Math.hypot(nodes[best][0] - x, nodes[best][1] - z)
              ? i
              : best,
          0,
        );
      }
  }
  mount() {
    if (this.paused || this.result) return false;
    if (this.riding) {
      for (let i = 0; i < 12; i++) {
        let t = this.p.yaw + (i * Math.PI) / 6,
          x = this.p.x + 2 * Math.cos(t),
          z = this.p.z + 2 * Math.sin(t);
        if (free(x, this.p.y, z) && Math.abs(floor(x, z) - this.p.y) < 0.6) {
          Object.assign(this.p, { x, z, y: floor(x, z) });
          this.riding = false;
          this.bike.speed = 0;
          return true;
        }
      }
    } else if (Math.hypot(this.p.x - this.bike.x, this.p.z - this.bike.z) < 3) {
      this.riding = true;
      Object.assign(this.p, {
        x: this.bike.x,
        z: this.bike.z,
        yaw: this.bike.yaw,
      });
      return true;
    }
    return false;
  }
  reload() {
    if (!this.paused && !this.result && !this.loading && this.ammo < T.clip)
      this.loading = T.reload;
  }
  fire() {
    if (
      this.paused ||
      this.result ||
      this.cool > 0 ||
      this.loading ||
      !this.ammo
    )
      return;
    this.ammo--;
    this.cool = 0.15;
    let p = this.p,
      c = Math.cos(this.pitch),
      dx = -Math.sin(p.yaw) * c,
      dz = -Math.cos(p.yaw) * c,
      dy = Math.sin(this.pitch),
      d = clear(p.x, p.y + 1.65, p.z, dx, dy, dz, 100),
      target: Actor | undefined;
    for (const a of this.alive.slice(1)) {
      let x = a.x - p.x,
        z = a.z - p.z,
        y = a.y + 1 - p.y - 1.65,
        t = x * dx + y * dy + z * dz;
      if (
        t > 0 &&
        t < d &&
        Math.hypot(x - t * dx, z - t * dz) < 0.52 &&
        Math.abs(y - t * dy) < 0.92
      ) {
        target = a;
        d = t;
      }
    }
    if (target) {
      target.hp -= 38;
      this.hit = 0.18;
      if (target.hp <= 0) this.kills++;
    }
    this.noise("shot", p.x, p.z);
  }
  tick(input: Input) {
    if (this.paused || this.result) return;
    let dt = T.dt,
      p = this.p;
    this.time += dt;
    this.cool -= dt;
    this.hit -= dt;
    if (this.loading) {
      this.loading = Math.max(0, this.loading - dt);
      if (!this.loading) this.ammo = T.clip;
    }
    let s = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      l = Math.max(1, Math.hypot(input.forward, input.side));
    if (this.riding) {
      let b = this.bike;
      b.speed = Math.max(-4, Math.min(16, b.speed + input.forward * 12 * dt));
      b.speed *= input.brake ? 0.9 : input.forward ? 0.999 : 0.98;
      let turn = input.side * dt * 1.6 * Math.min(1, Math.abs(b.speed) / 3);
      b.yaw -= turn;
      p.yaw -= turn;
      let x = p.x,
        z = p.z;
      move(
        p,
        -Math.sin(b.yaw) * b.speed * dt,
        -Math.cos(b.yaw) * b.speed * dt,
        0.8,
      );
      if (Math.hypot(x - p.x, z - p.z) < Math.abs(b.speed * dt) * 0.5)
        b.speed = 0;
      b.x = p.x;
      b.z = p.z;
      if (Math.floor(this.time * 2) !== Math.floor((this.time - dt) * 2))
        this.noise("engine", b.x, b.z);
    } else {
      if (input.jump && p.y <= floor(p.x, p.z) + 0.02) p.vy = T.jump;
      move(
        p,
        ((-s * input.forward + c * input.side) * T.speed * dt) / l,
        ((-c * input.forward - s * input.side) * T.speed * dt) / l,
      );
    }
    for (const a of this.alive) {
      a.vy -= T.gravity * dt;
      a.y += a.vy * dt;
      let g = floor(a.x, a.z);
      if (a.y <= g) {
        a.y = g;
        a.vy = 0;
      }
      if (a.id) updateBot.call(this, a);
    }
    resolveSurvival(this);
  }
}
