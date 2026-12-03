import "./style.css";
import { Race, dt } from "./model.ts";
import { length, track } from "./track.ts";
import { draw, colors } from "./view.ts";
const $ = (id: string) => document.getElementById(id)!;
let race = new Race(),
  running = false,
  last = performance.now(),
  acc = 0,
  lastImpact = 0;
const keys = new Set<string>(),
  dialog = document.querySelector("dialog")!,
  map = ($("route") as HTMLCanvasElement).getContext("2d")!;
const path = new Path2D();
function coords(s: number) {
  const p = track(s);
  return [13 + p.x * 0.5, 60 + p.z * 0.33];
}
for (let i = 0; i <= 200; i++) {
  const [x, y] = coords((length * i) / 200);
  if (!i) path.moveTo(x, y);
  else path.lineTo(x, y);
}
function clock(t: number) {
  return Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0");
}
let audio: AudioContext | undefined,
  engine: OscillatorNode | undefined,
  gain: GainNode | undefined;
function sound() {
  if (!audio) {
    audio = new AudioContext();
    engine = audio.createOscillator();
    gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    filter.frequency.value = 440;
    engine.type = "sawtooth";
    engine.connect(filter).connect(gain).connect(audio.destination);
    gain.gain.value = 0.025;
    engine.start();
  }
  void audio.resume();
}
function sheet(title: string, detail: string, actions: [string, string][]) {
  $("title").textContent = title;
  $("detail").textContent = detail;
  $("buttons").replaceChildren();
  for (const [id, label] of actions) {
    const b = document.createElement("button");
    b.id = id;
    b.textContent = label;
    $("buttons").append(b);
  }
  if (!dialog.open) dialog.showModal();
}
function start() {
  race = new Race(Number(($("laps") as HTMLInputElement).value));
  lastImpact = 0;
  $("dash").classList.remove("critical");
  running = true;
  keys.clear();
  acc = 0;
  last = performance.now();
  dialog.close();
  $("paddock").hidden = true;
  $("dash").hidden = false;
  sound();
}
function pause() {
  if (!running || race.done || race.paused) return;
  race.paused = true;
  keys.clear();
  void audio?.suspend();
  sheet("Race paused", "Quarry Grand Prix", [
    ["resume", "Resume"],
    ["restart", "Restart"],
    ["exit", "Arcade"],
  ]);
}
function resume() {
  dialog.close();
  race.paused = false;
  last = performance.now();
  sound();
}
document.addEventListener("click", (e) => {
  switch ((e.target as HTMLElement).closest("button")?.id) {
    case "start":
      if (!($("laps") as HTMLInputElement).reportValidity()) break;
    case "restart":
      start();
      break;
    case "help":
      sheet(
        "Controls",
        "W / ↑   Accelerate\nS / ↓   Brake / reverse\nA D / ← →   Steer\nShift or Space   Boost when charged\nP   Request or cancel a pit stop on the next approach\nEsc   Pause",
        [["back", "Back"]],
      );
      break;
    case "back":
      dialog.close();
      break;
    case "resume":
      resume();
      break;
    case "exit":
      location.assign("./");
      break;
  }
});
document.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (running && !dialog.open) {
      e.preventDefault();
      pause();
    }
    return;
  }
  if (running && !dialog.open) {
    e.preventDefault();
    if (e.code === "KeyP" && !e.repeat && race.player.pitOrigin === null)
      race.player.pitRequested = !race.player.pitRequested;
    keys.add(e.code);
  }
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  if (race.done) return;
  if (running) resume();
  else dialog.close();
});
let previewDirty = true;
window.addEventListener("resize", () => (previewDirty = true));
function frame(now: number) {
  const elapsed = Math.min(0.16, (now - last) / 1000);
  last = now;
  if (!running) {
    if (previewDirty) {
      draw(race, true);
      previewDirty = false;
    }
  } else if (!race.paused && !race.done) {
    acc += elapsed;
    while (acc >= dt) {
      race.step({
        gas: keys.has("KeyW") || keys.has("ArrowUp"),
        brake: keys.has("KeyS") || keys.has("ArrowDown"),
        steer:
          Number(keys.has("KeyD") || keys.has("ArrowRight")) -
          Number(keys.has("KeyA") || keys.has("ArrowLeft")),
        boost:
          keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("Space"),
      });
      acc -= dt;
    }
    draw(race, false, race.done ? 1 : acc / dt, elapsed);
    const c = race.player,
      pos = race.order.indexOf(c) + 1;
    $("place").textContent = pos + " / 20";
    $("lap").textContent =
      "LAP " +
      Math.max(1, Math.min(race.laps, Math.floor(c.s / length) + 1)) +
      " / " +
      race.laps;
    $("speed").textContent =
      (c.v < -0.05 ? "R " : "") + Math.round(Math.abs(c.v) * 3.6);
    $("timer").textContent = clock(race.time);
    $("energy").textContent =
      c.boostLeft > 0
        ? "BOOST ACTIVE"
        : c.charge >= 1
          ? "BOOST READY · SHIFT"
          : "CHARGING " + Math.floor(c.charge * 100) + "%";
    $("meter").style.width =
      100 * (c.boostLeft > 0 ? c.boostLeft / 2.4 : c.charge) + "%";
    $("signal").textContent =
      race.lights > 0
        ? String(Math.ceil(race.lights))
        : race.time < 1
          ? "GO"
          : "";
    $("condition").textContent = "DAMAGE " + c.damage.toFixed(1) + "%";
    $("pit-status").textContent =
      c.serviceLeft > 0
        ? "REPAIR · " + c.serviceLeft.toFixed(1) + "s"
        : c.pitOrigin !== null
          ? "PIT LIMITER"
          : c.pitRequested
            ? "PIT REQUESTED · P TO CANCEL"
            : "P · REQUEST PIT";
    $("dash").classList.toggle("critical", c.damage > 80);
    if (engine && audio && gain) {
      engine.frequency.setTargetAtTime(
        45 +
          (Math.abs(c.v) % 14) * 4 +
          Math.abs(c.v) * 0.68 +
          (c.boostLeft ? 24 : 0),
        audio.currentTime,
        0.07,
      );
      if (c.impact > lastImpact + 0.05)
        gain.gain.setValueAtTime(0.075, audio.currentTime);
      gain.gain.setTargetAtTime(0.026, audio.currentTime, 0.09);
    }
    lastImpact = c.impact;
    map.clearRect(0, 0, 175, 130);
    map.strokeStyle = "#a4af9b";
    map.lineWidth = 3;
    map.stroke(path);
    for (const a of [...race.cars.filter((a) => a !== c), c]) {
      if (a.disqualified) continue;
      const [x, y] = coords(a.s);
      map.beginPath();
      map.arc(x, y, a === c ? 4 : 2, 0, Math.PI * 2);
      map.fillStyle = a === c ? "#fff2b1" : colors[a.id % colors.length];
      map.fill();
    }
    if (race.done) {
      void audio?.suspend();
      sheet(
        c.disqualified ? "Disqualified" : "Chequered flag",
        c.disqualified
          ? "100% damage · Race ended at " + clock(race.time)
          : "Finished P" +
              pos +
              " of 20\nRace time " +
              clock(c.finish) +
              " · Best lap " +
              clock(c.best),
        [
          ["restart", "Race again"],
          ["exit", "Arcade"],
        ],
      );
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (import.meta.env.DEV)
  Object.defineProperty(window, "racrrPractice", { get: () => race });
