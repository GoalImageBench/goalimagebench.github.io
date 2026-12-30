// Opening film, previz. One task seen three ways: cut fast, frozen, then waiting. Scroll position is the only playhead.
// The robot motion is choreographed. Replace film/film.bin with a recorded model run for release.
import * as THREE from "./lib/three.module.js";
import { RoomEnvironment } from "./lib/RoomEnvironment.js";

const $ = id => document.getElementById(id);
const hero = $("stage"), canvas = $("film"), shade = $("shade"), photo = $("photo");
const lines = [...$("lines").children];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const ramp = (v, a, b) => { const s = clamp((v - a) / (b - a)); return s * s * (3 - 2 * s); };
const V = (...a) => new THREE.Vector3(...a);

// Numbers that a real run will replace.
const STORY = { frozenAt: 11 * 60 + 42, total: 15 * 60 };

const unlock = () => window.releasePage?.(true);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
} catch (e) {
  unlock();
  hero.classList.add("flat"); // no WebGL: one still screen with the first sentence
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#23272b");
scene.fog = new THREE.Fog("#23272b", 2.2, 5.2);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;
const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 12);
camera.up.set(0, 0, 1);

const key = new THREE.DirectionalLight("#fff0dd", 3.1);
key.position.set(-1.1, 0.75, 1.9);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -0.75, right: 0.75, top: 0.75, bottom: -0.75, near: 0.5, far: 4 });
key.shadow.radius = 5;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.002;
const rim = new THREE.DirectionalLight("#c9dcff", 1.1);
rim.position.set(1.4, 1.2, 0.9);
scene.add(key, key.target, rim, rim.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: "#3a3f45", roughness: 0.95 }));
floor.position.z = -0.74;
scene.add(floor);

const textures = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(textures);
const texture = (name, srgb = true) => {
  const t = loader.load(`film/${name}.webp`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const std = o => new THREE.MeshStandardMaterial(o);
const ROUGH = { left_end: 0.43, right_end: 0.43, left_key: 0.37, right_key: 0.37, tray: 0.35, handle: 0.32 };
const MATERIALS = {
  yam_black: () => std({ color: "#33363b", roughness: 0.42, metalness: 0.2 }),
  yam_tip: () => std({ color: "#3d4046", roughness: 0.55 }),
  yam_white: () => std({ color: "#eceef0", roughness: 0.34, metalness: 0.03 }),
  yam_engraving: () => std({ color: "#b9bcc0", roughness: 0.5 }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, transparent: true, opacity: 0.2, envMapIntensity: 3.2, clearcoat: 1, depthWrite: false }),
  oak: () => std({ map: texture("oak_diffuse"), normalMap: texture("oak_normal", false), roughnessMap: texture("oak_roughness", false), roughness: 0.85, normalScale: new THREE.Vector2(0.4, 0.4) }),
};
const cache = {};
const material = n => (cache[n] ??= MATERIALS[n] ? MATERIALS[n]() : std({ map: texture(n), roughness: ROUGH[n] ?? 0.75 }));

// The goal photo is already on screen. Everything else loads behind it and is revealed in one go.
const bar = $("bar");
let got = 0, pictures = 0;
const progress = () => { bar.style.transform = `scaleX(${0.75 * got + 0.25 * pictures})`; };
async function download(url, bytes) {
  const res = await fetch(url), out = new Uint8Array(bytes), reader = res.body.getReader();
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  for (let at = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return out.buffer;
    out.set(value, at); at += value.length; got = at / bytes; progress();
  }
}
let info, bin;
try {
  info = await fetch("film/film.json").then(r => r.json());
  const ready = new Promise(ok => { textures.onLoad = ok; textures.onError = ok; });
  textures.onProgress = (_, n, all) => { pictures = n / all; progress(); };
  for (const m of info.meshes) material(m.material);
  [bin] = await Promise.all([download("film/film.bin", info.bytes), ready]);
} catch (e) {
  unlock();
  hero.classList.add("flat");
  throw e;
}
const nodes = Object.fromEntries(info.nodes.map(n => [n, new THREE.Group()]));
nodes.table = new THREE.Group();
nodes.table.position.z = -0.025;
scene.add(...Object.values(nodes));
// Positions, texture coordinates and motion are stored in 16 bits over the range of each column.
function unpack([at, n, low, step]) {
  const w = low.length, q = new Uint16Array(bin, at, n * w), out = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) out[i] = low[i % w] + q[i] * step[i % w];
  return out;
}
const geometries = {};
for (const m of info.meshes) {
  const g = (geometries[m.v[0]] ??= (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(unpack(m.v), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(new Int8Array(bin, ...m.n), x => x / 127), 3));
    if (m.uv) g.setAttribute("uv", new THREE.BufferAttribute(unpack(m.uv), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, ...m.f), 1));
    return g;
  })());
  const mesh = new THREE.Mesh(g, material(m.material));
  mesh.castShadow = m.material !== "glass" && m.material !== "oak";
  mesh.receiveShadow = m.material !== "glass";
  if (m.material === "glass") mesh.renderOrder = 2;
  nodes[m.node].add(mesh);
}
const clips = Object.fromEntries(Object.entries(info.clips).map(([k, c]) => [k, { data: unpack(c), n: c[1], width: c[2].length, fps: k === "fall" ? info.fall_fps : info.fps }]));
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function place(node, c, at, t) {
  const x = clamp(t * c.fps, 0, c.n - 1), i = Math.min(Math.floor(x), c.n - 2), f = x - i, d = c.data, a = i * c.width + at, b = a + c.width;
  node.position.set(d[a] + (d[b] - d[a]) * f, d[a + 1] + (d[b + 1] - d[a + 1]) * f, d[a + 2] + (d[b + 2] - d[a + 2]) * f);
  node.quaternion.slerpQuaternions(qa.fromArray(d, a + 3), qb.fromArray(d, b + 3), f);
}
const lengthOf = n => (clips[n].n - 1) / clips[n].fps;
function pose(name, t) { info.nodes.forEach((n, j) => place(nodes[n], clips[name], j * 7, t)); }
const fall = t => place(nodes.paprika, clips.fall, 0, t);

