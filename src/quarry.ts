export const tuning = {
  limit: 48,
  dt: 1 / 60,
  speed: 6.2,
  gravity: 23,
  jump: 8.4,
  drop: 30,
  clip: 24,
  reload: 1.55,
};
export type Box = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  c: string;
  solid: boolean;
};
export const boxes: Box[] = [];
export function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  solid = false,
) {
  boxes.push({ x, y, z, w, h, d, c, solid });
}
let seed = 73839;
export function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const stone = [
  "#857264",
  "#99816b",
  "#a28c75",
  "#88786b",
  "#b0987e",
  "#796e64",
];
const pick = (a: string[]) => a[Math.floor(rand() * a.length)];
export function floor(x: number, z: number) {
  if (z >= 22) return Math.min(12, Math.floor((z - 22) * 2) * 0.375);
  if (x > 17 && x < 32 && z > -9.5 && z < 17) {
    if (z > 11 && z < 13) return 0;
    return Math.min(3, Math.floor((17 - z) * 2) * 0.3);
  }
  return 0;
}
box(0, -1, 0, 145, 2, 145, "#ac9476");
for (let i = 0; i < 32; i++)
  box(0, i * 0.375 + 0.1875, 22 + i * 0.5 + 0.25, 99, 0.375, 0.5, pick(stone));
box(0, 6, 46, 99, 12, 16, "#a28a70");
for (let i = 0; i < 44; i++) {
  let z = 16.75 - i * 0.5;
  if (z > 11 && z < 13) continue;
  let h = floor(24, z);
  box(24.5, h / 2, z, 15, h, 0.5, "#869294");
}
function pine(x: number, y: number, z: number, h: number) {
  box(x, y + h * 0.23, z, h * 0.1, h * 0.46, h * 0.1, "#594f42");
  for (let k = 0; k < 3; k++)
    box(
      x,
      y + h * (0.43 + k * 0.2),
      z,
      h * (0.58 - k * 0.13),
      h * 0.32,
      h * (0.58 - k * 0.13),
      pick(["#465b50", "#536553", "#394e46", "#61715b"]),
    );
}
for (let layer = 0; layer < 3; layer++)
  for (let x = -145; x <= 145; x += 3.8) {
    let z = -49 - layer * 22;
    let h =
      8 +
      layer * 4 +
      Math.abs(Math.sin(x * 0.031 + layer * 2)) * 17 +
      Math.sin(x * 0.1 + layer) * 5 +
      rand() * 3;
    for (let k = 0; k < 4; k++) {
      let y = (h * (k + 1)) / 4;
      box(x, y / 2, z - k * 3, 4.1, y, 10, pick(stone), Math.abs(x)<52 && z-k*3+5> -49);
    }
    for (let k = 0; k < 3; k++)
      pine(x + rand() * 3, h, z - 9 + rand() * 4, 3 + rand() * 6);
  }
for (let side of [-1, 1])
  for (let z = -45; z < 51; z += 3) {
    let h = 9 + Math.sin(z * 0.11) * 4 + rand() * 3;
    box(side * 55, h / 2, z, 12, h, 3.5, pick(stone));
    pine(side * (53 + rand() * 4), h, z, 4 + rand() * 6);
  }
for (let i = 0; i < 2000; i++) {
  let x = rand() * 94 - 47,
    z = rand() * 88 - 44;
  box(
    x,
    floor(x, z) + 0.018,
    z,
    rand() * 0.8 + 0.15,
    0.03,
    rand() * 0.5 + 0.12,
    pick(stone),
  );
}
const wall = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
) => box(x, y, z, w, h, d, c, true);
const iron = "#414b48",
  rust = "#984b36",
  yellow = "#e5a52d";
