import * as T from "three";
import {
  barrierOffset,
  barrierWidth,
  halfWidth,
  pit,
  pitLane,
} from "./track.ts";
import { bike, course } from "./event.ts";
const { track, length } = course;
import type { Race } from "./model.ts";
export const colors = [
  "#ec593c",
  "#268287",
  "#e2ae4d",
  "#7088a7",
  "#eee7ce",
  "#a06680",
  "#4a8b67",
  "#c47646",
  "#657994",
  "#df944d",
];
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(62, 1, 0.15, 930);
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.querySelector("#race-world")!.append(renderer.domElement);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener("resize", resize);
scene.background = new T.Color("#b9d2cf");
scene.fog = new T.FogExp2("#c9d2bc", 0.0029);
const sky = new T.Mesh(
  new T.SphereGeometry(730, 32, 16),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new T.Color("#e6dec7") },
      zenith: { value: new T.Color("#8fb8bf") },
    },
    vertexShader:
      "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec3 d;uniform vec3 horizon;uniform vec3 zenith;void main(){gl_FragColor=vec4(mix(horizon,zenith,smoothstep(-.05,.53,normalize(d).y)),1.);\n#include <colorspace_fragment>\n}",
  }),
);
scene.add(sky);
scene.add(new T.HemisphereLight("#fff4d8", "#a2a393", 1.9));
const sun = new T.DirectionalLight("#ffdfb4", 2.25);
sun.position.set(-90, 160, 50);
scene.add(sun);
const cube = new T.BoxGeometry(),
  rubber = new T.CylinderGeometry(1, 1, 1, 12),
  material = new T.MeshLambertMaterial();
rubber.rotateZ(Math.PI / 2);
const m = new T.Object3D(),
  world: T.Matrix4[] = [],
  tints: T.Color[] = [];
