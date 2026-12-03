import type { Box } from "./quarry.ts";
export const gateBoxes: Box[] = [];
const limestone = "#d6ab80",
  sand = "#e6c9a3",
  red = "#b96343",
  teal = "#448780",
  dark = "#4a5148";
function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  solid = false,
) {
  gateBoxes.push({ x, y, z, w, h, d, c, solid });
}
function pier(
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  c: string,
) {
  box(x, h / 2, z, w, h, d, c, true);
}
function house(
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  c: string,
) {
  pier(x, z, w, d, h, c);
  box(x, h + 0.28, z, w + 0.65, 0.56, d + 0.65, sand);
  box(x, h + 0.7, z, w - 0.8, 0.4, d - 0.8, red);
  for (let i = x - w / 2 + 1.6; i < x + w / 2 - 0.8; i += 3) {
    box(i, h * 0.61, z + d / 2 + 0.04, 1.2, 1.8, 0.12, dark);
    box(i, h * 0.61 + 1, z + d / 2 + 0.14, 1.6, 0.23, 0.4, sand);
  }
  box(x, 1.6, z + d / 2 + 0.08, 1.8, 3.2, 0.16, "#536e63");
}
function palm(x: number, z: number, h: number) {
  pier(x, z, 0.65, 0.65, h, "#917051");
  for (let k = 0; k < 4; k++) {
    let dx = [1, -1, 0, 0][k],
      dz = [0, 0, 1, -1][k];
    box(
      x + dx * 1.5,
      h,
      z + dz * 1.5,
      1 + Math.abs(dx) * 2,
      0.55,
      1 + Math.abs(dz) * 2,
      "#668354",
    );
    box(x + dx * 3, h - 0.53, z + dz * 3, 1.2, 0.7, 1.2, "#708f59");
  }
}
function stall(x: number, z: number, c: string) {
  for (let i of [-3, 3])
    for (let j of [-2, 2]) pier(x + i, z + j, 0.25, 0.25, 3.3, dark);
  for (let k = 0; k < 7; k++)
    box(x - 3 + k, 3.45, z, 1, 0.28, 5, k % 2 ? sand : c, true);
  pier(x, z, 4.4, 1.55, 1.05, "#896247");
  for (let k = 0; k < 4; k++)
    box(x - 1.6 + k, 1.26, z, 0.66, 0.42, 0.85, k % 2 ? "#bc8c39" : "#9b523b");
}
export const gateFloor = (_x: number, z: number) =>
  Math.min(5, Math.max(0, Math.floor((-z - 63) * 2) * 0.25));
box(0, -1, 0, 182, 2, 182, "#bda381");
for (let i = 0; i < 20; i++)
  box(
    0,
    (i + 1) * 0.125,
    -63.25 - i * 0.5,
    168,
    (i + 1) * 0.25,
    0.5,
    limestone,
  );
box(0, 2.5, -79, 168, 5, 12, sand);
for (let a of [-84, 84]) {
  pier(a, 0, 2, 170, 9, limestone);
  pier(0, a, 170, 2, 11, limestone);
}
for (let i = -80; i < 84; i += 8)
  for (let side of [-1, 1]) {
    pier(side * 84, i, 3, 2.6, 10, sand);
    pier(i, side * 84, 2.6, 3, 12, sand);
  }
