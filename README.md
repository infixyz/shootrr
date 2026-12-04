# SHOOTR + RACRR

Two single-player desktop-browser games share an arcade menu. Choose **SHOOTR** for the existing Survival map picker or **RACRR** to choose car or bike racing.

## Play on your PC

Use Node.js 24 and a desktop browser with WebGL 2 and hardware acceleration. From the extracted project folder, install once with `npm ci`. Start the game with:

```sh
npm run dev
```

Open the address printed by Vite and select a game. SHOOTR captures the mouse when you enter a match. The map, models, fonts, and synthesized sound are local. Internet access is needed for the initial dependency installation.

## RACRR · Quarry Grand Prix

Choose a car or bike tile and set 1–99 laps. Each racer finishes upon completing the selected distance. Your results show your own finish time and position. In Quarry GP, race 19 computer drivers in equal open-wheel cars. Steering eases in on a keypress and unwinds on release. Brake before tight bends and roll back onto the throttle as the road opens. Heavy cornering load reduces grip. Excessive speed through a bend also carries a random risk of a skid for cars or a fall for bikes. Boost increases that risk, and easing off before turn-in reduces it. The upper-right speedometer reads km/h. Use W or Up to accelerate, hold S or Down to brake and then reverse, and A/D or Left/Right to steer. Hold Shift or Space to spend boost charge. Release to recharge from the remaining level and press again to use partial charge. A full recharge takes 11 seconds. A held boost continues through an overtake into P1. Releasing it or emptying the meter ends it. Charge stays frozen in P1. Once overtaken, the racer can recharge from the remaining level or use any saved charge. For players and bots, full-meter duration updates during use from the cumulative distance behind P1, including whole laps. It lasts 2.4 seconds up to 180 metres behind, 5.4 seconds at 360 metres, and 6.9 seconds at 720 metres. At those gaps, top speed also increases by 17.5% and 26.25%, respectively. Engine power rises with the gap so racers can reach the extra speed on straights. The bonuses taper as they catch up. Esc pauses the race. Impacts cause damage according to the closing speed into the other car or barrier. Damage cuts available power and top speed progressively for all 20 cars. At 25%, 50% and 75% damage, about 95%, 85% and 63% of top speed remain. At 100% damage the car can still finish or pit for repairs. Its speed is capped at 25% of normal top speed (58.5 km/h) and boost is unavailable until repaired. Bots check projected gaps ahead, alongside and behind before passing. Below 20% health, the outer edges pulse red. Press P to request or cancel a pit stop. On the next approach to the garage straight, the car enters the marked pit lane automatically, stops in its box, and rejoins the circuit. Box time runs from 0.4 to 2.2 seconds, adding 0.18 seconds per 10% damage.

The race tests exercise the starting grid, lights, pause, boost recharge, car contact and race classification. Browser checks exercised both launcher routes, driving, boosting, pausing, finishing and restarting.

## RACRR · Beacon Coast GP

Select **Bike race** in the RACRR paddock to race 19 riders around the 4.15 km Beacon Coast circuit. Each rider unlocks boost and distance-based catch-up bonuses halfway through their first lap. Riding styles are shuffled across grid numbers for each new race. During the race each rival has a consistent preferred line, braking point, passing clearance and wheelie-boost timing. W accelerates, S brakes, and A/D roll the bike into a lean. Arrow keys also work. Brake before turn-in and tuck behind a rival on a straight to benefit from its slipstream. Shift or Space activates a rechargeable wheelie boost with reduced steering authority. Bike-to-bike or barrier contact throws the rider off. After three seconds of race time, the rider remounts at the crash distance in a clear lane where available, with brief collision protection. Pause freezes recovery.

## SHOOTR controls

| Action | Control |
| --- | --- |
| Look, move | Mouse, WASD |
| Fire, reload | Hold left mouse, R |
| Jump | Space |
| Mount or dismount near the bike | E |
| Drive, steer, brake | W/S, A/D, Space |
| Pause | Esc or release mouse capture |
| Resume, restart, adjust volume or sensitivity | Pause menu |

From the ridge, descend to the crane for the fast crossing. Its bell rings at 25 seconds and the bin hits the striped footprint once at 30 seconds of match time. Jump the broken pump stair for the sheltered route. If you fall, leave the gap sideways at ground level. Take the service road to the repair shed for the motorbike. The HUD reports both survivors’ last-known districts every eight seconds in the final duel.

## Verification

- `npm run build` runs TypeScript checking and generates the production game in `dist/`.
- `npm test` checks bot-versus-bot elimination, bullet cover, hit damage, ammo and reload, pause, crane timing and impact bounds, the pump jump and missed-jump recovery, bike collisions and dismount, match outcomes, and a full 31-contestant simulation.
- Tested pointer lock in Chromium. Inspected running-game screenshots from the ridge, crane crossing, pump stair, and furnace floor. The browser check places the camera via the paused player for repeatable viewpoints. To repeat on Linux, run the dev server on port 3000 and run `node test/browser.mjs`. Set `CHROMIUM_PATH` to override the browser executable.
- On the cloud machine, 300 fixed simulation ticks with 30 active bots took 24.3 ms in Node 24, excluding rendering. Headless Chromium at 1280 × 800 using SwiftShader software rendering recorded 20 frames in 6.21 seconds (3.2 FPS), with all bots alive throughout. Hardware-accelerated desktop frame rate has not been measured.

The 60 Hz simulation, bot decisions, Survival rules, map data and renderer live in separate modules under `src/`.

## Map selection and combat

Choose **Copperfall Quarry** or **Saffron Gate** in the map picker before entering a match. Copperfall spans 216 × 216 world units. Long Haul and the raised Short Gallery converge at the western roasting yard. Mid Gates connect the plant to North Exchange, while a side exit links the eastern drainage adit to mid. Saffron Gate’s bazaar, baths, freight sheds, square, customs canopy and raised aqueduct are connected by open streets and sheltered side passages. The teal ammo chest near Lantern Square gives two magazines once per round. Opening it rings a bell that nearby idle bots investigate.

The upper-right HUD shows health, eliminations, magazine rounds and reserve rounds. Press **R** to transfer reserve rounds into the magazine. Head and helmet hits kill at full health. Torso hits deal 38 damage, arms 24 and legs 20. Low cover leaves exposed parts vulnerable. A jump clears taller ledges within reach, and crate tops support both players and bots.

## Opponents, sound and the final duel

Bots keep one style per match. Cautious bots seek nearby cover and peek, aggressive bots close gaps and investigate reloads, and flankers move laterally. All contestants start with 100 health, 24 loaded rounds and 144 spare rounds. The existing Saffron Gate chest can be used by either a player or a bot.

Hold **Shift** while moving for quieter, slower steps. Gravel crunches, the Short Gallery rings, and the drainage tunnel echoes. In the final duel the map shows your position in white. Every eight seconds, a recent rival sound can leave a gold marker for 3.5 seconds. It marks the old, rounded sound location.

On elimination, watch up to the last three seconds from the shooter's view. The crane gets an overhead replay. Choose **Skip** for the result or **Play again** to restart immediately.