function block(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  rot = 0,
) {
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.rotation.set(0, rot, 0);
  m.updateMatrix();
  world.push(m.matrix.clone());
  tints.push(new T.Color(color));
}
function roadside(
  s: number,
  l: number,
  w: number,
  h: number,
  d: number,
  color: string,
  up = 0,
) {
  const p = track(s, l);
  block(p.x, p.y + h / 2 + up, p.z, w, h, d, color, Math.atan2(p.tx, p.tz));
}
if (!bike) block(130, -3, 0, 1300, 5, 1200, "#819265");
function strip(
  a: number,
  b: number,
  up: number,
  fn: (i: number) => string,
  n = bike ? 2000 : 600,
) {
  const pos: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const c = new T.Color(fn(i));
    for (const [s, l] of [
      [i, a],
      [i, b],
      [i + 1, a],
      [i + 1, b],
    ]) {
      const p = track((s / n) * length, l);
      pos.push(p.x, p.y + up, p.z);
      col.push(c.r, c.g, c.b);
    }
    const k = i * 4;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  scene.add(
    new T.Mesh(
      g,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
}
strip(-24, 24, -0.12, () => "#919967");
strip(-11, 11, -0.04, () => "#a79b7d");
strip(-halfWidth, halfWidth, 0, () => "#4d5252");
for (let side of [-1, 1]) {
  strip(side * 8.4, side * 9.15, 0.014, () => "#989589");
  for (let s = 0; s < length; s += 4) {
    const local = s > length / 2 ? s - length : s;
    if (
      !bike &&
      side === 1 &&
      ((local >= pit.entry - 2 && local <= pit.split + 2) ||
        (local >= pit.merge - 2 && local <= pit.exit + 2))
    )
      continue;
    roadside(s, side * barrierOffset, barrierWidth, 0.86, 4.2, "#aaa99a");
  }
}
let seed = 31134;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const trackPoints = Array.from({ length: 240 }, (_, i) =>
  track((i / 240) * length),
);
if (!bike) {
  for (let i = 0; i < 800; i++) {
    let x = rand() * 820 - 260,
      z = rand() * 740 - 350;
    if (
      (x < 28 && x > -76 && z > 0 && z < 185) ||
      trackPoints.some((p) => Math.hypot(x - p.x, z - p.z) < 24)
    )
      continue;
    let h = 4 + rand() * 10;
    block(x, h * 0.23 - 0.5, z, 0.8, h * 0.46, 0.8, "#76634a");
    for (let k = 0; k < 3; k++)
      block(
        x,
        h * (0.41 + 0.21 * k) - 0.5,
        z,
        h * (0.54 - k * 0.14),
        h * 0.35,
        h * (0.54 - k * 0.14),
        ["#53755d", "#628262", "#728c68"][k],
      );
  }
  for (let x = -350; x < 570; x += 9) {
    const h = 32 + Math.abs(Math.sin(x * 0.014)) * 60 + rand() * 9;
    for (let j = 0; j < 4; j++)
      block(
        x,
        (h * (j + 1)) / 8,
        -217 - j * 8,
        10,
        (h * (j + 1)) / 4,
        18,
        ["#a58e78", "#b29e86", "#bfac97", "#c8b8a1"][j],
      );
  }
  // Main grandstand, individual seat rows and a floating canopy.
  for (let s = -72; s <= 68; s += 7) {
    for (let row = 0; row < 8; row++) {
      roadside(s, -17 - row * 1.1, 1.15, 1 + row * 0.59, 7.05, "#a39980");
      for (let seat = 0; seat < 5; seat++)
        roadside(
          s - 2.6 + seat * 1.24,
          -17 - row * 1.1,
          0.8,
          0.62,
          0.85,
          rand() > 0.44 ? "#bf6047" : "#e1b46a",
          1 + row * 0.59,
        );
    }
    roadside(s, -26, 0.45, 10, 0.45, "#434f4e");
    roadside(s, -21, 13, 0.55, 7.1, "#50686a", 10);
  }
  // Dashed guide and service box along the garage side of the straight.
  for (let s = pit.entry; s <= pit.exit; s += 1) {
    const lane = pitLane(s, 5);
    roadside(s, lane, 4.1, 0.04, 1.15, "#525f61");
    roadside(s, lane + 1.93, 0.13, 0.07, 1.15, "#e8cc78");
  }
  for (const s of [pit.box - 3, pit.box + 3])
    roadside(s, pit.lane, 3.8, 0.09, 0.25, "#ffce65");
  // Pit garages with number bays and alternating open shutters.
  for (let i = 0; i < 11; i++) {
    const s = -65 + i * 6.8;
    roadside(s, 21, 11, 4.5, 6.6, "#d6c7aa");
    roadside(s, 15.4, 0.16, 3.35, 5.4, "#344547");
    roadside(s, 20, 12, 0.4, 6.9, "#ab5a45", 4.5);
    roadside(s, 18, 6, 2, 6.5, "#577478", 4.9);
  }
} else {
  // A coastal road cut into sandstone, with a low pier crossing on the east side.
  block(550, -7, 0, 4500, 10, 4000, "#427f91");
  for (let s = 0; s < length; s += 9) {
    const p = track(s),
      pier = s > length * 0.42 && s < length * 0.54;
    roadside(s, 0, pier ? 20 : 48, 1.5, 12, pier ? "#a6a99e" : "#899767", -3.2);
    if (pier) {
      if (Math.floor(s / 9) % 3 === 0)
        roadside(s, 0, 4, p.y + 3, 4, "#9c9e8f", -p.y - 3);
    } else {
      const width = 54 + 9 * Math.sin(s * 0.027);
      roadside(s, 0, width, p.y + 4, 15, "#b59e78", -p.y - 5.5);
      roadside(s, 0, width + 9, 4, 17, "#d1bd94", -p.y);
    }
    if (!pier && Math.floor(s / 9) % 4 === 0) {
      const side = s % 18 === 0 ? 1 : -1;
      roadside(s, side * 19, 1, 6, 1, "#716e55");
      roadside(s, side * 19, 4, 6, 4, "#426f60", 3);
      roadside(s, side * 19, 2.6, 3, 2.6, "#547f64", 8);
    }
  }
  for (const s of [42, length * 0.39]) {
    for (let j = 0; j < 7; j++)
      roadside(
        s,
        21,
        7 - j * 0.45,
        4,
        7 - j * 0.45,
        j % 2 ? "#b65342" : "#f1dec1",
        j * 4,
      );
    roadside(s, 21, 6, 1, 6, "#333f42", 28);
    roadside(s, 21, 3.4, 3, 3.4, "#ffcf79", 29);
    roadside(s, 21, 5.5, 1.5, 5.5, "#a54839", 32);
  }
  for (let i = 0; i < 24; i++) {
    const x = -110 - i * 15,
      z = -120 + Math.sin(i * 0.9) * 100;
    block(x, 0, z, 8, 2, 17, "#e5dac1");
    block(x, 7, z, 0.5, 15, 0.5, "#675b4c");
    block(x + 2.2, 7, z, 4.1, 9, 0.4, i % 2 ? "#efe3bd" : "#e89063");
  }
}
for (let s of [0, length * 0.33, length * 0.68]) {
  for (let l of [-10, 10]) roadside(s, l, 0.7, 7, 0.85, "#384747");
  roadside(s, 0, 21.2, 1.9, 1.1, "#354a49", 6.7);
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 96;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#273d3a";
  c.fillRect(0, 0, 1024, 96);
  c.fillStyle = "#ffd179";
  c.textAlign = "center";
  c.font = "bold italic 64px sans-serif";
  c.fillText(
    bike
      ? ["BEACON COAST  /  MOTO GP", "LIGHTHOUSE RIDGE", "CAPE VIADUCT"][
          s === 0 ? 0 : s < length * 0.5 ? 1 : 2
        ]
      : s === 0
        ? "R A C R R    /    QUARRY GP"
        : "QUARRY  GRAND  PRIX",
    512,
    72,
  );
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(19, 1.6),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
  );
  const p = track(s - 0.61);
  mesh.position.set(p.x, p.y + 7.7, p.z);
  mesh.rotation.y = Math.atan2(-p.tx, -p.tz);
  scene.add(mesh);
}
const scenery = new T.InstancedMesh(cube, material, world.length);
world.forEach((a, i) => {
  scenery.setMatrixAt(i, a);
  scenery.setColorAt(i, tints[i]);
});
scene.add(scenery);
type Piece = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  rider?: boolean;
  wheel?: boolean;
  tilt?: number;
};
const pieces: Piece[] = [];
function body(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  tilt = 0,
) {
  pieces.push({ x, y, z, w, h, d, color, tilt });
}
if (!bike) {
  body(0, 0.26, 0, 1.42, 0.18, 3.35, "#202a29");
  body(0, 0.54, -0.1, 0.65, 0.52, 2.95, "paint");
  body(0, 0.48, 1.23, 0.37, 0.31, 1.65, "paint", 0.12);
  body(0, 0.64, 1.23, 0.13, 0.025, 1.5, "#f1e6cb", 0.12);
  body(0, 0.23, 1.99, 1.92, 0.12, 0.47, "#273633");
  body(0, 0.36, 2.02, 1.5, 0.08, 0.29, "paint");
  body(0, 0.9, -1.81, 1.82, 0.14, 0.53, "paint");
  body(0, 0.67, -1.8, 0.13, 0.46, 0.2, "#333b36");
  for (let side of [-1, 1]) {
    body(side * 0.5, 0.53, -0.22, 0.42, 0.4, 1.39, "paint");
    body(side * 0.53, 0.64, 0.45, 0.34, 0.19, 0.12, "#24302d");
    body(side * 0.87, 0.78, -1.8, 0.09, 0.52, 0.61, "#283532");
    body(side * 0.91, 0.31, 1.96, 0.08, 0.24, 0.6, "paint");
    body(side * 0.43, 0.39, 1.1, 0.68, 0.08, 0.12, "#26322f");
    body(side * 0.43, 0.39, -1.17, 0.68, 0.1, 0.12, "#26322f");
    for (let z of [-1.19, 1.18]) {
      pieces.push({
        x: side * 0.83,
        y: 0.39,
        z,
        w: 0.4,
        h: 0.39,
        d: 0.39,
        color: "#222827",
        wheel: true,
      });
      pieces.push({
        x: side * 1.035,
        y: 0.39,
        z,
        w: 0.018,
        h: 0.26,
        d: 0.26,
        color: "#bd9d63",
        wheel: true,
      });
      pieces.push({
        x: side * 1.048,
        y: 0.39,
        z,
        w: 0.024,
        h: 0.205,
        d: 0.205,
        color: "#353d3b",
        wheel: true,
      });
    }
  }
  // Contrasting wing elements, a striped engine cover and rear rain light.
  body(0, 0.98, -1.83, 1.74, 0.045, 0.16, "#f4deae");
  body(0, 1.18, -0.56, 0.18, 0.05, 0.48, "#f7ddaa");
  body(0, 0.45, -1.76, 0.15, 0.14, 0.12, "#ff4a34");
  for (const side of [-1, 1]) {
    body(side * 0.71, 0.48, -0.22, 0.025, 0.09, 1.1, "#f2dfb5");
    body(side * 0.37, 0.81, 0.48, 0.12, 0.08, 0.17, "paint");
  }
  body(0, 0.83, 0.16, 0.52, 0.15, 0.63, "#25312e");
  body(0, 1.04, 0.12, 0.31, 0.32, 0.34, "#f2dca1");
  body(0, 1.08, 0.3, 0.28, 0.11, 0.05, "#334a50");
  body(0, 1.02, -0.5, 0.38, 0.37, 0.65, "paint");
  body(0, 1.1, -0.68, 0.14, 0.29, 0.77, "paint");
  body(0, 0.99, 0.54, 0.07, 0.32, 0.09, "#313b39");
  body(0, 1.15, 0.37, 0.55, 0.065, 0.33, "#313b39");
} else {
  for (const z of [-0.93, 0.97]) {
    pieces.push({
      x: 0,
      y: 0.38,
      z,
      w: 0.26,
      h: 0.38,
      d: 0.38,
      color: "#1c2428",
      wheel: true,
    });
    pieces.push({
      x: 0,
      y: 0.38,
      z,
      w: 0.28,
      h: 0.22,
      d: 0.22,
      color: "#bfab86",
      wheel: true,
    });
    body(0, 0.65, z - 0.08, 0.16, 0.65, 0.13, "#c8b38a", -0.22);
  }
  body(0, 0.59, -0.06, 0.53, 0.51, 1.34, "#242d31");
  body(0, 0.76, 0.27, 0.69, 0.52, 1.13, "paint", 0.12);
  body(0, 1.04, 0.67, 0.63, 0.36, 0.48, "paint", 0.26);
  body(0, 1.25, 0.68, 0.44, 0.19, 0.12, "#85b1b8", 0.38);
  body(0, 0.92, -0.71, 0.42, 0.26, 0.76, "paint", 0.14);
  body(0, 0.94, -0.29, 0.42, 0.14, 0.63, "#21292c");
  body(0, 0.97, -1.08, 0.29, 0.08, 0.05, "#ee6245");
  const riderStart = pieces.length;
  for (const side of [-1, 1]) {
    body(side * 0.29, 0.78, -0.2, 0.2, 0.53, 0.36, "#293238", -0.45);
    body(side * 0.29, 0.55, -0.45, 0.19, 0.23, 0.37, "#252b2b");
    body(side * 0.25, 1.09, 0.27, 0.16, 0.18, 0.57, "paint", 0.15);
  }
  body(0, 1.2, -0.06, 0.54, 0.42, 0.68, "paint", 0.47);
  body(0, 1.33, -0.17, 0.28, 0.13, 0.37, "#e7e1c6", 0.47);
  body(0, 1.52, 0.3, 0.43, 0.41, 0.44, "helmet", 0.16);
  body(0, 1.54, 0.51, 0.39, 0.14, 0.08, "#273b46", 0.16);
  for (const piece of pieces.slice(riderStart)) piece.rider = true;
}
const parts = [false, true].map((wheel) => {
  const group = pieces.filter((p) => !!p.wheel === wheel),
    mesh = new T.InstancedMesh(
      wheel ? rubber : cube,
      material,
      20 * group.length,
    );
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, group };
});
const shadow = new T.InstancedMesh(
  new T.PlaneGeometry(bike ? 1.1 : 2.24, bike ? 2.8 : 4.65),
  new T.MeshBasicMaterial({
    color: "#242a28",
    opacity: 0.45,
    transparent: true,
    depthWrite: false,
  }),
  20,
);
shadow.frustumCulled = false;
scene.add(shadow);
const root = new T.Object3D(),
  local = new T.Object3D(),
  matrix = new T.Matrix4();
