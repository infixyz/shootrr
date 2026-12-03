import type { ReplayFrame } from "./replay.ts";
import * as H from "three";
import { gate, boxes, tuning, floor } from "./map.ts";
import type { Game } from "./sim.ts";
export const renderer = new H.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = H.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
document.querySelector("#world")!.append(renderer.domElement);
const scene = new H.Scene();
scene.background = new H.Color("#d4cbb6");
scene.fog = new H.FogExp2("#c8bb9f", gate ? 0.008 : 0.005);
export const camera = new H.PerspectiveCamera(63, 1, 0.05, 330);
scene.add(camera);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener("resize", resize);
const sky = new H.Mesh(
  new H.SphereGeometry(240, 24, 12),
  new H.ShaderMaterial({
    side: H.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new H.Color("#90a8a9") },
      low: { value: new H.Color("#e3d4b7") },
    },
    vertexShader:
      "varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "uniform vec3 top;uniform vec3 low;varying vec3 pos;void main(){gl_FragColor=vec4(mix(low,top,smoothstep(0.,.65,normalize(pos).y)),1.);\n#include <colorspace_fragment>\n}",
  }),
);
scene.add(sky);
scene.add(new H.HemisphereLight("#fff4d8", "#a8988c", 1.85));
const sun = new H.DirectionalLight("#ffe3b1", 2.15);
sun.position.set(-39, 58, 18);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -66,
  right: 66,
  top: 66,
  bottom: -66,
  far: 140,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.06;
if (!gate) {
  sun.position.set(-86, 136, 67);
  Object.assign(sun.shadow.camera, {
    left: -150,
    right: 150,
    top: 145,
    bottom: -145,
    far: 340,
  });
  sun.shadow.camera.updateProjectionMatrix();
}
scene.add(sun);
const cube = new H.BoxGeometry(),
  mat = new H.MeshStandardMaterial({ roughness: 1 });