// Montage: [clip, seconds, camera from, camera to, target from, target to, lens]
const SHOTS = [
  ["salt", 1.3, V(-0.16, -0.50, 0.25), V(-0.10, -0.47, 0.20), V(0.0, -0.05, 0.075), V(0.0, -0.01, 0.055), 27],
  ["panel", 1.1, V(-0.36, 0.40, 0.20), V(-0.31, 0.42, 0.18), V(-0.13, 0, 0.085), V(-0.09, 0, 0.08), 27],
  ["handle", 1.2, V(0.05, -0.62, 0.17), V(0.02, -0.55, 0.19), V(0.02, 0, 0.12), V(0.01, 0, 0.11), 30],
  ["close", 0.95, V(0.33, 0.42, 0.21), V(0.29, 0.43, 0.19), V(0.09, 0, 0.09), V(0.07, 0, 0.09), 27],
  ["wedge", 0.95, V(0.31, -0.24, 0.13), V(0.29, -0.22, 0.12), V(0.12, 0, 0.045), V(0.12, 0, 0.035), 21],
  ["slip", 1.18, V(0.33, -0.70, 0.22), V(0.27, -0.62, 0.20), V(0.09, -0.12, 0.10), V(0.07, -0.12, 0.115), 28],
];
const SLIP = SHOTS.at(-1)[1], FALL = 0.105; // the jar drops 0.1 s, then time stops

// The edit, in screens of scrolling. The height of the section follows from END.
const CUT = 0.5, WORK = 3.0, DROP = WORK + CUT * SHOTS.length, FREEZE = DROP + 0.35, RESUME = FREEZE + 2.5;
const ASK = RESUME + 0.75, CLOCK = ASK + 1.35, RUN = CLOCK + 0.45;
// The wait: [what the robot does, seconds on the clock, screens]. The last entry runs until the time limit.
const WAIT = [["think", 30, 0.6], ["try1", 41, 1.15], ["think", 33, 0.6], ["try2", 44, 1.25], ["think", 0, 0.75]];
WAIT.at(-1)[1] = STORY.total - STORY.frozenAt - WAIT.reduce((a, w) => a + w[1], 0);
const OUT = RUN + WAIT.reduce((a, w) => a + w[2], 0), END = OUT + 1.35;
// One more screen, up to LAST, scrolls the film away and brings in the page below.
// The browser can overshoot the speed limit for a frame before we pull it back. From LAST to FREE nothing on the screen
// depends on the scroll position, so that overshoot stays invisible. advance() skips this stretch, so nobody scrolls through it.
const LAST = END + 1, FREE = LAST + 0.5;

