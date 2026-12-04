import "./style.css";
import { Race, dt } from "./model.ts";
import { bike, course, eventName } from "./event.ts";
const { length, track } = course;
import { draw, colors } from "./view.ts";
const $ = (id: string) => document.getElementById(id)!;
$(bike ? "bikes" : "cars").setAttribute("aria-current", "page");
if (bike) {
  document.title = "RACRR — Beacon Coast GP";
  $("event-title").innerHTML = "BEACON<br>COAST GP<span>.</span>";
  $("event-grid").textContent =
    "20 riders · " + (length / 1000).toFixed(1) + " km coastal circuit";
  $("sheet-event").textContent = "RACRR / BEACON COAST GP";
  $("pit-status").hidden = true;
}
const lapInput = $("laps") as HTMLInputElement;
const lapParam = new URLSearchParams(location.search).get("laps");
if (lapParam && /^[1-9]\d?$/.test(lapParam)) lapInput.value = lapParam;
function updateTileLinks() {
  document
    .querySelectorAll<HTMLAnchorElement>(".race-choice a")
    .forEach((link) => {
      const url = new URL(link.href);
      if (lapInput.validity.valid) url.searchParams.set("laps", lapInput.value);
      link.href = url.href;
    });
}
lapInput.addEventListener("input", updateTileLinks);
updateTileLinks();
let race = new Race(undefined, bike),
  running = false,
  last = performance.now(),
  acc = 0,
  lastImpact = 0;
const keys = new Set<string>(),
  dialog = document.querySelector("dialog")!,
  map = ($("route") as HTMLCanvasElement).getContext("2d")!;
// Positions are the fixed rows. A racer's starting grid ID supplies its name
// even when overtakes or pit stops move it to another row.
const standingRows = race.cars.map((_, index) => {
  const row = ($("standings-rows") as HTMLTableSectionElement).insertRow();
  row.insertCell().textContent = String(index + 1);
  const name = row.insertCell();
  return { row, name, gap: row.insertCell(), racerId: -1 };
});
const path = new Path2D();
function coords(s: number) {
  const p = track(s);
  return bike
    ? [14 + p.x * 0.116, 65 + p.z * 0.097]
    : [13 + p.x * 0.5, 60 + p.z * 0.33];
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
  race = new Race(Number(($("laps") as HTMLInputElement).value), bike);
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
  if (!running || race.player.finish || race.paused) return;
  race.paused = true;
  keys.clear();
  void audio?.suspend();
  sheet("Race paused", eventName, [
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
        bike
          ? "W / ↑   Accelerate\nS / ↓   Brake before turn-in\nA D / ← →   Lean and steer\nShift or Space   Hold for wheelie boost\nCollision   Remount in 3 seconds\nEsc   Pause"
          : "W / ↑   Accelerate\nS / ↓   Brake / reverse\nA D / ← →   Steer\nShift or Space   Hold to boost; release to recharge\nP   Request or cancel a pit stop on the next approach\nEsc   Pause",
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
    if (
      !bike &&
      e.code === "KeyP" &&
      !e.repeat &&
      race.player.pitOrigin === null
    )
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
  if (race.player.finish) return;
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
      order = race.order,
      pos = order.indexOf(c) + 1;
    order.forEach((racer, index) => {
      const entry = standingRows[index];
      const leader = order[0];
      const lapsDown = Math.floor((leader.s - racer.s) / length);
      const seconds = race.gapToLeader(racer, leader);
      const gap = index === 0 ? "Leader"
        : lapsDown > 0 && !racer.finish ? "+" + lapsDown + (lapsDown === 1 ? " lap" : " laps")
        : seconds === undefined ? "—" : "+" + seconds.toFixed(3);
      if (entry.gap.textContent !== gap) entry.gap.textContent = gap;
      if (entry.racerId === racer.id) return;
      entry.racerId = racer.id;
      entry.name.textContent =
        "Grid " + (racer.id + 1) + (racer === c ? " · You" : "");
      entry.row.classList.toggle("own-racer", racer === c);
    });
    $("place").textContent = pos + " / 20";
    $("lap").textContent =
      (c.s >= (race.laps - 1) * length ? "FINAL LAP " : "LAP ") +
      Math.max(1, Math.min(race.laps, Math.floor(c.s / length) + 1)) +
      " / " +
      race.laps;
    $("speed").textContent =
      (c.v < -0.05 ? "R " : "") + Math.round(Math.abs(c.v) * 3.6);
    $("timer").textContent = clock(c.finish || race.time);
    $("energy").textContent =
      !race.boostUnlocked(c) ? "BOOST UNLOCKS HALFWAY · LAP 1" : c.damage >= 100
        ? "LIMP MODE · 25% SPEED"
        : pos === 1 && c.boostLeft === 0
          ? "P1 · BOOST LOCKED · " + Math.floor(c.charge * 100) + "%"
          : c.boostLeft > 0
            ? bike
              ? "WHEELIE BOOST · " + c.boostLeft.toFixed(1) + "s"
              : "BOOST · " + c.boostLeft.toFixed(1) + "s"
            : c.charge >= 1
              ? "BOOST READY · SHIFT"
              : "BOOST " + Math.floor(c.charge * 100) + "% · HOLD SHIFT";
    $("meter").style.width = 100 * c.charge + "%";
    $("signal").textContent =
      race.lights > 0
        ? String(Math.ceil(race.lights))
        : race.time < 1
          ? "GO"
          : "";
    $("condition").textContent = bike
      ? c.fallTicks
        ? "REMOUNT IN " + (c.fallTicks / 60).toFixed(1) + " s"
        : "LEAN " + Math.round((Math.abs(c.lean) * 180) / Math.PI) + "°"
      : "DAMAGE " + c.damage.toFixed(1) + "%";
    $("pit-status").textContent = bike
      ? (c.gripWarningTime > 0 ? "LOW GRIP · BRAKE" : "")
      : c.serviceLeft > 0
        ? "REPAIR · " + c.serviceLeft.toFixed(1) + "s"
        : c.pitOrigin !== null
          ? "PIT LIMITER"
          : c.pitRequested
            ? "PIT REQUESTED · P TO CANCEL"
            : "P · REQUEST PIT";
    $("dash").classList.toggle("critical", c.damage > 80);
    if (engine && audio && gain) {
      engine.frequency.setTargetAtTime(
        (bike ? 85 : 45) +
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
      const [x, y] = coords(a.s);
      map.beginPath();
      map.arc(x, y, a === c ? 4 : 2, 0, Math.PI * 2);
      map.fillStyle = a === c ? "#fff2b1" : colors[a.id % colors.length];
      map.fill();
    }
    if (c.finish && !dialog.open) {
      void audio?.suspend();
      sheet(
        "Chequered flag",
        "Classified P" +
          pos +
          " of 20\nRace time " +
          clock(c.finish) +
          (Number.isFinite(c.best) ? " · Best lap " + clock(c.best) : ""),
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