for (const { mesh, group } of parts)
  for (let i = 0; i < 20; i++)
    group.forEach((p, j) =>
      mesh.setColorAt(
        i * group.length + j,
        new T.Color(
          p.color === "paint"
            ? i === 11
              ? "#df583c"
              : colors[i % colors.length]
            : p.color === "helmet"
              ? ["#f8e8cb", "#293743", "#e9ac43", "#86cccc"][
                  (Math.floor(i / 10) + i * 2) % 4
                ]
              : p.color,
        ),
      ),
    );
const exhaust = new T.InstancedMesh(
  cube,
  new T.MeshBasicMaterial({ color: "#78e0ee" }),
  20,
);
exhaust.frustumCulled = false;
scene.add(exhaust);
const boom = new T.Vector3(),
  targetBoom = new T.Vector3();
const aim = new T.Vector3(),
  targetAim = new T.Vector3();
// Render the rear cameras at mirror resolution, then reflect each texture horizontally.
const rearCamera = new T.PerspectiveCamera(33, 3, 0.2, 930);
const mirrorScene = new T.Scene();
const mirrorMaterial = new T.MeshBasicMaterial({ toneMapped: false });
const screenCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
mirrorScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mirrorMaterial));
const mirrors = Array.from(document.querySelectorAll<HTMLElement>(".mirror"), (frame, i) => {
  const buffer = new T.WebGLRenderTarget(320, 100);
  buffer.texture.repeat.x = -1;
  buffer.texture.offset.x = 1;
  return { frame, buffer, side: i === 0 ? -1 : 1, bounds: frame.getBoundingClientRect() };
});
let mirrorRace: Race | undefined;
let mirrorTime = -Infinity;
addEventListener("resize", () => { mirrorRace = undefined; });
function drawMirrors(r: Race, p: ReturnType<typeof track>, heading: number) {
  const refresh = mirrorRace !== r || r.time - mirrorTime >= 1 / 24;
  const fx = Math.sin(heading), fz = Math.cos(heading);
  for (const mirror of mirrors) {
    if (mirrorRace !== r) mirror.bounds = mirror.frame.getBoundingClientRect();
    const { width, height, left, bottom } = mirror.bounds;
    if (!width || !height) continue;
    if (refresh) {
      const side = mirror.side;
      rearCamera.position.set(p.x - 2.6 * fx - side * fz, p.y + 1.5, p.z - 2.6 * fz + side * fx);
      rearCamera.lookAt(rearCamera.position.x - 18 * fx - side * 5 * fz,
        rearCamera.position.y - 1 - 18 * p.slope,
        rearCamera.position.z - 18 * fz + side * 5 * fx);
      rearCamera.aspect = width / height;
      rearCamera.updateProjectionMatrix();
      renderer.setRenderTarget(mirror.buffer);
      renderer.render(scene, rearCamera);
      renderer.setRenderTarget(null);
    }
    mirrorMaterial.map = mirror.buffer.texture;
    renderer.setViewport(left, innerHeight - bottom, width, height);
    renderer.setScissor(left, innerHeight - bottom, width, height);
    renderer.setScissorTest(true);
    renderer.render(mirrorScene, screenCamera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
  }
  if (refresh) mirrorTime = r.time;
  mirrorRace = r;
}
let cameraRace: Race | undefined;
export function draw(r: Race, preview = false, alpha = 1, elapsed = 0) {
  let flames = 0;
  for (const car of r.cars) {
    const s = T.MathUtils.lerp(car.prevS, car.s, alpha);
    const lane = T.MathUtils.lerp(car.prevLane, car.lane, alpha);
    const p = track(s, lane);
    const fall = car.fallTicks ? Math.min(1, (181 - car.fallTicks) / 24) : 0;
    root.position.set(p.x, p.y + 0.03 + car.wheelie * 0.38 + fall * 0.24, p.z);
    root.rotation.order = "YXZ";
    root.rotation.set(
      -Math.atan(p.slope) - car.wheelie * 0.43,
      Math.atan2(p.tx, p.tz) -
        T.MathUtils.lerp(car.prevAngle, car.angle, alpha),
      fall ? 1.52 * fall : car.lean,
      "YXZ",
    );
    if (car.protectedTicks && Math.floor(car.protectedTicks / 8) % 2)
      root.position.y -= 100;
    root.updateMatrix();
    if (car.boostLeft > 0) {
      const l = 0.38 + 0.25 * Math.abs(Math.sin(r.time * 35));
      local.position.set(0, 0.39, -1.76 - l / 2);
      local.scale.set(0.18, 0.16, l);
      local.rotation.set(0, 0, 0);
      local.updateMatrix();
      exhaust.setMatrixAt(
        flames++,
        matrix.multiplyMatrices(root.matrix, local.matrix),
      );
    }
    for (const { group, mesh } of parts) {
      group.forEach((piece, j) => {
        local.position.set(piece.x, piece.y, piece.z);
        if (piece.rider && fall) {
          local.position.y += fall * 1.4;
          local.position.z -= fall * 1.8;
        }
        local.rotation.set(piece.tilt ?? 0, 0, 0);
        local.scale.set(piece.w, piece.h, piece.d);
        local.updateMatrix();
        matrix.multiplyMatrices(root.matrix, local.matrix);
        mesh.setMatrixAt(car.id * group.length + j, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    local.position.set(0, 0.015, 0);
    local.scale.set(1, 1, 1);
    local.rotation.set(-Math.PI / 2, 0, 0);
    local.updateMatrix();
    shadow.setMatrixAt(
      car.id,
      matrix.multiplyMatrices(root.matrix, local.matrix),
    );
  }
  exhaust.count = flames;
  exhaust.instanceMatrix.needsUpdate = true;
  shadow.instanceMatrix.needsUpdate = true;
  const c = r.player,
    s = T.MathUtils.lerp(c.prevS, c.s, alpha),
    lane = T.MathUtils.lerp(c.prevLane, c.lane, alpha),
    p = track(s, lane),
    ahead = track(s + 12, lane * 0.85);
  if (preview) {
    const side = track(c.s + 4.1, c.lane - 4.3);
    camera.position.set(side.x, side.y + 2.1, side.z);
    camera.lookAt(p.x, p.y + 0.6, p.z);
  } else {
    const rear = track(s - 8.2, lane * 0.93);
    targetBoom.set(rear.x - p.x, rear.y - p.y + 3.25, rear.z - p.z);
    targetAim.set(ahead.x - p.x, ahead.y - p.y + 1.25, ahead.z - p.z);
    const follow = cameraRace === r ? 1 - Math.exp(-15 * elapsed) : 1;
    cameraRace = r;
    boom.lerp(targetBoom, follow);
    aim.lerp(targetAim, follow);
    camera.position.set(p.x + boom.x, p.y + boom.y, p.z + boom.z);
    camera.lookAt(p.x + aim.x, p.y + aim.y, p.z + aim.z);
  }
  camera.fov = preview ? 46 : 62 + Math.min(8, c.v / 10);
  camera.updateProjectionMatrix();
  if (bike) sky.position.copy(camera.position);
  renderer.render(scene, camera);
  if (!preview) drawMirrors(r, p, Math.atan2(p.tx, p.tz) - T.MathUtils.lerp(c.prevAngle, c.angle, alpha));
}
