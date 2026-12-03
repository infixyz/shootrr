import { gate, district, footprint as f, tuning as T } from "./map.ts";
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
  }
}
