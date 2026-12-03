import { ReplayBuffer } from "./replay.ts";
import { resolveSurvival } from "./survival.ts";
import { actorHit } from "./hit.ts";
import { gate, floor, solids, tuning as T } from "./map.ts";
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
  style: "cautious" | "aggressive" | "flanker";
  maneuver: { x: number; z: number; until: number } | null;
  peek: { x: number; z: number; until: number } | null;
  decideAt: number;
  heardAt: number;
  stepDistance: number;
  lastShot: number;
  aimPitch: number;
  magazine: number;
  stock: number;
  readyAt: number;
  woundedAt: number;
  sound: { x: number; z: number; time: number } | null;
  route: number[];
};
export type Input = {
  forward: number;
  side: number;
  jump: boolean;
  brake: boolean;
  quiet?: boolean;
};
import { investigate, nodes, updateBot } from "./bots.ts";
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
  const endX = x + dx * max,
    endZ = z + dz * max;
  const left = Math.min(x, endX),
    right = Math.max(x, endX),
    back = Math.min(z, endZ),
    front = Math.max(z, endZ);
  for (const b of solids) {
    if (
      b.x + b.w / 2 < left ||
      b.x - b.w / 2 > right ||
      b.z + b.d / 2 < back ||
      b.z - b.d / 2 > front
    )
      continue;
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
    (gate ||
      Math.min(x, x + dx * near) < -39 ||
      z > 22 ||
      z + dz * near > 22 ||
      Math.max(x, x + dx * near) > 17) &&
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
const height = 1.92,
  stepHeight = height * 0.4;
const cells = new Map<string, typeof solids>();
for (const b of solids) {
  for (
    let x = Math.floor((b.x - b.w / 2 - 1) / 8);
    x <= Math.floor((b.x + b.w / 2 + 1) / 8);
    x++
  )
    for (
      let z = Math.floor((b.z - b.d / 2 - 1) / 8);
      z <= Math.floor((b.z + b.d / 2 + 1) / 8);
      z++
    ) {
      const k = x + "," + z;
      let list = cells.get(k);
      if (!list) {
        list = [];
        cells.set(k, list);
      }
      list.push(b);
    }
}
function nearby(x: number, z: number) {
  return cells.get(Math.floor(x / 8) + "," + Math.floor(z / 8)) ?? [];
}
function overlaps(x: number, z: number, b: (typeof solids)[number], r: number) {
  return Math.abs(x - b.x) < r + b.w / 2 && Math.abs(z - b.z) < r + b.d / 2;
}
export function support(x: number, z: number, ceiling: number, r = 0.4) {
  let y = floor(x, z);
  for (const b of nearby(x, z)) {
    let top = b.y + b.h / 2;
    if (top > y && top <= ceiling + 0.001 && overlaps(x, z, b, r)) y = top;
  }
  return y;
}
export function free(x: number, y: number, z: number, r = 0.42) {
  return (
    Math.abs(x) < T.limit - r &&
    Math.abs(z) < T.limit - r &&
    !nearby(x, z).some(
      (b) =>
        overlaps(x, z, b, r) &&
        y < b.y + b.h / 2 - 0.001 &&
        y + height > b.y - b.h / 2 + 0.001,
    )
  );
}
export function move(a: Actor, dx: number, dz: number, r = 0.4) {
  const grounded =
    Math.abs(a.y - support(a.x, a.z, a.y, r)) < 0.015 && a.vy <= 0;
  for (const axis of ["x", "z"] as const) {
    const x = a.x + (axis === "x" ? dx : 0),
      z = a.z + (axis === "z" ? dz : 0);
    const maxY = a.y + (grounded ? stepHeight : 0);
    const nextY = Math.max(a.y, support(x, z, maxY, r));
    if (nextY <= maxY + 0.001 && free(x, nextY, z, r)) {
      a.x = x;
      a.z = z;
      a.y = nextY;
    }
  }
}
export class Game {
  actors: Actor[] = [];
  history = new ReplayBuffer();
  killer = -1;
  duelPing: { x: number; z: number; expires: number } | null = null;
  time = 0;
  paused = true;
  dropped = false;
  warned = false;
  result = "";
  ammo = T.clip;
  reserve = T.clip * 6;
  loading = 0;
  cool = 0;
  kills = 0;
  hit = 0;
  pitch = 0;
  cacheUsed = false;
  hurtUntil = 0;
  splashes: { x: number; y: number; z: number; time: number }[] = [];
  damage(
    a: Actor,
    amount: number,
    x: number,
    y: number,
    z: number,
    source = -1,
  ) {
    if (a.hp <= 0) return;
    a.woundedAt = this.time;
    a.hp = Math.max(0, a.hp - amount);
    this.splashes.push({ x, y, z, time: this.time });
    if (a === this.p && a.hp === 0) this.killer = source;
    if (a === this.p) this.hurtUntil = this.time + 0.2;
  }
  useCache(user: Actor = this.p) {
    if (
      !gate ||
      this.paused ||
      this.result ||
      this.cacheUsed ||
      Math.hypot(user.x + 8, user.z - 9) > 3
    )
      return false;
    this.cacheUsed = true;
    if (user.id) user.stock += T.clip * 2;
    else this.reserve += T.clip * 2;
    this.noise("bell", -8, 9);
    return true;
  }
  bike = { x: -33, z: 11, yaw: 0, speed: 0 };
  riding = false;
  events: { type: string; x: number; z: number }[] = [];
  reveal = "";
  nextReveal = 0;
  constructor(count = 30) {
    const styleOffset = Math.floor(Math.random() * 3);
    const spawnZ = gate ? 76 : 40;
    for (let i = 0; i <= count; i++) {
      let n =
          nodes[Math.floor((i * nodes.length) / (count + 1)) % nodes.length],
        x = i ? n[0] + Math.random() * 3 - 1.5 : 0,
        z = i ? n[1] + Math.random() * 3 - 1.5 : spawnZ;
      if (i) {
        for (let attempt = 0; attempt < 100; attempt++) {
          x = n[0] + Math.random() * 9 - 4.5;
          z = n[1] + Math.random() * 9 - 4.5;
          if (
            free(x, floor(x, z), z) &&
            Math.hypot(x, z - spawnZ) > 9 &&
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
        goal: Math.floor((i * nodes.length) / (count + 1)) % nodes.length,
        target: -1,
        stuck: 0,
        style: (["cautious", "aggressive", "flanker"] as const)[
          (i + styleOffset) % 3
        ],
        peek: null,
        maneuver: null,
        decideAt: 0,
        heardAt: -10,
        stepDistance: 0,
        lastShot: -10,
        aimPitch: 0,
        magazine: T.clip,
        stock: T.clip * 6,
        readyAt: 0,
        woundedAt: -10,
        sound: null,
        route: [],
      });
    }
    this.history.record(this);
  }
  get p() {
    return this.actors[0];
  }
  get alive() {
    return this.actors.filter((a) => a.hp > 0);
  }
  noise(type: string, x: number, z: number, source = -1, radius = 23) {
    this.events.push({ type, x, z });
    if (source >= 0) this.actors[source].sound = { x, z, time: this.time };
    if (radius === 0) return;
    for (const a of this.actors.slice(1)) {
      if (
        a.id === source ||
        a.hp <= 0 ||
        a.heardAt + 1.1 > this.time ||
        Math.hypot(a.x - x, a.z - z) >= radius
      )
        continue;
      if (a.target < 0 || (type === "reload" && a.style === "aggressive")) {
        a.heardAt = this.time;
        investigate(a, x, z);
        if (type === "reload" && a.style === "aggressive") {
          a.decideAt = this.time + 1.2;
          if (Math.hypot(x - a.x, z - a.z) < 10)
            a.maneuver = { x, z, until: this.time + 1.2 };
        }
      }
    }
  }
  step(a: Actor, distance: number, quiet: boolean) {
    a.stepDistance += distance;
    if (a.stepDistance < (quiet ? 1.55 : 1.8)) return;
    a.stepDistance = 0;
    const surface =
      !gate && a.x >= -52 && a.x <= -40 && a.z < 0 && a.z > -84
        ? "metal"
        : !gate && a.x > 63 && a.x < 79 && a.z < 2 && a.z > -63
          ? "tunnel"
          : gate
            ? "stone"
            : "gravel";
    this.noise(
      (quiet ? "soft-" : "step-") + surface,
      a.x,
      a.z,
      a.id,
      quiet ? 3 : 13,
    );
  }
  mount() {
    if (gate || this.paused || this.result) return false;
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
    if (
      !this.paused &&
      !this.result &&
      !this.loading &&
      this.reserve > 0 &&
      this.ammo < T.clip
    ) {
      this.loading = T.reload;
      this.noise("reload", this.p.x, this.p.z, 0, 12);
    }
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
    let damage = 0;
    for (const a of this.alive.slice(1)) {
      const hit = actorHit(a, p.x, p.y + 1.65, p.z, dx, dy, dz, d);
      if (hit.damage) {
        target = a;
        d = hit.distance;
        damage = hit.damage;
      }
    }
    if (target) {
      this.damage(
        target,
        damage,
        p.x + dx * d,
        p.y + 1.65 + dy * d,
        p.z + dz * d,
      );
      this.hit = 0.18;
      if (target.hp <= 0) this.kills++;
    }
    p.lastShot = this.time;
    this.noise("shot", p.x, p.z, 0);
  }
  tick(input: Input) {
    if (this.paused || this.result) return;
    let dt = T.dt,
      p = this.p;
    this.time += dt;
    this.splashes = this.splashes.filter((s) => this.time - s.time < 0.24);
    this.cool -= dt;
    this.hit -= dt;
    if (this.loading) {
      this.loading = Math.max(0, this.loading - dt);
      if (!this.loading) {
        const added = Math.min(this.reserve, T.clip - this.ammo);
        this.reserve -= added;
        this.ammo += added;
      }
    }
    const startX = p.x,
      startZ = p.z;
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
        this.noise("engine", b.x, b.z, 0);
    } else {
      if (input.jump && p.y <= support(p.x, p.z, p.y) + 0.02) p.vy = T.jump;
      move(
        p,
        ((-s * input.forward + c * input.side) *
          T.speed *
          (input.quiet ? 0.43 : 1) *
          dt) /
          l,
        ((-c * input.forward - s * input.side) *
          T.speed *
          (input.quiet ? 0.43 : 1) *
          dt) /
          l,
      );
    }
    for (const a of this.alive) {
      a.vy -= T.gravity * dt;
      const previous = a.y;
      a.y += a.vy * dt;
      if (a.vy > 0)
        for (const b of nearby(a.x, a.z)) {
          const roof = b.y - b.h / 2;
          if (
            overlaps(a.x, a.z, b, 0.4) &&
            previous + height <= roof + 0.001 &&
            a.y + height >= roof
          ) {
            a.y = roof - height;
            a.vy = 0;
          }
        }
      let g = support(a.x, a.z, previous);
      if (a.y <= g) {
        a.y = g;
        a.vy = 0;
      }
      if (a.hp <= 0) continue;
      const x = a.id ? a.x : startX,
        z = a.id ? a.z : startZ;
      if (a.id) updateBot.call(this, a);
      if ((a.id || !this.riding) && a.y <= support(a.x, a.z, a.y) + 0.02)
        this.step(a, Math.hypot(a.x - x, a.z - z), !a.id && !!input.quiet);
    }
    resolveSurvival(this);
    this.history.record(this);
  }
}