function windows(x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    box(x + i * 1.5, y, z, 1.25, 2, 0.12, "#ffb052");
    box(x + i * 1.5, y, z + 0.08, 1.3, 0.13, 0.1, iron);
  }
}
wall(-17, 5, -24, 19, 10, 0.8, rust);
wall(-26.5, 5, -17, 0.8, 10, 15, rust);
wall(-7.5, 5, -17, 0.8, 10, 15, rust);
for (let x of [-24, -10]) wall(x, 4.6, -9.5, 4.8, 9.2, 0.8, rust);
wall(-17, 8, -9.5, 19, 3.6, 0.8, rust);
windows(-24, 8, -9, 10);
wall(-17, 10, -17, 20, 1, 16, iron);
wall(-17, 10.8, -17, 15, 0.9, 12, "#60625a");
for (let i = 0; i < 90; i++) {
  let x = -26 + rand() * 18,
    y = rand() * 9;
  if (Math.abs(x + 17) > 4.7 || y > 6.5)
    wall(x, y, -9.04, 0.4 + rand(), 0.25, 0.06, pick(["#ab6043", "#823e31"]));
}
for (let i = 0; i < 11; i++)
  wall(
    -24,
    10 + i * 1.6,
    -21,
    3.4 - i * 0.1,
    1.61,
    3.4 - i * 0.1,
    i === 8 || i === 10 ? "#c4b194" : "#925740",
  );
wall(-17, 2, -23, 5, 4, 0.5, "#ff8b36");
for (let x of [-4, 11])
  for (let z of [-5, 5]) {
    wall(x, 5.8, z, 1, 11.6, 1, yellow);
    wall(x, 0.6, z, 2, 1.2, 2, iron);
  }
for (let x of [-4, 11]) {
  wall(x, 12, 0, 1.25, 1, 12, yellow);
  for (let z = -5; z < 5; z++)
    wall(x, 3 + (z + 5) * 0.66, z, 0.35, 1.1, 0.9, yellow);
}
for (let z of [-3, 3]) {
  wall(4, 12.1, z, 24, 0.55, 0.8, yellow);
  wall(4, 14.2, z, 24, 0.55, 0.8, yellow);
  for (let i = 0; i < 31; i++)
    wall(
      -7 + i * 0.75,
      12.65 + (i % 4 < 2 ? i % 2 : 1 - (i % 2)) * 1,
      z,
      0.8,
      1,
      0.55,
      yellow,
    );
}
wall(10, 14.2, 0, 4, 2.3, 4, yellow);
wall(10, 14.5, 2.08, 3.3, 1.2, 0.1, "#344e54");
export const footprint = { x: 3, z: 0, w: 5, d: 5 };
for (let i = 0; i < 10; i++)
  box(0.75 + i * 0.5, 0.052, 0, 0.48, 0.07, 5, i % 2 ? yellow : iron);
wall(18, 5, -5, 0.65, 4, 9, "#457783");
wall(31, 5, -5, 0.65, 4, 9, "#3e6976");
wall(24.5, 7.4, -5, 14, 0.9, 12, "#426b77");
for (let x of [18, 31])
  for (let z of [-10, 0]) wall(x, 3.3, z, 0.6, 6.6, 0.6, iron);
wall(24.5, 1.5, -7, 14, 3, 5, "#899594");
wall(24.5, 2.8, -12, 4, 1, 6, "#547f84");
box(24.5, 1.4, -15, 3, 2.8, 1, "#77b3b2");
box(24, 0.06, -26, 7, 0.1, 23, "#528e94");
for (let i = 0; i < 100; i++)
  box(
    21 + rand() * 6,
    0.13,
    -16 - rand() * 20,
    rand() * 1.8,
    0.03,
    0.12,
    "#89b5af",
  );
