import type { Game } from "./sim.ts";
export type ReplayFrame = ReturnType<typeof snapshot>;
export function snapshot(g: Game) {
  return {
    time: g.time,
    bike: { ...g.bike },
    splashes: g.splashes.slice(),
    actors: g.actors.map((a) => ({
      id: a.id,
      x: a.x,
      y: a.y,
      z: a.z,
      yaw: a.yaw,
      pitch: a.id ? a.aimPitch : g.pitch,
      hp: a.hp,
      shot: a.lastShot,
    })),
  };
}
export class ReplayBuffer {
  frames: ReplayFrame[] = [];
  record(g: Game) {
    const last = this.frames.at(-1);
    if (last && !g.result && g.time - last.time < 0.049) return;
    this.frames.push(snapshot(g));
    while (this.frames.length > 1 && this.frames[1].time <= g.time - 3)
      this.frames.shift();
  }
  at(time: number) {
    for (let i = this.frames.length - 1; i >= 0; i--)
      if (this.frames[i].time <= time) return this.frames[i];
    return this.frames[0];
  }
}