const wideEye = V(0, -1.18, 0.86), wideAt = V(0, 0.0, 0.02);
const jar = V();
{ const c = clips.fall, i = Math.round(FALL * c.fps) * 7; jar.set(c.data[i], c.data[i + 1], c.data[i + 2] + 0.02); }
// While the sentence is up, the jar sits below it.
const jarView = jar.clone().add(V(0, 0, 0.055));
const waitEye = V(0.03, -1.0, 0.40), waitAt = V(0.02, -0.05, 0.065);
const clockAt = V(0.02, -0.05, 0.155); // tips up to give the clock the wall

let last = 0, now = null;
const look = V();
function shot(eye, at, fov) {
  camera.position.copy(eye);
  look.copy(at);
  // Narrow screens need a wider lens to keep the same width in frame.
  const tall = clamp(1.25 / camera.aspect, 1, 2.1);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * tall));
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  return tall;
}
function orbit(p) {
  // Starts exactly where the last shot stopped, then turns around the falling jar while pushing in.
  const s = SHOTS.at(-1), a0 = Math.atan2(s[3].y - jar.y, s[3].x - jar.x), r0 = Math.hypot(s[3].x - jar.x, s[3].y - jar.y);
  const k = ramp(p, 0, 0.36), a = a0 - k * 1.85, r = r0 + (0.42 - r0) * k;
  const z = s[3].z + (0.17 - s[3].z) * k;
  return [V(jar.x + Math.cos(a) * r, jar.y + Math.sin(a) * r, z), s[5].clone().lerp(jarView, ramp(p, 0, 0.14)).lerp(jar, ramp(p, 0.29, 0.37)), s[6]];
}
function show(i, o, rise = 0) {
  lines[i].style.opacity = o;
  lines[i].style.visibility = o < 0.01 ? "hidden" : "visible";
  lines[i].style.transform = `translateY(${rise}vh)`;
}
function print(o, x, y, height, turn) {
  // height: the picture area as a fraction of the screen. The sheet around it follows the print's proportions.
  photo.style.opacity = o;
  photo.style.visibility = o < 0.01 ? "hidden" : "visible";
  if (o < 0.01) return;
  const h = innerHeightNow * height * (1222 / 868), w = h * (1240 / 1222);
  photo.style.height = h + "px";
  photo.style.width = w + "px";
  // Centre of the picture area, not of the sheet.
  photo.style.transform = `translate(${x - w * (74 + 546) / 1240}px, ${y - h * (82 + 434) / 1222}px) rotate(${turn}deg)`;
}
// The clock lives in the scene: small and in front while the robot works, then huge on the wall behind it.
const EM = 420, face = Object.assign(document.createElement("canvas"), { width: 1720, height: 560 }), ink = face.getContext("2d");
// Fixed cells keep "13min 51s" from jittering as it runs: [cell width, type size] in em.
const DIGIT = [0.61, 1], MIN = [0.86, 0.4], SEC = [0.27, 0.4], SPAN = 4 * DIGIT[0] + MIN[0] + SEC[0];
const faceTexture = new THREE.CanvasTexture(face);
faceTexture.colorSpace = THREE.SRGBColorSpace;
faceTexture.anisotropy = 8;
const clock = new THREE.Mesh(new THREE.PlaneGeometry(face.width / EM, face.height / EM), new THREE.MeshBasicMaterial({ map: faceTexture, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
scene.add(clock);
await document.fonts.load(`600 ${EM}px "Instrument Sans"`).catch(() => {});
let drawn = "";
function setClock(seconds, opacity, x, y, em, depth) {
  // x, y: centre on screen from -1 to 1. em: type size as a fraction of screen height. depth 0 keeps it in front.
  clock.visible = opacity > 0.01;
  if (!clock.visible) return;
  const t = Math.floor(seconds), text = `${String(Math.floor(t / 60)).padStart(2)}min ${String(t % 60).padStart(2, "0")}s`, wall = depth > 0;
  if (text + wall !== drawn) {
    drawn = text + wall;
    ink.clearRect(0, 0, face.width, face.height);
    ink.textBaseline = "alphabetic"; ink.fillStyle = "#fff";
    ink.shadowColor = wall ? "transparent" : "rgb(0 0 0 / .75)"; ink.shadowBlur = 60;
    let at = (face.width - EM * SPAN) / 2;
    const put = (part, [cell, size], unit) => {
      ink.font = `600 ${EM * size}px "Instrument Sans"`;
      ink.textAlign = unit ? "left" : "center";
      ink.fillText(part, at + EM * (unit ? 0.03 : cell / 2), face.height / 2 + EM * 0.35);
      at += EM * cell;
    };
    put(text[0], DIGIT); put(text[1], DIGIT); put("min", MIN, true);
    put(text[6], DIGIT); put(text[7], DIGIT); put("s", SEC, true);
    faceTexture.needsUpdate = true;
  }
  const d = depth || 0.05, h = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  stand(clock, x, y, em, d, h);
  clock.material.opacity = opacity;
  clock.material.depthTest = wall;
  clock.renderOrder = wall ? 1 : 3; // glass draws at 2
}
function stand(sign, x, y, em, d, h) {
  sign.position.set(x * h / 2 * camera.aspect, y * h / 2, -d).applyQuaternion(camera.quaternion).add(camera.position);
  sign.quaternion.copy(camera.quaternion);
  sign.scale.setScalar(em * h);
}
// The word that ends the run.
const over = (() => {
  const c = Object.assign(document.createElement("canvas"), { width: 1720, height: 560 }), g = c.getContext("2d");
  g.font = `600 ${EM}px "Instrument Sans"`; g.textAlign = "center"; g.fillStyle = "#fff"; g.letterSpacing = "-10px";
  g.fillText("Timeout", c.width / 2, c.height / 2 + EM * 0.35);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(clock.geometry, new THREE.MeshBasicMaterial({ map: t, color: "#ff6a4d", transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  m.renderOrder = 1; m.visible = false;
  scene.add(m);
  return m;
})();
const root = document.documentElement, page = $("page");
const status = $("status"), white = new THREE.Color("#fff"), red = new THREE.Color("#ff6a4d");
let innerHeightNow = 1, width = 1;
let still = false; // the last frame of the film is on the canvas
function resize() {
  still = false;
  const b = canvas.parentElement.getBoundingClientRect();
  innerHeightNow = b.height; width = b.width;
  hero.style.height = `${(FREE + 1) * b.height}px`;
  // From END to FREE both screens are stuck in place and slide() moves them, so the speed limit holds there too.
  root.style.setProperty("--hold", `${(FREE - END) * b.height}px`);
  root.style.setProperty("--screen", `${b.height}px`);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(b.width, b.height, false);
  camera.aspect = b.width / b.height;
}
addEventListener("resize", resize);
resize();

const scrolled = () => clamp(scrollY / innerHeightNow, 0, LAST);
function draw(u) {
  const cx = width / 2, cy = innerHeightNow / 2, minutes = STORY.frozenAt;
  let dim = 0, night = 0, o = [0, 0, 0], sheet = [0, 0, 0, 0.5, 0], time = 0, note = "", end = 0, small = ramp(u, WORK - 0.05, WORK + 0.05), big = 0;

  if (u < WORK) {
    pose("still", 0);
    shot(wideEye.clone().lerp(V(0, -1.05, 0.74), u / WORK), wideAt, 30);
    const out = clamp((u - 0.12) / 0.75);
    sheet = [out < 1 ? 1 : 0, cx, cy - innerHeightNow * (0.03 + out * 1.05), Math.min(0.5, 0.62 * width / innerHeightNow), -2 + out * 5];
    o[0] = ramp(u, 0.7, 1.0) * (1 - ramp(u, WORK - 0.35, WORK - 0.08));
    dim = Math.max(o[0], (1 - out) * 0.9);
  } else if (u < DROP) {
    const x = (u - WORK) / CUT, i = Math.min(Math.floor(x), SHOTS.length - 1), k = x - i, s = SHOTS[i];
    pose(s[0], k * s[1]);
    shot(s[2].clone().lerp(s[3], k), s[4].clone().lerp(s[5], k), s[6]);
    time = minutes * (u - WORK) / (DROP - WORK);
  } else {
    const p = 0.36 * clamp((u - FREEZE) / 1.75), b = ramp(u, FREEZE + 1.75, RESUME);
    const [e, a, f] = orbit(p);
    shot(e.lerp(waitEye, b), a.lerp(waitAt, b).lerp(clockAt, ramp(u, CLOCK - 0.3, RUN)), f + (27 - f) * b + 2.5 * ramp(u, CLOCK - 0.3, RUN));
    o[1] = ramp(p, 0.035, 0.09) * (1 - ramp(p, 0.27, 0.35));
    o[2] = ramp(u, ASK, ASK + 0.3) * (1 - ramp(u, ASK + 1.0, ASK + 1.3));
    dim = Math.max(o[1] * 0.8, o[2] * 0.75);
    small = 1 - ramp(u, ASK - 0.2, ASK + 0.1);
    big = ramp(u, CLOCK, RUN);
    time = minutes;
    if (u < RUN) {
      // Time stops with the jar in the air, then runs again: it lands and the arm backs away.
      const loose = clamp((u - RESUME) / 0.65);
      pose("back", lengthOf("back") * clamp((u - RESUME - 0.2) / 0.8));
      fall(u < RESUME ? FALL * (1 - (1 - clamp((u - DROP) / (FREEZE - DROP))) ** 2) : FALL + (lengthOf("fall") - FALL) * loose);
    } else {
      let at = RUN, i = 0;
      while (i < WAIT.length - 1 && u >= at + WAIT[i][2]) { at += WAIT[i][2]; time += WAIT[i][1]; i++; }
      const [what, seconds, screens] = WAIT[i], k = clamp((u - at) / screens);
      time += seconds * k;
      if (what === "think") {
        pose(i === 0 ? "try1" : i === 2 ? "try2" : "end", 0);
        note = `Thinking for ${Math.floor(seconds * k)}s`;
      } else {
        pose(what, lengthOf(what) * k);
        note = what === "try1" ? "Second try" : "Third try";
      }
      end = clamp((u - OUT) / 0.75);
      if (end > 0) note = "";
    }
    night = big + 0.5 * ramp(end, 0.25, 0.6);
  }
  lines.forEach((_, i) => show(i, o[i], i ? (1 - o[i]) * 3 * (i === 1 && u > FREEZE + 0.9 || i === 2 && u > ASK + 0.8 ? -1 : 1) : 0));
  shade.style.opacity = dim;
  print(...sheet);
  // The room goes dark around the clock.
  renderer.toneMappingExposure = 1 - 0.5 * night;
  if (big > 0) {
    const em = Math.min(0.36, 0.88 * camera.aspect / SPAN), sink = ramp(end, 0.32, 0.62), rise = clamp((end - 0.45) / 0.4);
    // At the limit the clock turns red and holds, then sinks behind the table while the verdict drops in.
    setClock(time, big, 0, 0.40 - (1 - big) * 0.12 - sink * 1.05, em, 2.6);
    clock.material.color.lerpColors(white, red, ramp(end, 0, 0.1));
    over.visible = rise > 0;
    const land = 1 - (1 - rise) ** 3, h = 5.2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    stand(over, 0, 0.40 + (1 - land) * 1.1, em * 0.84, 2.6, h);
    status.style.top = `${innerHeightNow * (0.30 - em * 0.42)}px`;
  } else {
    over.visible = false;
    clock.material.color.copy(white);
    const em = Math.max(0.075 * Math.min(1, camera.aspect), 30 / innerHeightNow), edge = Math.max(width < 700 ? 20 : 52, (width - 1360) / 2 + 52);
    setClock(time, small, 1 - 2 * (edge + em * SPAN / 2 * innerHeightNow) / width, -1 + 2 * (30 / innerHeightNow + em * 0.5), em, 0);
  }
  if (status.textContent !== note) status.textContent = note;
  renderer.render(scene, camera);
}
// Fast scrolling must not turn the film into flicker. The playhead has a top speed, in screens per second, and the
// page may run only LEAD ahead of it. The view is pinned, so holding the page back is not visible as a jump.
const LEAD = 0.35, pace = u => (u > END ? 1.2 : u > WORK - 0.1 && u < FREEZE ? 0.8 : 1.25), REWIND = 2.2;
let visible = true, inside = null, jump = null, aim = null; // jump: a deliberate leap; aim: the section the address names
let leaf = 0; // how far the page below has come in, from 0 to 1
new IntersectionObserver(e => { visible = e.at(-1).isIntersecting; }).observe(canvas);
const go = u => scrollTo({ top: u * innerHeightNow, behavior: "instant" });
const leap = () => { jump = { y: scrollY, still: 0 }; };
const settle = () => { now = scrolled(); inside = scrollY / innerHeightNow < FREE - 0.002; slide(); };
function slide() {
  const h = Math.max(innerHeightNow, innerHeight), y = scrollY;
  leaf = clamp((now - END) / (LAST - END));
  const off = leaf === 1 ? 0 : Math.max(0, y - FREE * innerHeightNow) - Math.max(0, END * innerHeightNow - y); // outside the stuck range
  const up = Math.round(leaf * h * devicePixelRatio) / devicePixelRatio; // whole pixels keep the picture and text steady
  page.style.transform = leaf === 1 && !off ? "" : `translateY(${h - up + off}px)`;
  canvas.parentElement.style.transform = leaf === 0 ? "" : `translateY(${-up}px)`;
  page.style.willChange = canvas.parentElement.style.willChange = now > END - 0.5 && leaf < 1 ? "transform" : "";
  page.style.visibility = leaf === 0 ? "hidden" : "";
}
// Go straight to a part of the page below the film.
function showPart(el) {
  const y = el.getBoundingClientRect().top - page.getBoundingClientRect().top;
  go(FREE + (el.id === "purpose" ? 0 : y / innerHeightNow));
  jump = null;
  settle();
}
window.showPart = showPart;
function release() { // the page has arrived: move on to where scrolling is free, keeping any scroll beyond LAST
  go(FREE + Math.max(0, scrollY / innerHeightNow - LAST));
  now = LAST;
  inside = false;
}
function advance(dt) {
  let past = scrollY / innerHeightNow, u = scrolled();
  now ??= u;
  inside ??= past < FREE - 0.002;
  if (jump) {
    // Leave the picture alone while the page travels, then fade in wherever it stops.
    jump.still = scrollY === jump.y ? jump.still + dt : 0;
    jump.y = scrollY;
    if (jump.still < 0.35) return;
    jump = null;
    if (aim) { showPart(aim); aim = null; return; }
    if (past < FREE && Math.abs(u - now) > LEAD) canvas.parentElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
    settle();
    return;
  }
  if (!inside) {
    if (past >= FREE - 0.002) { now = LAST; return; }
    go(LAST - (FREE - past)); // scrolling back up into the film
    inside = true;
    past = scrollY / innerHeightNow;
  }
  if (calm) { now = scrolled(); if (now >= LAST - 0.002) release(); return; }
  const most = Math.min(now + LEAD, LAST);
  if (past > most) go(most);
  else if (past < now - LEAD) go(now - LEAD);
  const step = (scrolled() - now) * (1 - Math.exp(-dt * (now > END ? 14 : 9)));
  now += Math.min(Math.max(step, -(now > END ? pace(now) : REWIND) * dt), pace(now) * dt);
  if (now > LAST - 0.003) release();
}
function loop(ms) {
  const dt = Math.min((ms - last) / 1000 || 0, 0.1);
  last = ms;
  advance(dt);
  if (!jump) slide();
  if (leaf < 1 && (visible || leaf > 0) && !(still && now >= END)) { draw(Math.min(now, END)); still = now >= END; }
  requestAnimationFrame(loop);
}
// Links that cross the film go straight there. Travelling through it would be the flicker we avoid.
document.addEventListener("click", e => {
  const link = e.target.closest?.('a[href^="#"]'), to = link && document.querySelector(link.hash);
  if (!to || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || (to !== hero && scrollY >= (FREE - 0.002) * innerHeightNow)) return;
  e.preventDefault();
  window.releasePage?.(true);
  history.pushState(null, "", link.hash);
  if (to === hero) { go(0); jump = null; settle(); } else showPart(to);
  if (!calm) document.body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
});
addEventListener("keydown", e => { if (e.key === "Home" || e.key === "End") leap(); });
// Only keyboard navigation should scroll a control into view. Moving it on pointer down loses the click.
document.addEventListener("focusin", e => {
  if (page.contains(e.target) && e.target.matches(":focus-visible") && scrollY < (FREE - 0.002) * innerHeightNow) showPart(e.target);
});
addEventListener("popstate", leap);
addEventListener("hashchange", () => { const to = $(location.hash.slice(1)); if (page.contains(to)) showPart(to); else leap(); });
await renderer.compileAsync(scene, camera);
root.classList.add("filmed");
settle();
if (location.hash && location.hash !== "#stage") {
  // Opened on a link further down: go there now, and line up once more when the page has settled.
  aim = $(location.hash.slice(1));
  if (aim) showPart(aim);
  for (const e of ["wheel", "touchstart", "keydown"]) addEventListener(e, () => { aim = null; }, { once: true, passive: true });
  leap();
}
draw(Math.min(now, END));
hero.classList.add("ready");
setTimeout(() => window.releasePage?.(), calm ? 0 : 900); // after the scene has faded in
requestAnimationFrame(loop);