wall(-38, 2.6, 8, 0.65, 5.2, 10, "#707e70");
wall(-34, 2.6, 3, 8, 5.2, 0.6, "#708173");
wall(-34, 5.3, 8, 10, 0.7, 11, iron);
for (let z of [4, 12]) wall(-30, 2.5, z, 0.4, 5, 0.4, iron);
for (let [x, z] of [
  [-11, 4],
  [-18, 10],
  [14, -18],
  [-34, -15],
  [5, -30],
  [35, 13],
  [-8, -33],
]) {
  wall(x, 1.2, z, 3.5, 2.4, 2.5, "#956e48");
  for (let a of [-1.3, 1.3])
    wall(x + a, 1.2, z + 1.27, 0.24, 2.4, 0.1, "#554f43");
}
for (let x of [-39, 39]) box(x, 0.045, -5, 7, 0.08, 58, "#9a8772");
for (let z of [-33, 19]) box(0, 0.045, z, 78, 0.08, 6, "#9a8772");
// Furnace charging bays and clerestory roof.
for (let z of [-13, -18, -23]) {
  wall(-17, 10.9, z, 17, 1.6, 2.7, "#575e57");
  wall(-17, 11, z + 1.38, 14, 0.85, 0.1, "#beaa81");
  for (let x of [-25, -9]) {
    wall(x, 2.5, z, 1.4, 5, 2.8, "#584c42");
    wall(x + (x === -25 ? 0.75 : -0.75), 2, z, 0.12, 1.6, 1.8, "#ffad54");
    wall(x, 5.3, z, 1.7, 0.7, 3.1, "#70604c");
  }
  wall(-17, 8.4, z, 18, 0.55, 0.45, "#4f4540");
}
for (let x of [-19.5, -14.5]) wall(x, 0.09, -12, 0.16, 0.18, 19, "#605d51");
for (let z = -21; z < -1; z += 1.5)
  wall(-17, 0.04, z, 5.6, 0.08, 0.3, "#746553");
for (let k = 0; k < 7; k++)
  box(
    -24 - k * 0.72,
    27.4 + k * 0.49,
    -21,
    1.3 + k * 0.19,
    0.85,
    1.3,
    "#aca89a",
  );
for (let z of [-8, -4, 0]) {
  wall(24.5, 7.99, z, 13.9, 0.22, 0.2, "#759396");
  wall(30.5, 5.3, z, 0.55, 3.9, 0.48, "#749098");
}
for (let x of [19.5, 29.5]) {
  wall(x, 4.05, -6.4, 1.8, 2.1, 3, "#527878");
  wall(x, 5.2, -6.4, 1.35, 0.3, 2.4, "#a2a692");
  wall(x, 4.1, -10.2, 1, 0.85, 5, "#678180");
  for (let z of [-9, -11.5]) wall(x, 4.1, z, 1.16, 1.04, 0.3, "#414e49");
}
for (let z = -36; z < -16; z += 2.6)
  for (let x of [20, 28]) wall(x, 0.42, z, 0.65, 0.84, 2.65, "#807d6e");
for (let i = 0; i < 8; i++)
  wall(30.9, 4 + i * 0.35, -1.5, 0.2, 0.16, 1, "#dfac64");
for (let x = -28; x <= 28; x += 4) {
  if (Math.abs(x) < 5) continue;
  wall(x, 12.65, 39, 0.18, 1.3, 0.18, "#6f6552");
  if (x < 28 && x !== -8) wall(x + 2, 13.14, 39, 4, 0.16, 0.16, "#857561");
}
for (let z of [-12, 12])
  for (let x of [-6, 8, 15]) {
    wall(x, 0.5, z, 0.4, 1, 0.4, "#a39a7b");
    wall(x, 0.8, z, 0.42, 0.26, 0.42, "#c79c43");
  }
for (let i = 0; i < 26; i++) {
  let x = rand() * 36 - 18,
    z = 36 + rand() * 10;
  if (Math.abs(x) < 3) continue;
  wall(
    x,
    12 + rand() * 0.4,
    z,
    1 + rand() * 2,
    0.5 + rand(),
    1 + rand(),
    "#7b7667",
  );
}
export const solids = boxes.filter((b) => b.solid);
export function district(x: number, z: number) {
  return z > 22
    ? "Ridge overlook"
    : x > 16
      ? "Pump station"
      : x < -28
        ? "Service road"
        : x < -6 && z < -7
          ? "Furnace floor"
          : "Crane yard";
}
