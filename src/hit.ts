// Model-local boxes match the helmet, face, vest and two separate legs.
const zones = [
  [0, 1.84, 0, 0.48, 0.16, 0.44, 100],
  [0, 1.61, 0, 0.41, 0.44, 0.39, 100],
  [-0.35, 1.17, -0.08, 0.16, 0.37, 0.24, 24],
  [0.35, 1.17, -0.08, 0.16, 0.37, 0.24, 24],
  [0, 1.04, 0, 0.6, 0.67, 0.35, 38],
  [-0.17, 0.37, 0, 0.23, 0.75, 0.3, 20],
  [0.17, 0.37, 0, 0.23, 0.75, 0.3, 20],
];
export function actorHit(
  a: { x: number; y: number; z: number; yaw: number },
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) {
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw),
    x = ox - a.x,
    z = oz - a.z;
  const origin = [c * x - s * z, oy - a.y, s * x + c * z],
    dir = [c * dx - s * dz, dy, s * dx + c * dz];
  let distance = max,
    damage = 0;
  for (const [cx, cy, cz, w, h, d, value] of zones) {
    let enter = 0,
      exit = distance;
    for (const [i, center, size] of [
      [0, cx, w],
      [1, cy, h],
      [2, cz, d],
    ]) {
      const p = origin[i] - center,
        v = dir[i],
        r = size / 2;
      if (Math.abs(v) < 1e-8) {
        if (Math.abs(p) > r) {
          exit = -1;
          break;
        }
      } else {
        const lo = (-r - p) / v,
          hi = (r - p) / v;
        enter = Math.max(enter, Math.min(lo, hi));
        exit = Math.min(exit, Math.max(lo, hi));
      }
    }
    if (enter <= exit && enter < distance) {
      damage = value;
      distance = enter;
    }
  }
  return { distance, damage };
}
