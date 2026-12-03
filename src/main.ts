/// <reference types="vite/client" />
import "./style.css";
import { Vector3 } from "three";
import { Game } from "./sim.ts";
import { gate, solids, district, tuning } from "./map.ts";
import { camera, render } from "./view.ts";
const $ = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as E;
let g = new Game(),
  menu = true,
  mouse = false,
  volume = Number(localStorage.getItem("volume") ?? 0.45),
  sens = Number(localStorage.getItem("sens") ?? 1),
  ctx: AudioContext | undefined;
const dialog = document.querySelector("dialog")!,
  keys = new Set<string>();
let sheet = "";
const picker = $<HTMLSelectElement>("selection");
picker.value = gate ? "gate" : "quarry";
picker.onchange = () => {
  const url = new URL(location.href);
  url.searchParams.set("map", picker.value);
  location.assign(url);
};
if (gate) {
  document.title = "SHOOTR — Saffron Gate";
  document.querySelector("h1")!.innerHTML = "SAFFRON<br>GATE<span>.</span>";
  document.querySelector(".desc")!.textContent =
    "From the silk bazaar to the aqueduct. Thirty rivals, one survivor.";
  $("deploy").innerHTML = "<span>▶</span> Enter city";
  document.querySelector(".mapfoot")!.innerHTML = "<i></i> SOUTH GATE";
}
const marks: ReadonlyArray<readonly [string, string, number, number, number]> =
  gate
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
for (const [i, name] of marks) {
  let e = document.createElement("div");
  e.className = "tag";
  e.innerHTML = "<b>" + i + "</b> " + name;
  document.querySelector(".landmarks")!.append(e);
}
function map() {
  const c = $<HTMLCanvasElement>("chart").getContext("2d")!;
  c.fillStyle = "#29322b";
  c.fillRect(0, 0, 320, 144);
  if (gate) {
    for (const b of solids) {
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
  c.strokeStyle = "#444c3e";
  for (let i = -90; i < 250; i += 7) {
    c.beginPath();
    for (let x = 0; x <= 320; x += 3) {
      let y =
        i +
        11 * Math.sin(x / 28 + i / 20) +
        8 * Math.cos(x / 21 - i / 38) +
        0.0006 * (x - 145) ** 2;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  c.strokeStyle = "#aaa487";
  c.lineWidth = 2;
  c.setLineDash([3, 4]);
  c.beginPath();
  for (let [x, y] of [
    [43, 46],
    [87, 33],
    [232, 32],
    [263, 84],
    [195, 116],
    [81, 101],
    [43, 46],
  ])
    c.lineTo(x, y);
  c.stroke();
  c.setLineDash([]);
  for (let [x, y, w, h, color] of [
    [95, 45, 38, 20, "#a07860"],
    [147, 68, 36, 9, "#c79a47"],
    [207, 69, 25, 15, "#6f9295"],
    [71, 76, 13, 11, "#888e78"],
  ] as const) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  c.fillStyle = "#ffd080";
  c.beginPath();
  c.moveTo(157, 107);
  c.lineTo(150, 122);
  c.lineTo(157, 119);
  c.lineTo(164, 122);
  c.fill();
}
map();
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
function play(reset: boolean) {
  if (reset) {
    g = new Game();
    ambient = 0;
  }
  menu = false;
  $("menu").hidden = true;
  $("hud").hidden = false;
  dialog.close();
  ctx ??= new AudioContext();
  void ctx.resume();
  g.paused = true;
  try {
    const req = document.body.requestPointerLock();
    req?.catch(() => paused());
  } catch {
    paused();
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
    case "deploy":
    case "restart":
      play(true);
      break;
    case "resume":
      play(false);
      break;
    case "leave":
      menu = true;
      g = new Game();
      dialog.close();
      $("menu").hidden = false;
      $("hud").hidden = true;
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
          : "<p><b>Crane yard</b> · The fastest crossing. The ore bin drops once, at 00:30. Leave the stripes when the bell rings.</p><p><b>Pump station</b> · Jump the broken stair or exit the lower channel along its side.</p><p><b>Service road</b> · Find the motorbike beside the repair shed. The rim road loops around the hall.</p>",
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
  if (menu) return;
  if (document.pointerLockElement) {
    g.paused = false;
    void ctx?.resume();
  } else if (!dialog.open && !g.result) paused();
});
window.addEventListener("blur", () => {
  if (!menu && !g.paused) paused();
});
document.addEventListener("mousemove", (e) => {
  if (!g.paused) {
    g.p.yaw -= e.movementX * 0.002 * sens;
    g.pitch = Math.max(
      -1.45,
      Math.min(1.45, g.pitch - e.movementY * 0.002 * sens),
    );
  }
});
document.addEventListener("keydown", (e) => {
  if (menu && e.key === "?" && !dialog.open) controls();
  if (g.paused) return;
  keys.add(e.code);
  if (e.code === "KeyR") g.reload();
  if (e.code === "KeyE" && !e.repeat && !g.useCache()) g.mount();
  if (e.code === "Space") e.preventDefault();
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
document.addEventListener("mousedown", (e) => {
  if (!g.paused && e.button === 0) mouse = true;
});
document.addEventListener("mouseup", () => (mouse = false));
let last = performance.now(),
  acc = 0,
  ambient = 0,
  drawMenu = true;
window.addEventListener("resize", () => (drawMenu = true));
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
    });
    acc -= tuning.dt;
  }
  if (!menu || drawMenu) {
    render(g, menu);
    drawMenu = !menu;
    if (menu) {
      marks.forEach(([, , x, y, z], i) => {
        let v = new Vector3(x, y, z).project(camera),
          el = document.querySelectorAll<HTMLElement>(".tag")[i];
        el.style.left = (v.x * 0.5 + 0.5) * 100 + "%";
        el.style.top = (-v.y * 0.5 + 0.5) * 100 + "%";
      });
    }
  }
  if (!menu) {
    $("district").textContent = district(g.p.x, g.p.z).toUpperCase();
    $("alive").textContent = g.alive.length + " / 31 ALIVE";
    $("ammo").textContent = g.ammo + " / " + g.reserve;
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
        (e.x - g.p.x) / 20,
      );
    }
    g.events = [];
    if (g.result && sheet !== "end") result();
    if (!dialog.open) sheet = "";
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV)
  Object.defineProperty(window, "shootrPractice", {
    configurable: true,
    get: () => g,
  });
