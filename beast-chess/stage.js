import * as T from "../cave-river-quest/vendor/three.module.js";
import { createBeast, evolve } from "./creatures.js";
import {
  index,
  square,
  castleRook,
  captureSquare,
  growth,
  energy,
  form,
} from "./match.js";

const PI = Math.PI,
  sin = Math.sin,
  cos = Math.cos,
  clamp = (t) => Math.max(0, Math.min(1, t)),
  smooth = (t) => t * t * (3 - 2 * t);
const pitch = (54 * PI) / 180,
  sy = sin(pitch);
export const frame = { width: 8.64, height: 8.82 * sy, top: 0.55 };
const coords = (i) => [(i % 8) - 3.5, Math.floor(i / 8) - 3.5];
function canvasTexture(n, paint) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  paint(c.getContext("2d"), n);
  const mat = new T.CanvasTexture(c);
  mat.colorSpace = T.SRGBColorSpace;
  return mat;
}
function slab(scene, x, y, z, w, h, d, color) {
  const box = new T.Mesh(
    new T.BoxGeometry(w, h, d),
    new T.MeshPhongMaterial({ color, shininess: 18 }),
  );
  box.position.set(x, y, z);
  scene.add(box);
}
function makeBoard(scene) {
  slab(scene, 0, -0.24, 0, 8.39, 0.21, 8.39, "#412432");
  slab(scene, 0, -0.16, 0, 8.48, 0.07, 8.47, "#f0a939");
  slab(scene, 0, -0.105, 0, 8.44, 0.084, 8.44, "#0c4143");
  slab(scene, 0, -0.065, 0, 8.146, 0.035, 8.146, "#e9a541");
  slab(scene, 0, -0.05, 0, 8.085, 0.052, 8.085, "#532c22");
  for (const x of [-4.117, 4.117])
    for (const z of [-4.117, 4.117]) {
      const slot = new T.Mesh(
        new T.OctahedronGeometry(0.117),
        new T.MeshPhongMaterial({ color: 0xe79a37 }),
      );
      slot.position.set(x, -0.025, z);
      scene.add(slot);
      const stone = new T.Mesh(
        new T.OctahedronGeometry(0.07),
        new T.MeshPhongMaterial({ color: 0x00d9b4 }),
      );
      stone.position.set(x, 0.036, z);
      scene.add(stone);
    }
  const tex = new T.TextureLoader().load("assets/terrain.webp");
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new T.MeshBasicMaterial({ map: tex });
  for (let i = 0; i < 64; i++) {
    const [x, z] = coords(i),
      dark = Number(((i % 8) + Math.floor(i / 8)) % 2);
    const geo = new T.PlaneGeometry(0.991, 0.991),
      uv = geo.attributes.uv;
    for (let n = 0; n < uv.count; n++)
      uv.setXY(
        n,
        (dark + 0.007 + 0.986 * uv.getX(n)) * 0.5,
        0.007 + 0.986 * uv.getY(n),
      );
    const tile = new T.Mesh(geo, mat);
    tile.rotation.x = -PI / 2;
    tile.rotation.z = (PI / 2) * ((i * 179 + Math.floor(i / 8) * 2) % 4);
    tile.position.set(x, 0, z);
    scene.add(tile);
  }
}
function glowTexture() {
  return canvasTexture(128, (g, n) => {
    const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, "rgba(255,255,255,.72)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });
}
function makeBurst(scene, map) {
  const sparks = [];
  for (let i = 0; i < 26; i++) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        blending: T.AdditiveBlending,
        color: i % 3 === 1 ? 0xffed8d : 0xffb13f,
      }),
    );
    s.renderOrder = 20;
    scene.add(s);
    sparks.push(s);
  }
  return (x, z, p, impact) => {
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i],
        a = i * 2.399,
        r = (0.27 + (i % 6) * 0.117) * (impact ? 1.5 : 0.69);
      s.visible = p > 0 && p < 1 && (impact || i < 12);
      if (!s.visible) continue;
      s.position.set(
        x + cos(a) * r * p,
        (impact ? 0.49 : 0.08) + sin(p * PI) * r * 0.63,
        z + sin(a) * r * p,
      );
      s.scale.setScalar(
        (i === 0 && impact ? 0.79 : 0.055 + (i % 5) * 0.042) * (1 - p * 0.8),
      );
      s.material.opacity = 1 - p * p;
    }
  };
}
function makeSignature(scene, map) {
  const sprites = [];
  for (let n = 0; n < 36; n++) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: T.AdditiveBlending,
      }),
    );
    s.renderOrder = 40;
    scene.add(s);
    sprites.push(s);
  }
  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(
      new T.RingGeometry(0.92, 1, 52),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    ring.rotation.x = -PI / 2;
    ring.renderOrder = 31;
    scene.add(ring);
    ripples.push(ring);
  }
  function show(type, origin, target, p) {
    const visible = p > 0.29 && p < 0.95,
      d = clamp((p - 0.29) / 0.66);
    for (let i = 0; i < 3; i++) {
      const ring = ripples[i],
        v = (d - 0.23 - i * 0.106) * 1.46;
      ring.visible =
        visible &&
        v > 0 &&
        v < 1 &&
        (type === "r" || type === "k" || type === "q");
      if (!ring.visible) continue;
      ring.position.set(target[0], 0.15, target[1]);
      ring.material.color.set(
        type === "r" ? 0xffcb57 : type === "k" ? 0xa6ffff : 0xff9a31,
      );
      ring.scale.setScalar(0.09 + (type === "k" ? 1.4 : 0.99) * v);
      ring.material.opacity = 1 - v;
    }
    for (let i = 0; i < sprites.length; i++) {
      const s = sprites[i],
        u = i / sprites.length,
        a = 2 * PI * u;
      s.visible = visible;
      if (!visible) continue;
      s.material.opacity = sin(PI * d);
      let [x, z] = target,
        y = 0.48,
        w = 0.13,
        col = 0xffaf46;
      if (type === "n") {
        const k = clamp(d * 1.54 - u * 0.72);
        x = origin[0] + (x - origin[0]) * k + 0.16 * sin(17 * k + a * 3);
        z = origin[1] + (z - origin[1]) * k + 0.09 * cos(a * 3);
        y = 0.52 + sin(PI * k) * 0.58 + u * 0.23;
        col = i % 4 === 0 ? 0xffda69 : 0xff5615;
        w = 0.29 + 0.16 * u;
      } else if (type === "q") {
        const j = i % 3,
          v = (i - j) / 33;
        x += 0.53 - v * 1.17 + j * 0.12;
        z += -0.36 + 1.03 * v + j * 0.04;
        y = 0.95 - v * 0.57;
        s.material.opacity *= clamp(9 * (d * 1.68 - v * 0.6 - j * 0.1));
        w = 0.23;
      } else if (type === "b") {
        x += cos(a) * (0.53 + 0.48 * d);
        z += sin(a) * (0.53 + 0.48 * d);
        y = 0.54 + 0.37 * cos(a * 3 + 7 * d);
        w = i % 3 === 0 ? 0.29 : 0.14;
        col = 0x6bdfff;
      } else {
        const r = 0.35 + d * (0.36 + (0.43 * (i % 4)) / 4);
        x += r * cos(a);
        z += r * sin(a);
        y = 0.19 + sin(d * PI) * (0.4 + 0.18 * cos(7 * a));
        col = type === "k" ? 0x83e7ff : type === "p" ? 0xffcd45 : 0xf9aa37;
      }
      s.material.color.set(col);
      s.scale.setScalar(w);
      s.position.set(x, y, z);
    }
  }
  return show;
}