// Street fronts follow the bend of the bazaar, then break into larger civic courts.
const blocks = [
  [-72, 5, 9, 30, 7, red],
  [-36, -11, 12, 15, 10, limestone],
  [-66, -18, 13, 10, 6, sand],
  [-39, 14, 10, 12, 8, sand],
  [-16, -6, 9, 18, 10, limestone],
  [15, 12, 13, 9, 7, red],
  [14, -17, 16, 8, 11, limestone],
  [34, -4, 9, 16, 7, sand],
  [68, -7, 12, 21, 10, red],
  [38, 14, 11, 8, 5, limestone],
  [-68, 51, 9, 27, 11, sand],
  [-38, 64, 15, 10, 7, red],
  [-40, 39, 10, 14, 5, limestone],
  [-16, 54, 8, 20, 7, red],
  [17, 65, 11, 13, 8, limestone],
  [67, 46, 10, 26, 9, red],
  [39, 69, 15, 8, 5, sand],
  [-69, -51, 10, 17, 9, limestone],
  [-39, -42, 15, 9, 6, red],
  [3, -60, 19, 7, 12, sand],
  [-15, -41, 9, 13, 9, limestone],
  [40, -41, 10, 13, 6, red],
  [65, -58, 13, 12, 8, limestone],
] as const;
for (const [x, z, w, d, h, c] of blocks) {
  house(x, z, w, d, h, c);
  for (let i = x - w / 2 + 1.6; i < x + w / 2 - 0.8; i += 3) {
    box(i - 0.79, h * 0.61, z + d / 2 + 0.12, 0.35, 1.7, 0.18, teal);
  }
  if (h >= 9) {
    box(x, h * 0.45, z + d / 2 + 0.7, w * 0.72, 0.35, 1.6, sand, true);
    box(x, h * 0.45 + 0.7, z + d / 2 + 1.45, w * 0.72, 0.19, 0.18, dark);
    for (let i = -2; i <= 2; i++)
      box(
        x + i * w * 0.15,
        h * 0.45 + 0.36,
        z + d / 2 + 1.45,
        0.1,
        0.64,
        0.1,
        dark,
      );
  }
}
// The bathhouse drum and domes are built up in stepped octagonal courses.
function dome(x: number, z: number, r: number, base: number, c: string) {
  for (let k = 0; k < 6; k++) {
    let width = r * Math.sqrt(1 - (k / 6) ** 2);
    for (let row = -3; row <= 3; row++)
      box(
        x,
        base + k * 0.8,
        z + (row * width) / 3.5,
        2 * width * (1 - Math.abs(row) * 0.115),
        0.83,
        width / 3.5 + 0.04,
        c,
      );
  }
}
house(57, 8, 15, 10, 6, sand);
dome(57, 8, 6, 7, teal);
for (let x of [-9, 10]) {
  house(x, -61, 4.8, 6, 14, limestone);
  for (let i = -1; i <= 1; i++) box(x + i * 1.65, 15.6, -58.1, 1, 1.5, 1, sand);
}
for (let x of [47, 58, 66]) {
  const h = 4 + (x % 3);
  pier(x, -46, 4.8, 4.8, h, red);
  dome(x, -46, 3, h + 0.4, "#ae6449");
  box(x, h + 5, -46, 1.4, 3.2, 1.4, dark);
  box(x, 1.2, -43.55, 2.3, 2, 0.15, "#563f32");
}
for (let z of [-12, 4, 18]) {
  box(-52, 5.8, z, 18, 0.12, 0.12, dark);
  for (let j = 0; j < 6; j++)
    box(
      -59 + j * 2.6,
      5.25,
      z,
      0.95,
      1.05,
      0.11,
      [teal, red, "#d4a442"][j % 3],
    );
}
// Portico with three open approaches provides a sheltered cross-square flank.
box(-15, 5.2, 12, 15, 0.65, 8, sand, true);
for (let x of [-21, -15, -9])
  for (let z of [9, 15]) {
    pier(x, z, 0.9, 0.9, 5, limestone);
    box(x, 4.5, z, 1.6, 0.7, 1.6, sand, true);
  }
for (let a of [-76, -26, 26, 76]) {
  box(a, 0.025, 6, 6, 0.05, 136, "#cfb899");
  if (a > -63) box(0, 0.025, a, 160, 0.05, 6, "#cfb899");
}
// Signal tower, stacked lantern and stepped copper roof.
pier(0, 0, 6, 6, 19, limestone);
for (let y of [4, 11, 18]) box(0, y, 0, 7, 0.6, 7, sand);
for (let x of [-2.6, 2.6])
  for (let z of [-2.6, 2.6]) box(x, 21, z, 1, 5, 1, red);
for (let k = 0; k < 5; k++)
  box(0, 23.7 + k * 0.7, 0, 8 - k * 1.45, 0.8, 8 - k * 1.45, teal);
