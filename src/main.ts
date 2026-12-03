/// <reference types="vite/client" />
import "./style.css";
import { PerspectiveCamera, Vector3 } from "three";
import type { Game } from "./sim.ts";
import { gateBoxes, gateDistrict } from "./gate.ts";
import {
  boxes as quarryBoxes,
  district as quarryDistrict,
  tuning,
} from "./quarry.ts";
let gate = new URLSearchParams(location.search).get("map") === "gate";
let g: Game;
let createGame: () => Game;
let render: typeof import("./view.ts").render;
const $ = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as E;
let menu = true,
  mouse = false,
  volume = Number(localStorage.getItem("volume") ?? 0.45),
  sens = Number(localStorage.getItem("sens") ?? 1),
  ctx: AudioContext | undefined;
const dialog = document.querySelector("dialog")!,
  keys = new Set<string>();
let sheet = "";
let replayStart: number | null = null;
let lastReplayShot = -Infinity;
const tiles = Array.from(
  document.querySelectorAll<HTMLAnchorElement>(".map-tiles a"),
);
function selectMap(city: boolean) {
  gate = city;
  for (const tile of tiles) {
    if (tile.dataset.map === (gate ? "gate" : "quarry")) {
      tile.setAttribute("aria-current", "page");
      $("menu").style.backgroundImage =
        "url(" + tile.querySelector("img")!.src + ")";
    } else tile.removeAttribute("aria-current");
  }
  document.title = "SHOOTR — " + (gate ? "Saffron Gate" : "Copperfall Quarry");
  document.querySelector("h1")!.innerHTML =
    (gate ? "SAFFRON<br>GATE" : "COPPERFALL<br>QUARRY") + "<span>.</span>";
  document.querySelector(".desc")!.textContent = gate
    ? "From the silk bazaar to the aqueduct. Thirty rivals, one survivor."
    : "Take Long Haul, cross Mid Gates, or cut through the eastern adit.";
  $("deploy").innerHTML =
    "<span>▶</span> " + (gate ? "Enter city" : "Enter quarry");
  document.querySelector(".mapfoot")!.innerHTML =
    "<i></i> " + (gate ? "SOUTH GATE" : "RIDGE OVERLOOK");
  map();
  placeMarks();
}
for (const tile of tiles)
  tile.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    history.replaceState(null, "", tile.href);
    selectMap(tile.dataset.map === "gate");
  });
