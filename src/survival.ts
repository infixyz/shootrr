import { gate, district, footprint as f, tuning as T } from "./map.ts";
import { investigate, nodes } from "./bots.ts";
import type { Game } from "./sim.ts";
export function resolveSurvival(game: Game) {
  if (!gate && !game.warned && game.time >= T.drop - 5) {
    game.warned = true;
    game.noise("bell", f.x, f.z);
  }
  if (!gate && !game.dropped && game.time >= T.drop) {
    game.dropped = true;
    game.noise("impact", f.x, f.z);
    for (const a of game.alive)
      if (Math.abs(a.x - f.x) <= f.w / 2 && Math.abs(a.z - f.z) <= f.d / 2)
        a.hp = 0;
  }
  let live = game.alive;
  if (game.p.hp <= 0) game.result = "Eliminated";
  else if (live.length === 1) game.result = "Last one standing";
  if (live.length === 2 && game.time >= game.nextReveal) {
    game.reveal = live.map((a) => district(a.x, a.z)).join(" / ");
    game.nextReveal = game.time + 8;
    for (const observer of live) {
      const rival = live.find((a) => a !== observer)!;
      const sound = rival.sound;
      if (sound && game.time - sound.time < 8) {
        const x = Math.round(sound.x / 5) * 5,
          z = Math.round(sound.z / 5) * 5;
        if (!observer.id) game.duelPing = { x, z, expires: game.time + 3.5 };
        else investigate(observer, x, z);
      } else if (observer.id) {
        // A quiet opponent's district is public, their precise position isn't.
        const region = district(rival.x, rival.z);
        const choices = nodes.filter((n) => district(n[0], n[1]) === region);
        const spot = choices[Math.floor(Math.random() * choices.length)];
        if (spot) investigate(observer, spot[0], spot[1]);
      }
    }
  }
}