const dummy = new H.Object3D();
function batch(data: typeof boxes) {
  let m = new H.InstancedMesh(cube, mat, data.length);
  data.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    m.setColorAt(i, new H.Color(b.c));
  });
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}
batch(boxes);
function part(
  parent: H.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  glow = false,
) {
  const mesh = new H.Mesh(
    cube,
    glow
      ? new H.MeshBasicMaterial({ color })
      : new H.MeshStandardMaterial({ color }),
  );
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function sign(
  label: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  bg: string,
  fg: string,
) {
  let cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 128;
  let ctx = cv.getContext("2d")!;
  let tex = new H.CanvasTexture(cv);
  tex.colorSpace = H.SRGBColorSpace;
  let mesh = new H.Mesh(
    new H.PlaneGeometry(w, h),
    new H.MeshBasicMaterial({ map: tex }),
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
  function draw(t: string) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = fg;
    ctx.font = "bold 83px monospace";
    ctx.textAlign = "center";
    ctx.fillText(t, 256, 91, 490);
    tex.needsUpdate = true;
  }
  draw(label);
  return draw;
}
if (!gate) sign("FURNACE 01", 8, 1.6, -17, 6.4, -8.95, "#332f29", "#f7d8a2");
if (!gate) sign("PUMP 02", 6, 1.2, 24.5, 7.4, 1.02, "#314e55", "#ece8d1");
if (!gate) sign("REPAIR", 5, 1.2, -34, 5.3, 13.52, "#404940", "#e8d5ab");
if (!gate) {
  sign("LONG HAUL", 9, 1.15, -76, 6.1, -9.58, "#995c38", "#ffdfa1");
  sign("MID GATES", 10, 1.15, 2, 6.1, -43.58, "#664334", "#ffeac6");
  sign("EAST ADIT", 11, 1.15, 71, 6.1, 2.42, "#32555b", "#e1f4df");
  sign("ROASTING", 8, 1.7, -84, 8, -83.96, "#6d3d2b", "#f3c184");
  sign("SETTLING", 8, 1.7, 77, 7, -86.96, "#35545a", "#d1e4dd");
}
const timer = gate
  ? () => {}
  : sign("00:30", 5.6, 2, 3, 12.9, 3.47, "#302e24", "#ffc654");
let prev = "";
const bin = new H.Group();
if (!gate) scene.add(bin);
part(bin, 0, 0, 0, 4.6, 2.1, 4.5, "#655c48");
part(bin, 0, 0.8, 0, 4.9, 0.5, 4.8, "#b28a45");
for (let x of [-1.8, 0, 1.8]) part(bin, x, 0, 2.29, 0.19, 2, 0.15, "#393e37");
const cables = (gate ? [] : [-1.7, 1.7]).map((x) =>
  part(scene, 3 + x, 9, 0, 0.09, 5, 0.09, "#3e413b"),
);
const bike = new H.Group();
if (!gate) scene.add(bike);
for (let z of [-0.87, 0.87]) {
  const wheel = new H.Mesh(
    new H.CylinderGeometry(0.49, 0.49, 0.24, 10),
    new H.MeshStandardMaterial({ color: 0x272d2c }),
  );
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.5, z);
  bike.add(wheel);
}
part(bike, 0, 0.85, 0, 0.55, 0.42, 1.6, "#9e5235");
part(bike, 0, 1.14, 0.25, 0.56, 0.17, 0.8, "#373b37");
part(bike, 0, 1.4, -0.8, 0.97, 0.1, 0.12, "#383b38");
const actors = new H.InstancedMesh(cube, mat, 31 * 11);
scene.add(actors);
const limbs = [
  [-0.35, 1.17, -0.08, 0.16, 0.37, 0.24, "#61705f"],
  [0.35, 1.17, -0.08, 0.16, 0.37, 0.24, "#61705f"],
  [0, 1.04, 0, 0.6, 0.67, 0.35, "#48564b"],
  [0, 1.61, 0, 0.41, 0.44, 0.39, "#a47b59"],
  [-0.1, 1.65, -0.203, 0.075, 0.067, 0.025, "#241c17"],
  [0.1, 1.65, -0.203, 0.075, 0.067, 0.025, "#241c17"],
  [0, 1.5, -0.203, 0.13, 0.035, 0.025, "#492b23"],
  [0, 1.84, 0, 0.48, 0.16, 0.44, "#454d46"],
  [-0.17, 0.37, 0, 0.23, 0.75, 0.3, "#303d39"],
  [0.17, 0.37, 0, 0.23, 0.75, 0.3, "#303d39"],
  [0.28, 1.13, -0.33, 0.14, 0.15, 0.77, "#2c3733"],
] as const;
const gun = new H.Group();
camera.add(gun);
gun.position.set(0.29, -0.26, -0.52);
part(gun, 0, 0, 0.05, 0.15, 0.16, 0.48, "#39423e");
part(gun, 0, 0.01, -0.32, 0.12, 0.13, 0.34, "#a47747");
part(gun, 0, 0.02, -0.56, 0.055, 0.06, 0.24, "#303733");
part(gun, 0, 0.12, -0.19, 0.07, 0.07, 0.08, "#323a36");
part(gun, 0, -0.1, 0.2, 0.18, 0.14, 0.28, "#7a7054");
const flash = part(gun, 0, 0.02, -0.72, 0.1, 0.09, 0.15, "#ffda79", true);
const lamp = new H.PointLight("#ff7d2c", 85, 14, 1.6);
lamp.position.set(-17, 3, -21);
if (!gate) scene.add(lamp);
else {
  sign("SILK BAZAAR", 7, 1.3, -52, 3.9, 9.55, "#345c57", "#ffe6b7");
  sign("EXCHANGE", 8, 1.4, 52, 6.3, 63.06, "#485553", "#ffdfae");
}
const droplets = new H.InstancedMesh(
  cube,
  new H.MeshBasicMaterial({ color: "#a23832" }),
  256,
);
droplets.frustumCulled = false;
scene.add(droplets);
export function overview() {
  if (gate) {
    camera.position.set(39, 31, 64);
    camera.lookAt(-8, 6, -8);
    return;
  }
  camera.position.set(42, 40, 76);
  camera.lookAt(-4, 5, -21);
}
const nativeRatio = Math.min(devicePixelRatio, 1.5);
let lastDraw = 0,
  slowFrames = 0;