function placeMarks() {
  const camera = new PerspectiveCamera(63, 2, 0.05, 330);
  if (gate) {
    camera.position.set(39, 31, 64);
    camera.lookAt(-8, 6, -8);
  } else {
    camera.position.set(42, 40, 76);
    camera.lookAt(-4, 5, -21);
  }
  camera.updateMatrixWorld();
  const width = Math.max(innerWidth, 2 * innerHeight),
    height = width / 2;
  const container = document.querySelector(".landmarks")!;
  container.replaceChildren();
  const marks: ReadonlyArray<
    readonly [string, string, number, number, number]
  > = gate
    ? [
        ["01", "SILK BAZAAR", -52, 6, 0],
        ["02", "LANTERN SQUARE", 0, 29, 0],
        ["03", "AQUEDUCT WALK", 44, 20, -76],
      ]
    : ([
        ["01", "FURNACE HALL", -17, 12, -15],
        ["02", "GANTRY CRANE", 4, 17, 0],
        ["03", "PUMP STATION", 26, 9, -5],
      ] as const);
  for (const [i, name, x, y, z] of marks) {
    let e = document.createElement("div");
    e.className = "tag";
    e.innerHTML = "<b>" + i + "</b> " + name;
    const pos = new Vector3(x, y, z).project(camera);
    e.style.left = (innerWidth + pos.x * width) / 2 + "px";
    e.style.top = (innerHeight - pos.y * height) / 2 + "px";
    container.append(e);
  }
}
function map() {
  const c = $<HTMLCanvasElement>("chart").getContext("2d")!;
  c.fillStyle = "#29322b";
  c.fillRect(0, 0, 320, 144);
  if (gate) {
    for (const b of gateBoxes) {
      if (!b.solid) continue;
      c.fillStyle = b.c;
      c.fillRect(
        160 + (b.x - b.w / 2) * 1.78,
        72 + (b.z - b.d / 2) * 0.8,
        b.w * 1.78,
        Math.max(1, b.d * 0.8),
      );
    }
    return;
  }
  for (const b of quarryBoxes) {
    if (!b.solid) continue;
    c.fillStyle = b.c;
    c.fillRect(
      160 + (b.x - b.w / 2) * 1.42,
      72 + (b.z - b.d / 2) * 0.64,
      Math.max(1, b.w * 1.42),
      Math.max(1, b.d * 0.64),
    );
  }
  c.fillStyle = "#ffba57";
  c.fillRect(158, 96, 4, 4);
}
selectMap(gate);
window.addEventListener("resize", placeMarks);
function tone(
  freq: number,
  duration: number,
  v: number,
  type: OscillatorType = "sine",
  pan = 0,
) {
  if (!ctx || !volume) return;
  let o = ctx.createOscillator(),
    gain = ctx.createGain(),
    p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(
    freq * 0.62,
    ctx.currentTime + duration,
  );
  gain.gain.setValueAtTime(Math.max(0.0001, volume * v), ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  o.connect(gain).connect(p).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + duration);
}
let tread: AudioBuffer | undefined;
function footstep(surface: string, gain: number, pan: number) {
  if (!ctx || !volume) return;
  if (!tread) {
    tread = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.12),
      ctx.sampleRate,
    );
    const samples = tread.getChannelData(0);
    for (let i = 0; i < samples.length; i++)
      samples[i] =
        (Math.random() * 2 - 1) * Math.exp((-6 * i) / samples.length);
  }
  const play = (delay: number, level: number) => {
    const src = ctx!.createBufferSource(),
      filter = ctx!.createBiquadFilter(),
      amp = ctx!.createGain(),
      stereo = ctx!.createStereoPanner();
    src.buffer = tread!;
    filter.type = "lowpass";
    filter.frequency.value =
      surface === "metal" ? 3500 : surface === "gravel" ? 1800 : 900;
    amp.gain.value = level * volume;
    stereo.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(filter).connect(amp).connect(stereo).connect(ctx!.destination);
    src.start(ctx!.currentTime + delay);
  };
  play(0, gain);
  if (surface === "metal") tone(680, 0.14, gain * 0.23, "triangle", pan);
  if (surface === "tunnel") play(0.105, gain * 0.45);
}
function unlock() {
  if (document.pointerLockElement) document.exitPointerLock();
}
function pause() {
  g.paused = true;
  mouse = false;
  keys.clear();
  void ctx?.suspend();
  unlock();
}
function show(title: string, body: string, id: string) {
  sheet = id;
  $("close").hidden = id === "end";
  $("panel").innerHTML = "<h2>" + title + "</h2>" + body;
  if (!dialog.open) dialog.showModal();
}
function button(id: string, label: string) {
  return '<button class="panelbtn" id="' + id + '">' + label + "</button>";
}
function paused() {
  pause();
  show(
    "Practice paused",
    button("resume", "Resume") +
      button("restart", "Restart") +
      button("adjust", "Settings") +
      button("leave", "Main menu"),
    "pause",
  );
}
function close() {
  dialog.close();
  if (!menu && g.result) result();
  else if (!menu) paused();
}
async function play(reset: boolean) {
  const first = menu;
  menu = false;
  $("menu").hidden = true;
  $("hud").hidden = false;
  dialog.close();
  ctx ??= new AudioContext();
  void ctx.resume();
  const capture = Promise.resolve()
    .then(() => document.body.requestPointerLock())
    .then(
      () => true,
      () => false,
    );
  if (first) {
    const [sim, view] = await Promise.all([
      import("./sim.ts"),
      import("./view.ts"),
    ]);
    createGame = () => new sim.Game();
    render = view.render;
  }
  if (reset) {
    g = createGame();
    replayStart = null;
    $("recap").hidden = true;
    ambient = 0;
  }
  const captured = await capture;
  g.paused = !captured || !document.pointerLockElement;
  if (g.paused) paused();
  if (first) {
    last = performance.now();
    requestAnimationFrame(frame);
  }
}
function settings() {
  show(
    "Settings",
    '<label class="row">Sensitivity <input id="sens" type="range" min=".25" max="3" step=".05" value="' +
      sens +
      '"></label><label class="row">Volume <input id="volume" type="range" min="0" max="1" step=".01" value="' +
      volume +
      '"></label>',
    "settings",
  );
}
function result() {
  replayStart = null;
  $("recap").hidden = true;
  pause();
  show(
    g.result,
    "<p>" +
      g.kills +
      " eliminations · " +
      Math.floor(g.time) +
      " seconds survived</p>" +
      button("restart", "Play again") +
      button("leave", "Main menu"),
    "end",
  );
}
document.addEventListener("click", (e) => {
  switch ((e.target as HTMLElement).closest("button")?.id) {
    case "skip":
      result();
      break;
    case "again":
    case "deploy":
    case "restart":
      play(true);
      break;
    case "resume":
      play(false);
      break;
    case "leave":
      location.reload();
      break;
    case "close":
      close();
      break;
    case "adjust":
    case "settings":
      settings();
      break;
    case "guide":
      show(
        "Field guide",
        gate
          ? "<p>Follow the palms from South Gate to Lantern Square. The western arcade leads into the covered silk bazaar. East passages reach the freight exchange and baths. Cross the northern steps for a raised route beneath the aqueduct.</p>"
          : "<p><b>Crane yard</b> · The fastest crossing. The ore bin drops once, at 00:30. Leave the stripes when the bell rings.</p><p><b>Pump station</b> · Jump the broken stair or exit the lower channel along its side.</p><p><b>West</b> · Ride Long Haul into the roasting yard, or take the raised Short Gallery.</p><p><b>North and east</b> · Mid Gates open onto the exchange. The covered drainage adit has a side exit to mid and leads to the settling works.</p>",
        "guide",
      );
      break;
    case "controls":
      controls();
      break;
  }
});
function controls() {
  show(
    "Controls",
    [
      ["Move", "W A S D"],
      ["Look / fire", "Mouse / LMB"],
      ["Jump / bike brake", "Space"],
      ["Quiet walk", "Shift"],
      ["Reload", "R"],
      ["Mount / dismount", "E"],
      ["Pause", "Esc"],
    ]
      .map(([a, b]) => '<div class="row">' + a + "<kbd>" + b + "</kbd></div>")
      .join(""),
    "controls",
  );
}
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  if (sheet === "pause") play(false);
  else close();
});
document.addEventListener("input", (e) => {
  let a = e.target as HTMLInputElement;
  if (a.id === "sens") sens = +a.value;
  else if (a.id === "volume") volume = +a.value;
  else return;
  localStorage.setItem(a.id, a.value);
});
document.addEventListener("pointerlockchange", () => {
  if (menu || !g) return;
  if (document.pointerLockElement) {
    g.paused = false;
    void ctx?.resume();
  } else if (!dialog.open && !g.result) paused();
});
window.addEventListener("blur", () => {
  if (!menu && g && !g.paused) paused();
});
document.addEventListener("mousemove", (e) => {
  if (g && !g.paused) {
    g.p.yaw -= e.movementX * 0.002 * sens;
    g.pitch = Math.max(
      -1.45,
      Math.min(1.45, g.pitch - e.movementY * 0.002 * sens),
    );
  }
});
document.addEventListener("keydown", (e) => {
  if (replayStart !== null && e.key === "Escape") {
    result();
    return;
  }
  if (menu && e.key === "?" && !dialog.open) controls();
  if (!g || g.paused) return;
  keys.add(e.code);
  if (e.code === "KeyR") g.reload();
  if (e.code === "KeyE" && !e.repeat && !g.useCache()) g.mount();
  if (e.code === "Space") e.preventDefault();
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
document.addEventListener("mousedown", (e) => {
  if (g && !g.paused && e.button === 0) mouse = true;
});
document.addEventListener("mouseup", () => (mouse = false));
let last = performance.now(),
  acc = 0,
  ambient = 0;
function frame(now: number) {
  acc += Math.min(0.15, (now - last) / 1000);
  last = now;
  while (acc >= tuning.dt) {
    if (mouse) g.fire();
    g.tick({
      forward: +keys.has("KeyW") - +keys.has("KeyS"),
      side: +keys.has("KeyD") - +keys.has("KeyA"),
      jump: keys.has("Space"),
      brake: keys.has("Space"),
      quiet: keys.has("ShiftLeft") || keys.has("ShiftRight"),
    });
    acc -= tuning.dt;
  }
  if (g.result === "Eliminated" && sheet !== "end") {
    if (replayStart === null) {
      replayStart = now;
      lastReplayShot = -Infinity;
      g.paused = true;
      mouse = false;
      keys.clear();
      unlock();
      $("hud").hidden = true;
      $("recap").hidden = false;
      $("recap-name").textContent =
        g.killer < 0
          ? "Ore bin impact"
          : g.actors[g.killer].style + " · Bot " + g.killer;
    }
    const start = Math.max(0, g.time - 3);
    const t = Math.min(g.time, start + (now - replayStart) / 1000);
    const sample = g.history.at(t);
    render(g, false, sample);
    const shot = sample.actors[g.killer]?.shot;
    if (shot !== undefined && shot >= start && shot > lastReplayShot) {
      tone(150, 0.13, 0.16, "sawtooth");
      lastReplayShot = shot;
    }
    if (now - replayStart >= (g.time - start) * 1000 + 100) result();
    requestAnimationFrame(frame);
    return;
  }
  render(g, false);
  if (!menu) {
    $("district").textContent = (gate ? gateDistrict : quarryDistrict)(
      g.p.x,
      g.p.z,
    ).toUpperCase();
    $("duel").hidden = !g.reveal || !!g.result;
    if (!$("duel").hidden) {
      const c = document
        .querySelector<HTMLCanvasElement>("#duel canvas")!
        .getContext("2d")!;
      c.drawImage($("chart") as HTMLCanvasElement, 0, 0);
      const sx = gate ? 1.78 : 1.42,
        sz = gate ? 0.8 : 0.64;
      const dot = (x: number, z: number, color: string, r: number) => {
        c.fillStyle = color;
        c.beginPath();
        c.arc(160 + x * sx, 72 + z * sz, r, 0, Math.PI * 2);
        c.fill();
      };
      dot(g.p.x, g.p.z, "#e2f2db", 4);
      const mark = g.duelPing;
      if (mark && mark.expires > g.time) dot(mark.x, mark.z, "#ffae46", 7);
      $("duel-key").textContent =
        mark && mark.expires > g.time
          ? "WHITE · YOU   GOLD · LAST HEARD"
          : "WHITE · YOU";
    }
    $("alive").textContent = g.alive.length + " / 31 ALIVE";
    $("ammo").textContent = g.ammo + " / " + g.reserve;
    $<HTMLProgressElement>("hp-bar").value = Math.max(0, g.p.hp);
    $("vitals").textContent = "" + Math.max(0, g.p.hp);
    $("kills").textContent = String(g.kills);
    $("reloadState").textContent = g.loading
      ? "RELOADING · " + g.loading.toFixed(1) + "s"
      : !g.ammo
        ? g.reserve
          ? "R · RELOAD"
          : "OUT OF AMMO"
        : "";
    $("cross").textContent = g.hit > 0 ? "×" : "+";
    $("hud").classList.toggle("hurt", g.time < g.hurtUntil);
    $("notice").textContent =
      gate && !g.cacheUsed && Math.hypot(g.p.x + 8, g.p.z - 9) < 3
        ? "E · Open ammo cache (rings bell)"
        : g.riding
          ? "E · Dismount"
          : !gate && Math.hypot(g.p.x - g.bike.x, g.p.z - g.bike.z) < 3
            ? "E · Ride motorbike"
            : g.warned && !g.dropped
              ? "ORE DROP · CLEAR THE STRIPES"
              : g.reveal;
    if (!gate && !g.paused && g.time > ambient) {
      ambient = g.time + 0.7;
      for (let [x, z, f] of [
        [-17, -18, 55],
        [25, -7, 250],
      ]) {
        let d = Math.hypot(x - g.p.x, z - g.p.z);
        if (d < 26)
          tone(f, 0.7, 0.05 * (1 - d / 26), "triangle", (x - g.p.x) / 18);
      }
    }
    for (let e of g.events) {
      let d = Math.hypot(g.p.x - e.x, g.p.z - e.z);
      const pan =
        ((e.x - g.p.x) * Math.cos(g.p.yaw) -
          (e.z - g.p.z) * Math.sin(g.p.yaw)) /
        Math.max(1, d);
      if (e.type.startsWith("step-") || e.type.startsWith("soft-")) {
        const quiet = e.type.startsWith("soft-");
        if (d < (quiet ? 4 : 17))
          footstep(
            e.type.split("-")[1],
            (quiet ? 0.13 : 0.42) / (1 + d * 0.3),
            pan,
          );
        continue;
      }
      if (e.type === "reload") {
        if (d < 13) tone(500, 0.08, 0.12 / (1 + d * 0.25), "square", pan);
        continue;
      }
      tone(
        e.type === "bell"
          ? 840
          : e.type === "impact"
            ? 46
            : e.type === "engine"
              ? 85
              : 150,
        e.type === "bell" ? 1.1 : e.type === "impact" ? 0.65 : 0.13,
        0.22 / (1 + d * 0.12),
        e.type === "bell" ? "sine" : "sawtooth",
        pan,
      );
    }
    g.events = [];
    if (g.result && sheet !== "end") result();
    if (!dialog.open) sheet = "";
  }
  requestAnimationFrame(frame);
}

if (import.meta.env.DEV)
  Object.defineProperty(window, "shootrPractice", {
    configurable: true,
    get: () => g,
  });
