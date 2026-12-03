import { Curve, Vector3 } from "three";
// Quarry GP starts on the pit straight, climbs through the esses and doubles
// back around the hairpin before the sweeping return to the grandstand.
const quarryPoints = [
  [0, 0, 70],
  [0, 0, 10],
  [0, 0, -48],
  [15, 1, -105],
  [64, 4, -134],
  [118, 6, -117],
  [144, 9, -72],
  [176, 12, -57],
  [193, 12, -95],
  [215, 11, -143],
  [258, 8, -150],
  [281, 6, -116],
  [260, 5, -75],
  [237, 3, -31],
  [253, 1, 22],
  [290, 0, 62],
  [277, 0, 99],
  [245, 0, 102],
  [212, 2, 72],
  [179, 4, 71],
  [157, 5, 108],
  [127, 4, 163],
  [66, 1, 184],
  [18, 0, 173],
  [1, 0, 150],
  [0, 0, 112],
];
// A periodic cubic B-spline keeps both tangent and curvature continuous,
// including the join on the pit straight.
class Circuit extends Curve<Vector3> {
  points: number[][];
  constructor(points: number[][]) {
    super();
    this.points = points;
  }
  getPoint(t: number, target = new Vector3()) {
    const controls = this.points;
    const segment = t * controls.length;
    const i = Math.floor(segment),
      u = segment - i;
    const weights = [
      (1 - u) ** 3,
      3 * u ** 3 - 6 * u * u + 4,
      -3 * u ** 3 + 3 * u * u + 3 * u + 1,
      u ** 3,
    ];
    target.set(0, 0, 0);
    for (let j = 0; j < 4; j++) {
      const [x, y, z] =
        controls[(i + j - 1 + controls.length) % controls.length];
      const w = weights[j] / 6;
      target.x += x * w;
      target.y += y * w;
      target.z += z * w;
    }
    return target;
  }
}
function makeCourse(pointsData: number[][], count: number) {
  const curve = new Circuit(pointsData);
  curve.arcLengthDivisions = 3000;
  const length = curve.getLength();
  const interval = length / count,
    points = curve.getSpacedPoints(count);
  const samples = points.slice(0, -1).map((p, i) => {
    const next = points[(i + 1) % count],
      prev = points[(i + count - 1) % count],
      t = next.clone().sub(prev).normalize();
    return { x: p.x, y: p.y, z: p.z, tx: t.x, tz: t.z, slope: t.y, k: 0 };
  });
  for (let i = 0; i < count; i++) {
    const a = samples[(i + count - 1) % count],
      b = samples[(i + 1) % count];
    samples[i].k =
      Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) /
      (2 * interval);
  }
  function track(s: number, lane = 0) {
    const u = (((s % length) + length) % length) / interval,
      i = Math.floor(u) % count,
      f = u - Math.floor(u),
      a = samples[i],
      b = samples[(i + 1) % count];
    const tx = a.tx + (b.tx - a.tx) * f,
      tz = a.tz + (b.tz - a.tz) * f;
    return {
      x: a.x + (b.x - a.x) * f - tz * lane,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f + tx * lane,
      tx,
      tz,
      slope: a.slope + (b.slope - a.slope) * f,
      k: a.k + (b.k - a.k) * f,
    };
  }

  return { track, length };
}
export const halfWidth = 8.4;
export const barrierOffset = 10.6,
  barrierWidth = 0.65;
export const bikeWallLimit = barrierOffset - barrierWidth / 2 - 0.47;
export const quarry = makeCourse(quarryPoints, 1200);
export const { track, length } = quarry;
export const headland = makeCourse(
  [
    [0, 12, 0],
    [0, 12, -220],
    [75, 18, -480],
    [290, 39, -590],
    [395, 49, -520],
    [430, 58, -389],
    [574, 62, -382],
    [655, 59, -517],
    [797, 54, -569],
    [937, 45, -471],
    [1010, 31, -278],
    [1080, 14, -100],
    [1220, 8, -25],
    [1270, 7, 79],
    [1145, 10, 160],
    [953, 18, 108],
    [847, 28, 186],
    [799, 32, 339],
    [665, 42, 455],
    [479, 37, 435],
    [320, 26, 320],
    [246, 17, 378],
    [260, 13, 491],
    [161, 12, 565],
    [27, 12, 510],
    [0, 12, 286],
  ],
  3600,
);
// Distances are relative to the start line on the garage straight.
export const pit = {
  entry: -108,
  split: -76,
  box: -32,
  merge: 28,
  exit: 58,
  lane: 13,
  speed: 43,
  setupTime: 0.4,
  secondsPerDamage: 0.018,
};
export function pitLane(s: number, entryLane: number) {
  const blend = (t: number) => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  };
  if (s < pit.split)
    return (
      entryLane +
      (pit.lane - entryLane) * blend((s - pit.entry) / (pit.split - pit.entry))
    );
  return (
    pit.lane + (5 - pit.lane) * blend((s - pit.merge) / (pit.exit - pit.merge))
  );
}