export function render(g: Game, menu: boolean, replay?: ReplayFrame) {
  const now = performance.now();
  if (menu) {
    slowFrames = 0;
    if (renderer.getPixelRatio() !== nativeRatio)
      renderer.setPixelRatio(nativeRatio);
  } else if (now - lastDraw > 38) {
    if (++slowFrames >= 6) {
      renderer.setPixelRatio(Math.max(0.55, renderer.getPixelRatio() * 0.78));
      slowFrames = 0;
    }
  } else slowFrames = 0;
  lastDraw = now;
  const time = replay?.time ?? g.time;
  const observer = replay ? g.killer : 0;
  const cast = replay?.actors ?? g.actors;
  if (menu) overview();
  else if (observer < 0) {
    camera.position.set(12, 9, 9);
    camera.lookAt(3, 1, 0);
  } else {
    const eye = cast[observer];
    camera.position.set(eye.x, eye.y + 1.65, eye.z);
    camera.rotation.set(
      replay ? replay.actors[observer].pitch : g.pitch,
      eye.yaw,
      0,
      "YXZ",
    );
  }
  const recoil =
    replay && observer >= 0
      ? Math.max(0, 0.15 - (time - replay.actors[observer].shot))
      : g.cool;
  flash.visible = recoil > 0.085 && !menu;
  gun.visible = !menu && observer >= 0 && (replay || !g.riding) ? true : false;
  gun.position.z = -0.52 + Math.max(0, recoil) * 0.35;
  gun.rotation.x = !replay && g.loading ? -0.5 : 0;
  let i = 0;
  for (const a of cast) {
    if (menu || a.id === observer || a.hp <= 0) continue;
    for (const [x, y, z, w, h, d, c] of limbs) {
      dummy.position.set(
        a.x + x * Math.cos(a.yaw) + z * Math.sin(a.yaw),
        a.y + y,
        a.z + z * Math.cos(a.yaw) - x * Math.sin(a.yaw),
      );
      dummy.rotation.y = a.yaw;
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      actors.setMatrixAt(i, dummy.matrix);
      actors.setColorAt(i++, new H.Color(c));
    }
  }
  actors.count = i;
  actors.frustumCulled = false;
  actors.instanceMatrix.needsUpdate = true;
  if (actors.instanceColor) actors.instanceColor.needsUpdate = true;
  let drops = 0;
  if (!menu)
    for (const splash of replay?.splashes ?? g.splashes) {
      const age = time - splash.time;
      for (let j = 0; j < 5 && drops < 256; j++) {
        let angle = j * 2.4 + splash.x;
        dummy.position.set(
          splash.x + Math.cos(angle) * age * 1.9,
          splash.y + age * (1 + j * 0.35) - age * age * 8,
          splash.z + Math.sin(angle) * age * 1.9,
        );
        dummy.scale.setScalar(0.075 * (1 - age / 0.24));
        dummy.updateMatrix();
        droplets.setMatrixAt(drops++, dummy.matrix);
      }
    }
  droplets.count = drops;
  droplets.instanceMatrix.needsUpdate = true;
  const fall = Math.max(0, Math.min(1, (time - 29.3) / 0.7));
  let by = 7.6 - 6.5 * fall * fall;
  bin.position.set(3, by, 0);
  bin.rotation.z = time >= 25 && time < 30 ? 0.045 * Math.sin(time * 9) : 0;
  cables.forEach((c) => {
    c.position.y = (by + 13) / 2;
    c.scale.y = 13 - by;
  });
  let t =
    time >= 30
      ? "DOWN"
      : "00:" + String(Math.ceil(tuning.drop - time)).padStart(2, "0");
  if (t !== prev) {
    timer(t);
    prev = t;
  }
  const vehicle = replay?.bike ?? g.bike;
  bike.position.set(vehicle.x, floor(vehicle.x, vehicle.z), vehicle.z);
  bike.rotation.y = vehicle.yaw;
  renderer.render(scene, camera);
}