function makeFlourish(scene) {
  const arc = new T.Group();
  scene.add(arc);
  // A curved flash of light and two cartoon mitts spring up together on contact.
  for (let i = 0; i < 3; i++) {
    const m = new T.MeshBasicMaterial({
      color: [0xff9d26, 0xffef74, 0xfffcea][i],
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      depthTest: false,
    });
    const trail = new T.Mesh(
      new T.RingGeometry(
        0.56 + i * 0.059,
        0.642 + i * 0.059,
        42,
        1,
        0,
        PI * 1.09,
      ),
      m,
    );
    trail.renderOrder = 32 + i;
    arc.add(trail);
  }
  for (const s of [-1, 1]) {
    const glove = new T.Group();
    arc.add(glove);
    glove.position.set(s * 0.56, 0.21, 0);
    const material = new T.MeshPhongMaterial({
      color: s < 0 ? 0xffc444 : 0xf9eee1,
      depthTest: false,
    });
    for (let i = 0; i < 5; i++) {
      const b = new T.Mesh(
        new T.SphereGeometry(i === 0 ? 0.145 : 0.061, 12, 8),
        material,
      );
      b.position.set(
        i === 0 ? 0 : -s * 0.11,
        i === 0 ? 0 : (i - 2.5) * 0.066,
        0,
      );
      b.renderOrder = 36;
      glove.add(b);
    }
  }
  // A toy-like, luminous fantasy flourish seen only during a capture.
  const sword = new T.Group();
  sword.position.set(-0.56, 0.21, 0.03);
  sword.rotation.z = -1.03;
  arc.add(sword);
  function ornament(shape, color, x, y, layer) {
    const mesh = new T.Mesh(
      shape,
      new T.MeshBasicMaterial({ color, depthTest: false, depthWrite: false }),
    );
    mesh.position.set(x, y, 0);
    mesh.renderOrder = layer;
    sword.add(mesh);
    return mesh;
  }
  const light = new T.Shape();
  light.moveTo(-0.106, 0.21);
  light.lineTo(-0.105, 0.79);
  light.quadraticCurveTo(-0.096, 0.99, 0, 1.13);
  light.quadraticCurveTo(0.096, 0.99, 0.105, 0.79);
  light.lineTo(0.106, 0.21);
  light.closePath();
  ornament(new T.ShapeGeometry(light), 0x145a82, 0, 0, 37);
  ornament(new T.ShapeGeometry(light), 0x94ecff, 0, 0.02, 38).scale.set(
    0.81,
    0.934,
    1,
  );
  ornament(new T.ShapeGeometry(light), 0xffffff, -0.034, 0.033, 39).scale.set(
    0.42,
    0.889,
    1,
  );
  ornament(new T.SphereGeometry(1, 12, 8), 0xffac31, 0, 0.21, 40).scale.set(
    0.245,
    0.056,
    0.06,
  );
  ornament(new T.OctahedronGeometry(0.083), 0x1c968e, 0, 0.2, 41);
  ornament(new T.OctahedronGeometry(0.093), 0xffcf45, 0, -0.2, 35);

  arc.rotation.x = -pitch;
  arc.visible = false;
  return (x, z, p) => {
    arc.visible = p > 0 && p < 1;
    if (!arc.visible) return;
    arc.position.set(x, 0.72, z);
    arc.rotation.z = -0.87 + p * 2.9;
    arc.scale.setScalar(0.4 + 0.82 * Math.sin(p * PI));
    arc.children.slice(0, 3).forEach((b) => (b.material.opacity = sin(p * PI)));
  };
}
export function animateBeast(
  b,
  t,
  motion = 0,
  wave = 0,
  cheer = 0,
  gait = t * 17,
) {
  const { j, type, home } = b,
    walk = sin(gait) * motion,
    body = j.body;
  body.position.y = 0.012 * sin(t * 2.6) + Math.abs(walk) * 0.06;
  j.pose.rotation.y =
    home + wave * 1.28 + (motion ? 0.09 * walk : 0.018 * sin(t * 1.7));
  j.pose.rotation.x = -0.28 - 0.09 * cheer + 0.12 * wave;
  body.rotation.z = 0.038 * walk + 0.14 * wave;
  j.head.rotation.set(
    0.05 * sin(t * 2.63) - 0.2 * cheer + 0.29 * wave,
    0.09 * sin(t * 1.9) + 0.15 * wave,
    0.047 * cos(t * 1.5) + cheer * 0.13,
  );
  if (j.trunk)
    j.trunk.rotation.z = 0.17 * sin(t * 2.2) + wave * 1.75 + cheer * 1.12;
  for (let s of [-1, 1]) {
    for (const k of [s, 2 * s]) {
      const leg = j["foot" + k];
      if (!leg) continue;
      const direction = s * (Math.abs(k) === 1 ? 1 : -1);
      leg.rotation.x = walk * direction * 0.79;
      leg.position.y =
        leg.userData.restY +
        Math.max(0, cos(gait) * direction) * motion * 0.092;
    }
    const arm = j["arm" + s];
    if (arm) {
      arm.rotation.x = -s * 0.32 * walk - 1.3 * wave;
      arm.rotation.z =
        s * (0.15 + 0.11 * sin(t * 3) + 0.84 * cheer + 1.24 * wave);
    }
    const wing = j["wing" + s];
    if (wing)
      wing.rotation.z =
        s *
        (0.1 + 0.14 * sin(t * 3) + motion * 0.75 * sin(t * 22) + 0.32 * cheer);
    const plume = j["plume" + s];
    if (plume.visible) {
      plume.rotation.z = s * (0.08 * sin(t * 3.6) + 0.22 * cheer);
      plume.rotation.y = s * (0.18 * sin(t * 3) + 0.37 * walk);
    }
  }
}
// Produce a transparent portrait from the real piece for menus and non-WebGL fallback.
export function portrait(type, color, renderer, wins = 0, champion = false) {
  const scene = new T.Scene(),
    c = new T.OrthographicCamera(-0.7, 0.7, 0.74, -0.66, 0.1, 25);
  c.position.set(0, 4.2, 9);
  c.lookAt(0, 0.51, 0);
  const beast = createBeast(type, color, wins, champion);
  scene.add(beast.root);
  lights(scene);
  renderer.setSize(320, 320, false);
  renderer.render(scene, c);
  return renderer.domElement.toDataURL();
}
function lights(scene) {
  scene.add(new T.HemisphereLight(0xfffdf6, 0xf0c5df, 1.52));
  const sun = new T.DirectionalLight(0xfff3d3, 2.12);
  sun.position.set(-5, 8, 5);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xb3f7ff, 1.63);
  rim.position.set(3, 4, -4);
  scene.add(rim);
}
export function makeStage(canvas, onLost) {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context) throw new Error("WebGL 2 is unavailable");
  const renderer = new T.WebGLRenderer({
    context,
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    onLost();
  });
  const scene = new T.Scene(),
    w = frame.width / 2,
    h = frame.height / 2;
  // A second pass lets short legs remain visible when crossing a busy row.
  const parade = new T.Scene();
  lights(parade);
  renderer.autoClear = false;
  function paint() {
    renderer.clear();
    renderer.render(scene, camera);
    if (moving?.walker) {
      renderer.clearDepth();
      renderer.render(parade, camera);
    }
  }
  const camera = new T.OrthographicCamera(-w, w, h, -h, 0.1, 80);
  const offset = frame.top - (8.82 - 8) / 2;
  camera.position.set(0, 16 * sy, 16 * cos(pitch) - offset);
  camera.lookAt(0, 0, -offset);
  lights(scene);
  makeBoard(scene);
  const glow = glowTexture(),
    burst = makeBurst(scene, glow),
    flash = makeFlourish(scene),
    signature = makeSignature(scene, glow);
  const sparkMap = canvasTexture(64, (g) => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(32, 0);
    for (let i = 0; i < 4; i++) {
      g.quadraticCurveTo(34, 30, 64, 32);
      g.translate(32, 32);
      g.rotate(PI / 2);
      g.translate(-32, -32);
    }
    g.fill();
  });
  const auraGeo = new T.RingGeometry(0.88, 1, 56).rotateX(-PI / 2);
  const effects = new Map();
  function powerEffect(b, wins, champion, pulse, t) {
    if (!wins) return;
    const color = energy(wins, champion);
    if (!effects.has(color)) {
      effects.set(color, {
        band: new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
        shine: new T.SpriteMaterial({
          map: glow,
          color,
          transparent: true,
          depthWrite: false,
          opacity: 0.6,
          blending: T.AdditiveBlending,
        }),
        star: new T.SpriteMaterial({
          map: sparkMap,
          color,
          transparent: true,
          depthWrite: false,
        }),
      });
    }
    const mats = effects.get(color);
    if (!b.aura) {
      const band = new T.Mesh(auraGeo, mats.band);
      band.position.y = 0.082;
      const shine = new T.Sprite(mats.shine);
      shine.position.set(0, 0.36, -0.28);
      const stars = Array.from({ length: 10 }, () => new T.Sprite(mats.star));
      b.root.add(band, shine, ...stars);
      b.aura = { band, shine, stars };
    }
    const { band, shine, stars } = b.aura;
    band.material = mats.band;
    shine.material = mats.shine;
    const radius = b.type === "p" ? 0.39 : 0.47;
    band.scale.setScalar(radius + 0.018 * sin(4 * t) + 0.27 * pulse);
    shine.scale.setScalar(1.35 + 0.09 * sin(5 * t) + pulse);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i],
        phase = (t * 0.46 + i * 0.36) % 1;
      const orbit = champion ? 7 : Math.min(5, 2 + wins);
      s.visible = i < orbit || pulse > 0;
      if (!s.visible) continue;
      const angle = i * 2.4 + 2 * t;
      s.material = mats.star;
      s.scale.setScalar(
        (0.045 + 0.123 * sin(PI * phase) + 0.12 * pulse) *
          (i < orbit ? 1 : pulse),
      );
      s.position.set(
        cos(angle) * (radius + 0.21 * pulse),
        0.2 + phase * (0.8 + 0.39 * pulse),
        sin(angle) * (radius + 0.12 * pulse),
      );
    }
  }
  const shadowGeometry = new T.PlaneGeometry(1.26, 1.15).rotateX(-PI / 2);
  const shadowMaterial = new T.MeshBasicMaterial({
    map: glow,
    color: 0x130c19,
    opacity: 0.76,
    transparent: true,
    depthWrite: false,
  });
  let pieces = [],
    side = "w",
    moving = null,
    motion = false,
    selected = null,
    celebrate = null,
    stopped = false;
  const marks = [];
  for (let i = 0; i < 64; i++) {
    const [x, z] = coords(i);
    const m = new T.Mesh(
      new T.PlaneGeometry(0.98, 0.98).rotateX(-PI / 2),
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    m.position.set(x, 0.008, z);
    m.visible = false;
    scene.add(m);
    marks.push(m);
  }
  const table = canvas.parentElement;
  function resize() {
    if (stopped) return;
    if (dancing) return dancing();
    const rect = table.getBoundingClientRect(),
      width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!rect.width || !width || !height) return;
    const unit = rect.width / frame.width;
    camera.right = (width * 0.5) / unit;
    camera.left = -camera.right;
    camera.top = (height * 0.5) / unit;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    // Convert the live bench in screen space to the camera's ground plane.
    if (moving?.seat && moving.move.captured) {
      const target = moving.seat.getBoundingClientRect();
      const tools = document.getElementById("tools").getBoundingClientRect();
      const centre = rect.left + rect.width * 0.5;
      moving.end = {
        gap:
          tools.left > centre && target.bottom < tools.top
            ? (tools.left - centre) / unit - 0.84
            : null,
        x:
          (target.left + target.width * 0.5 - rect.left - rect.width * 0.5) /
          unit,
        z:
          (target.top + target.height * 0.76 - rect.top - rect.height * 0.5) /
            (sy * unit) -
          offset -
          0.105,
        size: target.width / (unit * 1.27),
      };
    }
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 2, 2100 / Math.max(width, height)),
    );
    renderer.setSize(width, height, false);
    draw(performance.now());
  }
  let dancing = null;
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(table);
  function set(game, player, { power, champions }) {
    side = player;
    for (const b of pieces) {
      b.root.removeFromParent();
      scene.remove(b.shadow);
    }
    pieces = [];
    moving = null;
    const extended = canvas.classList.contains("journey");
    canvas.classList.remove("journey");
    for (const p of game.board().flat().filter(Boolean)) {
      const wins = power.get(p.square) || 0;
      const champion = champions.has(p.square);
      const b = createBeast(p.type, p.color, wins, champion);
      b.wins = wins;
      b.champion = champion;
      b.restScale = b.j.pose.scale.x;
      b.square = p.square;
      b.i = index(p.square, side);
      b.shadow = new T.Mesh(shadowGeometry, shadowMaterial);
      scene.add(b.shadow, b.root);
      pieces.push(b);
    }
    if (extended) resize();
    else draw(performance.now());
  }
  function highlight(map, sel, winner, reduced) {
    selected = sel;
    celebrate = winner;
    motion = !reduced;
    marks.forEach((m, i) => {
      const entry = map[square(i, side)];
      m.visible = !!entry;
      if (entry) {
        m.material.color.set(entry[0]);
        m.material.opacity = entry[1];
      }
    });
  }
  function draw(now) {
    if (stopped) return;
    let t = motion ? now * 0.001 : 0;
    const m = moving?.move,
      p = m ? clamp((now - moving.start) / moving.time) : 0;
    const hit = m?.captured,
      beat = hit ? clamp(p * 2) : p,
      travel = motion ? smooth(clamp(beat / (hit ? 0.62 : 0.91))) : 1;
    const dest = m ? coords(index(m.to, side)) : null;
    burst(0, 0, 0, false);
    flash(0, 0, 0);
    signature(
      m?.piece,
      m && coords(index(m.from, side)),
      dest,
      hit && motion ? beat : 0,
    );
    for (const b of pieces) {
      const active = m && m.from === b.square,
        victim = m && moving.victim === b.square,
        rook = m && moving.rook?.[0] === b.square;
      let [x, z] = coords(b.i),
        y = 0.02,
        action = 0,
        step = 0,
        spin = 0,
        size = 1,
        cheer = 0,
        pulse = 0,
        grow = 0,
        face = 0,
        stroll = 0,
        gait,
        landing = 0;
      if (active || rook) {
        const [tx, tz] = active ? dest : coords(index(moving.rook[1], side));
        const length = Math.hypot(tx - x, tz - z),
          stride = sin(PI * travel);
        x += (tx - x) * travel;
        z += (tz - z) * travel;
        step = stride;
        y +=
          b.type === "n"
            ? stride * 1.05
            : Math.abs(sin(travel * PI * Math.ceil(length))) * 0.155;
        if (motion && active) {
          if (hit) {
            const prep = sin(PI * clamp(p / 0.115));
            action = sin(PI * clamp((beat - 0.27) / 0.43));
            size += 0.14 * action - 0.09 * prep;
            x -= (0.11 * prep * (tx - coords(b.i)[0])) / length;
            z -= (0.11 * prep * (tz - coords(b.i)[1])) / length;
            if (b.type === "q") y += stride * 0.32;
            if (b.type === "b" || b.type === "r")
              spin = smooth(clamp((beat - 0.24) / 0.46)) * PI * 2;
            flash(x, z, (beat - 0.26) / 0.49);
            burst(tx, tz, (beat - 0.48) / 0.52, true);
            grow = smooth(clamp((p - 0.34) / 0.19));
            pulse = sin(PI * clamp((p - 0.35) / 0.36));
            cheer = sin(PI * clamp((p - 0.31) / 0.49));
            const backRank = tz === -3.5;
            if (backRank) z += 0.21 * pulse;
            y += (backRank ? 0.09 : 0.29) * pulse;
            size += (backRank ? 0.14 : 0.22) * pulse;
            if (p > 0.53) burst(tx, tz, (p - 0.53) / 0.25, false);
          } else
            burst(x, z, travel < 0.5 ? travel * 2 : (travel - 0.5) * 2, false);
        }
        if (!motion) {
          y = 0.02;
          step = 0;
        }
      } else if (victim) {
        if (!motion || !moving.end) {
          b.root.visible = b.shadow.visible = false;
          continue;
        }
        if (p >= 0.225) {
          if (!moving.walker) {
            moving.walker = b;
            parade.add(b.root);
          }
          const end = moving.end;
          const recoil = clamp((p - 0.225) / 0.155);
          const right = end.x > 3.95;
          const leap = right ? 0.795 : 0.704;
          const pace = clamp((p - 0.38) / (leap - 0.38));
          const hop = clamp((p - leap) / (0.96 - leap));
          const walk = 0.5 * (pace + smooth(pace));
          // On phones, pass between the two controls above the board before
          // turning towards the bench. Recompute this path on rotation.
          const leaveX = right
            ? Math.min(end.x - 0.35, 4.12)
            : (end.gap ?? end.x);
          const leaveZ = right
            ? end.z + (z - end.z) * 0.28
            : Math.max(-4.06, end.z + 0.46);
          const startX = Math.min(3.72, x + 0.73);
          const startZ = z + (z < 0 ? 0.49 : -0.49);
          const distance = Math.hypot(leaveX - startX, leaveZ - startZ);
          const angle = Math.atan2(leaveX - startX, leaveZ - startZ);
          x =
            T.MathUtils.lerp(x, startX, smooth(recoil)) +
            (leaveX - startX) * walk +
            (end.x - leaveX) *
              smooth(end.gap === null ? hop : clamp((hop - 0.26) / 0.74));
          z =
            T.MathUtils.lerp(z, startZ, smooth(recoil)) +
            (leaveZ - startZ) * walk +
            (end.z - leaveZ) * smooth(hop);
          stroll =
            smooth(clamp((p - 0.31) / 0.09)) *
            (1 - smooth(clamp((p - leap + 0.02) / 0.13)));
          face = angle;
          gait =
            walk *
            PI *
            2 *
            Math.max(2, Math.min(4, Math.round(distance * 0.62)));
          step = 1.18 * stroll;
          y +=
            (z < -3.2 ? 0.21 : 0.52) * sin(recoil * PI) +
            0.063 * Math.abs(sin(gait)) * stroll +
            0.43 * sin(PI * hop);
          spin = -0.28 * sin(PI * recoil);
          landing = sin(PI * clamp((p - 0.93) / 0.07));
          size = T.MathUtils.lerp(
            1 - 0.13 * walk,
            end.size / (b.type === "p" ? 0.919 : 0.865),
            smooth(hop),
          );
          b.j.base.scale.setScalar(1 - smooth(recoil) + smooth(hop));
          b.j.pose.position.y = 0.156 * b.j.base.scale.x;
          b.shadow.visible = p < leap && Math.abs(z) < 4.05;
          if (p > 0.92) burst(end.x, end.z, (p - 0.92) / 0.08, false);
        }
      } else if (!m && selected === b.square) {
        y += 0.095 + 0.023 * sin(t * 6);
        cheer = 0.45;
      } else if (celebrate === b.color) {
        cheer = 1;
        y += motion ? Math.abs(sin(t * 5 + b.i)) * 0.19 : 0;
      }
      if (active && hit && z < -3) y = Math.min(y, 0.14 + (z + 3.5) * 1.35);
      b.root.position.set(x, y, z + 0.105);
      b.root.rotation.y = spin;
      b.root.scale.setScalar(size * (b.type === "p" ? 0.919 : 0.865));
      b.root.scale.y *= 1 - 0.11 * landing;
      const upgrading = active && hit && grow > 0;
      const wins = upgrading ? moving.next.power : b.wins;
      const champion = upgrading ? moving.next.champion : b.champion;
      if (upgrading)
        evolve(
          b,
          T.MathUtils.lerp(form(b.wins), form(wins), grow),
          b.champion ? 1 : champion ? grow : 0,
        );
      let scale = T.MathUtils.lerp(growth(b.wins), growth(wins), grow);
      if (victim)
        scale = T.MathUtils.lerp(scale, 1, smooth(clamp((p - 0.26) / 0.18)));
      b.j.pose.scale.setScalar(b.restScale * scale);
      powerEffect(b, wins, champion, pulse, t);
      if (victim && b.aura && p > 0.32) {
        b.aura.band.visible = b.aura.shine.visible = false;
        for (const s of b.aura.stars) s.visible = false;
      }
      b.shadow.position.set(x + 0.055, 0.017, z + 0.135);
      b.shadow.scale.setScalar(0.945 * size * Math.max(0.38, 1 - y * 0.33));
      animateBeast(b, t + b.i * 0.77, step, action, cheer, gait);
      if (victim) {
        b.j.pose.rotation.y = T.MathUtils.lerp(
          b.j.pose.rotation.y,
          face,
          stroll,
        );
        b.j.pose.rotation.x += 0.28 * stroll;
        b.j.head.rotation.x += 0.23 * stroll + 0.16 * landing;
        b.j.body.rotation.z += 0.1 * sin(gait || 0) * stroll;
      }
      if (active && motion)
        b.j.pose.rotation.y +=
          sin(travel * PI) *
          Math.atan2(dest[0] - coords(b.i)[0], dest[1] - coords(b.i)[1]) *
          0.48;
    }
    paint();
  }
  let last = -Infinity,
    raf;
  function frameLoop(now) {
    if (stopped) return;
    raf = requestAnimationFrame(frameLoop);
    if (dancing) {
      dancing();
    } else if (moving || now - last >= (motion ? 54 : 240)) {
      draw(now);
      last = now;
    }
  }
  raf = requestAnimationFrame(frameLoop);
  return {
    set,
    highlight,
    dance(container, cast, clock, reduced) {
      const concert = new T.Scene(),
        lens = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
      lights(concert);
      lens.position.z = 12;
      const troupe = cast.map(({ type, color, power, champion }) => {
        const beast = createBeast(type, color, power, champion);
        beast.j.base.visible = false;
        beast.j.pose.position.y = 0;
        const shade = new T.Mesh(shadowGeometry, shadowMaterial);
        shade.rotation.x = PI / 2;
        shade.scale.y = 0.16;
        concert.add(beast.root, shade);
        return { beast, shade };
      });
      const anchor = canvas.nextSibling;
      container.append(canvas);
      let width,
        height,
        prev = -1;
      dancing = () => {
        const beat = reduced ? 0 : Math.min(32, clock());
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        if (!w || !h) return;
        if (w !== width || h !== height) {
          width = w;
          height = h;
          renderer.setPixelRatio(
            Math.min(devicePixelRatio, 2, 1800 / Math.max(w, h)),
          );
          renderer.setSize(w, h, false);
          lens.left = -w / 2;
          lens.right = w / 2;
          lens.top = h / 2;
          lens.bottom = -h / 2;
          lens.position.z = 4 * w;
          lens.far = 8 * w;
          lens.updateProjectionMatrix();
        } else if (beat === prev) return;
        prev = beat;
        const rows =
          w / h < 1.13 ? [4, 4, 4, 4] : w / h > 2.6 ? [7, 9] : [4, 6, 6];
        const unit = Math.min(
          w / Math.max(5.25, rows.at(-1) + 0.35),
          h / (rows.length + 0.62),
        );
        const spacing = Math.min(
          unit * 1.47,
          (h - 1.66 * unit) / (rows.length - 1),
        );
        let i = 0;
        for (const [row, count] of rows.entries()) {
          const size =
            unit *
            (row === 0 && count === 4 ? 1.19 : count === 4 ? 1.09 : 0.97);
          const base = (row - (rows.length - 1) / 2) * spacing - 0.65 * unit;
          for (let n = 0; n < count; n++, i++) {
            const { beast: b, shade } = troupe[i];
            const col =
              (n % 2 ? -1 : 1) *
              (Math.floor(n / 2) + (count % 2 ? (n % 2 ? 1 : 0) : 0.5));
            const phase = beat - row * 0.14 - Math.abs(col) * 0.07;
            const dancingNow = !reduced && beat < 32;
            const rhythm = dancingNow ? Math.max(0, phase) : 0;
            const stride = sin(PI * rhythm),
              swing = sin(PI * rhythm * 0.5);
            const hop = Math.abs(stride);
            const leap = rhythm % 8 >= 6 ? 0.36 : 0.19;
            const turn = smooth(clamp(((rhythm % 8) - 5.75) / 1.35)) * 2 * PI;
            const x =
              unit * (col * (count === 4 ? 1.25 : 0.96) + 0.084 * swing);
            const y = base + size * leap * hop;
            b.root.position.set(x, y, (rows.length - row) * 1.8 * unit);
            b.root.scale.setScalar(size);
            b.root.scale.y *= 0.94 + 0.1 * hop;
            animateBeast(
              b,
              rhythm,
              dancingNow ? 0.93 : 0,
              0,
              0.58 + hop * 0.4,
              PI * rhythm,
            );
            b.j.pose.rotation.x = 0.05 + 0.13 * stride;
            b.j.pose.rotation.y = b.home * 0.57 + swing * 0.48 + turn;
            b.j.body.rotation.z = 0.17 * stride;
            b.j.head.rotation.z = 0.21 * swing;
            if (b.j.trunk) b.j.trunk.rotation.z = 0.9 + 0.68 * stride;
            for (const d of [-1, 1]) {
              const arm = b.j["arm" + d];
              if (arm) arm.rotation.z = d * 1.48 + 0.82 * stride;
            }
            shade.position.set(
              x,
              base - 0.01 * size,
              b.root.position.z - 0.7 * size,
            );
            shade.scale.set(size * (1 - hop * 0.22), 1, size * 0.18);
          }
        }
        renderer.clear();
        renderer.render(concert, lens);
      };
      dancing();
      return () => {
        dancing = null;
        table.insertBefore(canvas, anchor);
        resize();
      };
    },
    play(move, time, seat, next) {
      moving = {
        move,
        next,
        seat,
        start: performance.now(),
        time,
        victim: captureSquare(move),
        rook: castleRook(move),
      };
      if (move.captured && motion) {
        canvas.classList.add("journey");
        resize();
      }
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.dispose();
    },
  };
}