for (let side of [-1, 1]) {
  for (let z of [-8, 7, 21]) stall(-52 + side * 7, z, side > 0 ? teal : red);
  for (let z of [38, 50, 62]) palm(side * 6, z, 6 + Math.abs(z % 3));
}
// Aqueduct spans a covered east-west route on the northern terrace.
for (let x = -72; x <= 72; x += 12) {
  box(x, 10, -76, 2.8, 10, 4, limestone, true);
  box(x, 14, -76, 5, 2, 4, sand, true);
}
box(0, 16, -76, 150, 2.5, 4.4, sand, true);
box(0, 17.5, -76, 151, 0.6, 5.2, teal);
// Freight sheds: walk beneath the trusses between the loading bays.
for (let z of [41, 58]) {
  box(52, 6.2, z, 18, 0.65, 10, "#67716b", true);
  for (let x of [44, 60])
    for (let a of [-4, 4]) pier(x, z + a, 0.6, 0.6, 6.1, dark);
  for (let x of [47, 57]) pier(x, z, 3, 3, 2.2, "#956b46");
}
for (let [x, z] of [
  [52, 0],
  [-52, -52],
  [-52, 52],
  [0, -52],
  [52, -52],
]) {
  for (let a of [-7, 7]) {
    palm(x + a, z - 4, 6);
    pier(x + a, z + 4, 3, 1.2, 1.05, sand);
  }
  box(x, 0.32, z, 6, 0.64, 4, teal, true);
  box(x, 0.68, z, 5, 0.1, 3, "#86b9ad");
}
for (let x = -144; x <= 144; x += 8) {
  const h = 18 + Math.abs(Math.sin(x * 0.047)) * 28;
  box(x, h / 2, -107 - Math.abs(x % 11), 10, h, 19, "#b59174");
}
export function gateDistrict(x: number, z: number) {
  if (z < -63) return "Aqueduct walk";
  const names = [
    ["Cistern court", "North garrison", "Potters’ yard"],
    ["Silk bazaar", "Lantern square", "Palm baths"],
    ["Caravan inn", "South gate", "Freight exchange"],
  ];
  return names[z < -25 ? 0 : z > 25 ? 2 : 1][x < -25 ? 0 : x > 25 ? 2 : 1];
}
// A blind cut through the caravan inn opens behind the west stalls.
for (let x of [-57, -47]) pier(x, 52, 1.2, 20, 4.2, red);
box(-52, 4.4, 52, 12, 0.6, 20, limestone, true);
pier(-54.8, 45, 4, 1.2, 3.4, red);
pier(-49.1, 58, 3, 1.1, 3.4, red);
// Staggered luggage gives a jump route onto the customs canopy.
for (const [x, h] of [
  [31, 1.1],
  [34, 2.25],
  [37, 3.35],
]) {
  pier(x, 25, 3, 3, h, "#9d724c");
  box(x, h - 0.25, 25, 3.02, 0.14, 3.02, dark);
}
box(40, 3.4, 25, 5, 0.55, 7, teal, true);
// The supply chest sits in a notch exposed to the bazaar and square.
pier(-8, 9, 2, 1.1, 1.15, teal);
box(-8, 1.18, 9, 2.1, 0.15, 1.2, "#deb45b", true);
// Sample walkable lanes and connect adjacent unobstructed steps for bots.
const obstacles = gateBoxes.filter((b) => b.solid);
function fits(x: number, z: number) {
  const y = gateFloor(x, z);
  return obstacles.every(
    (b) =>
      y >= b.y + b.h / 2 ||
      y + 1.85 < b.y - b.h / 2 ||
      Math.abs(x - b.x) > b.w / 2 + 0.5 ||
      Math.abs(z - b.z) > b.d / 2 + 0.5,
  );
}
export const gateNodes: number[][] = [],
  gateLinks: number[][] = [];
const ids = new Map<string, number>();
for (let z = -78; z <= 78; z += 6)
  for (let x = -78; x <= 78; x += 6)
    if (fits(x, z)) {
      ids.set([x, z].join(), gateNodes.length);
      gateNodes.push([x, z]);
      gateLinks.push([]);
    }
gateNodes.forEach(([x, z], i) => {
  for (let [dx, dz] of [
    [6, 0],
    [-6, 0],
    [0, 6],
    [0, -6],
  ]) {
    let id = ids.get([x + dx, z + dz].join());
    if (
      id !== undefined &&
      [1, 2, 3, 4, 5].every((k) => fits(x + (dx * k) / 6, z + (dz * k) / 6))
    )
      gateLinks[i].push(id);
  }
});
// Remove isolated samples so every spawn and sound investigation uses the same road network.
for (let i = gateLinks.length - 1; i >= 0; i--)
  if (!gateLinks[i].length) {
    gateNodes.splice(i, 1);
    gateLinks.splice(i, 1);
    for (const edges of gateLinks)
      for (let j = 0; j < edges.length; j++) if (edges[j] > i) edges[j]--;
  }
export function cityRoute(start: number, end: number) {
  const prev = new Int32Array(gateLinks.length).fill(-1),
    queue = [start];
  prev[start] = start;
  for (let k = 0; k < queue.length && prev[end] < 0; k++)
    for (const next of gateLinks[queue[k]])
      if (prev[next] < 0) {
        prev[next] = queue[k];
        queue.push(next);
      }
  let path: number[] = [];
  for (let at = end; at !== start && prev[at] >= 0; at = prev[at])
    path.push(at);
  return path.reverse();
}
