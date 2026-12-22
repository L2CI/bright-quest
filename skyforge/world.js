import * as T from "../cave-river-quest/vendor/three.module.js";
import { pivot, release, buildTitan, buildPip } from "./titans.js?v=titans-2";

const V = (x, y, z) => new T.Vector3(x, y, z),
  tau = Math.PI * 2;
const cyan = 0x43eeff,
  orange = 0xff712b;
const regions = [
  {
    key: 0xffe8bd,
    rim: 0x76d6ff,
    edge: "#67edff",
    metal: "#526a78",
    dust: "#ffefae",
  },
  {
    key: 0xcfe5ff,
    rim: 0x56ffec,
    edge: "#90fcff",
    metal: "#425582",
    dust: "#ccfaff",
  },
  {
    key: 0xffc08b,
    rim: 0xff714e,
    edge: "#ffbc55",
    metal: "#4f3e50",
    dust: "#ffad45",
  },
];
function map(size, paint, h = size) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = h;
  paint(c.getContext("2d"), size);
  const m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  return m;
}
function reflections() {
  const m = map(
    512,
    (c) => {
      const sky = c.createLinearGradient(0, 0, 0, 256);
      for (const [stop, col] of [
        [0, "#e3eaff"],
        [0.4, "#829bc5"],
        [0.5, "#ffead0"],
        [0.53, "#43506a"],
        [0.78, "#25304e"],
        [1, "#151924"],
      ])
        sky.addColorStop(stop, col);
      c.fillStyle = sky;
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#fff";
      c.fillRect(36, 24, 104, 76);
      c.fillRect(298, 72, 26, 49);
      c.fillStyle = "#182033";
      c.fillRect(198, 35, 40, 135);
    },
    256,
  );
  m.mapping = T.EquirectangularReflectionMapping;
  return m;
}
function haloMap() {
  return map(128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, alpha] of [
      [0, 1],
      [0.12, 0.82],
      [0.34, 0.33],
      [0.66, 0.086],
      [1, 0],
    ])
      g.addColorStop(stop, "rgba(255,255,255," + alpha + ")");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
function deckMap(p) {
  return map(1536, (c, w) => {
    c.translate(w / 2, w / 2);
    c.scale(w / 1536, w / 1536);
    c.fillStyle = "#162333";
    c.fillRect(-770, -770, 1540, 1540);
    const arc = (r, a, b, col, weight) => {
      c.strokeStyle = col;
      c.lineWidth = weight;
      c.beginPath();
      c.arc(0, 0, r, a, b);
      c.stroke();
    };
    const full = (r, col, weight) => arc(r, 0, tau, col, weight);
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24,
        b = a + tau / 24;
      for (const [r, d] of [
        [248, 278],
        [481, 175],
        [627, 95],
        [733, 48],
      ]) {
        arc(r, a + 0.002, b - 0.002, p.metal, d);
        arc(
          r,
          a + 0.002,
          b - 0.002,
          "rgba(200,230,255," + (i % 3) * 0.048 + ")",
          d,
        );
        arc(r + d / 2 - 3, a + 0.009, b - 0.009, "#d3dccc77", 2);
        arc(r - d / 2 + 4, a + 0.004, b - 0.004, "#1c2638", 4);
        arc(r - d / 2 + 12, a + 0.004, b - 0.004, "#1d2635aa", 2);
      }
      arc(588, a + 0.009, b - 0.009, "#9f8567", 8);
      arc(687, a + 0.011, b - 0.011, p.edge, 6);
      arc(375, a + 0.08, b - 0.08, "#b39455", 9);
      for (let j = 0; j < 8; j++) {
        const d = a + 0.022 + j * 0.03;
        arc(638, d, d + 0.016, "#172435", 32);
        arc(638, d, d + 0.003, "#bdc8d0", 30);
      }
      c.save();
      c.rotate(a);
      for (const r of [146, 350, 542, 606, 652, 721]) {
        c.fillStyle = "#1b243a";
        c.fillRect(r, -8, 15, 16);
        c.fillStyle = "#93a4b4";
        c.fillRect(r + 3, -5, 8, 10);
      }
      c.restore();
    }
    for (const r of [104, 396, 566, 702, 758]) {
      full(r, "#172338", 16);
      full(r, p.edge, 5);
    }
    for (const r of [67, 180, 492]) full(r, "#cbdedd77", 2);
    let seed = 851;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 30000; i++) {
      c.fillStyle = i % 2 ? "#ffffff10" : "#0000001a";
      c.fillRect(
        rand() * 1536 - 768,
        rand() * 1536 - 768,
        rand() * 6,
        0.4 + rand() * 2,
      );
    }
  });
}
function makeMesh(parent, g, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function flat(parent, radius, mat, y) {
  const o = makeMesh(parent, new T.CircleGeometry(radius, 112), mat, 0, y);
  o.rotation.x = -Math.PI / 2;
  return o;
}
export class SkyWorld {
  constructor(canvas, { reduced = false, onError = () => {} } = {}) {
    this.canvas = canvas;
    this.reduced = reduced;
    this.elapsed = 0;
    this.mission = -1;
    this.mode = "briefing";
    this.turn = 0;
    this.dirty = true;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.09;
    const scene = (this.scene = new T.Scene());
    this.camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 120);
    this.env = reflections();
    scene.environment = this.env;
    scene.environmentIntensity = 1.05;
    this.glow = haloMap();
    // Give the metal a brushed finish in object space, so it stays fixed
    // when the model turns. No texture fetch or per-part UV seams.
    const brushed = (shader) => {
      shader.vertexShader =
        "varying vec3 localPlate;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlocalPlate=position;",
        );
      shader.fragmentShader =
        "varying vec3 localPlate;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
    #include <color_fragment>
    vec3 p=floor(localPlate*vec3(85.,310.,86.));
    float grain=fract(sin(dot(mod(p,128.),vec3(7.81,13.95,31.61)))*4375.2);
    diffuseColor.rgb*=0.88+grain*.17;
   `,
        );
    };
    const sun = (this.sun = new T.DirectionalLight(0xffeacc, 3.2));
    sun.position.set(-6, 9, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -8,
      right: 8,
      top: 7,
      bottom: -7,
      near: 0.5,
      far: 35,
    });
    sun.shadow.normalBias = 0.018;
    sun.shadow.bias = -0.00028;
    this.rim = new T.DirectionalLight(0x70cbff, 4);
    this.rim.position.set(3, 4, -5);
    const fill = new T.DirectionalLight(0xffedd2, 1.35);
    fill.position.set(6, 2, 4);
    scene.add(
      sun,
      this.rim,
      fill,
      new T.HemisphereLight(0xecf5ff, 0x616a8e, 1.65),
    );
    this.mats = {
      paint: new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.39,
        roughness: 0.31,
      }),
      alloy: new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.73,
        roughness: 0.245,
      }),
      light: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
    this.mats.paint.onBeforeCompile = brushed;
    this.mats.alloy.onBeforeCompile = brushed;
    this.deckMaterial = new T.MeshStandardMaterial({
      metalness: 0.32,
      roughness: 0.55,
    });
    this.deck = flat(scene, 8.24, this.deckMaterial, 0);
    this.deck.receiveShadow = true;
    this.ringMaterial = new T.MeshBasicMaterial({ toneMapped: false });
    const plinth = new T.MeshStandardMaterial({
      color: 0x233a51,
      metalness: 0.45,
      roughness: 0.4,
    });
    makeMesh(
      scene,
      new T.CylinderGeometry(8.24, 7.71, 1.6, 96),
      plinth,
      0,
      -0.81,
    );
    for (const y of [-0.035, -0.24])
      makeMesh(
        scene,
        new T.CylinderGeometry(8.26, 8.26, 0.044, 96, 1, true),
        this.ringMaterial,
        0,
        y,
      );
    this.shadows = [0, 1].map(() => {
      const shadow = flat(
        scene,
        1,
        new T.MeshBasicMaterial({
          map: this.glow,
          color: 0x010418,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        }),
        0.024,
      );
      shadow.scale.set(2.32, 1.62, 1);
      return shadow;
    });
    this.pip = buildPip(this.mats);
    scene.add(this.pip);
    this.aura = [cyan, orange].map((tint) => this.sprite(scene, tint, 1.74));
    this.fx = pivot(scene);
    this.makeFX();
    const motes = [];
    for (let i = 0; i < 156; i++)
      motes.push(
        Math.sin(135.17 * i) * 12,
        Math.cos(173.31 * i) * 5 + 3,
        Math.cos(i * 164) * 4,
      );
    this.dust = new T.Points(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(motes, 3),
      ),
      new T.PointsMaterial({
        map: this.glow,
        transparent: true,
        size: 0.112,
        opacity: 0.82,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    scene.add(this.dust);
    this.observer = new ResizeObserver(() => this.resize());
    this.last = performance.now();
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.paused = true;
      onError("3D paused. Your progress is safe.");
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.paused = false;
      this.dirty = true;
      onError("");
    });
  }
  sprite(parent, color, size) {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        color,
        map: this.glow,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    o.scale.setScalar(size);
    parent.add(o);
    return o;
  }
  frameView(el) {
    this.view = el;
    this.observer.disconnect();
    this.observer.observe(this.canvas);
    if (el) this.observer.observe(el);
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h || !this.view) return;
    if (this.width !== w || this.height !== h) {
      this.renderer.setSize(w, h, false);
      this.width = w;
      this.height = h;
    }
    const base = this.canvas.getBoundingClientRect(),
      rect = this.view.getBoundingClientRect();
    const battle = this.mode === "battle";
    const cx = rect.left - base.left + rect.width / 2,
      cy = rect.top - base.top + rect.height / 2 - (battle ? 0 : 18);
    const wide = rect.width / rect.height > 1.84;
    const gap = battle ? (wide ? 3.55 : 2.73) : 0;
    const boss = battle && this.mission % 4 === 3;
    const rise = boss ? 2.86 : 2.53;
    const span = Math.max(
      (battle ? gap * 2 + (boss ? 5.6 : 4.95) : 5.86) / rect.width,
      (boss ? 6.48 : 5.75) / Math.max(160, rect.height - (battle ? 0 : 42)),
    );
    const cam = this.camera;
    Object.assign(cam, {
      left: -cx * span,
      right: (w - cx) * span,
      top: cy * span,
      bottom: (cy - h) * span,
    });
    cam.position.set(0, rise + (battle ? 6.5 : 5.1), 26);
    cam.lookAt(0, rise, 0);
    cam.updateProjectionMatrix();
    this.hero.root.position.x = -gap;
    if (battle) this.enemy.root.position.x = gap;
    this.shadows[0].position.x = -gap;
    this.shadows[1].position.x = gap;
    this.dirty = true;
  }
  rotate(amount) {
    this.turn += amount;
    this.dirty = true;
  }
  sync(state, kit = state.kit) {
    const region = Math.floor(state.mission / 4),
      battle = state.phase === "battle";
    if (state.phase !== this.mode) this.turn = 0;
    this.mode = state.phase;
    this.intent = state.intent;
    this.observer.disconnect();
    this.view = null;
    if (this.mode === "briefing") return;
    if (region !== Math.floor(this.mission / 4)) {
      const p = regions[region];
      this.sun.color.setHex(p.key);
      this.rim.color.setHex(p.rim);
      this.ringMaterial.color.set(p.edge);
      this.dust.material.color.set(p.dust);
      this.deckMaterial.map?.dispose();
      this.deckMaterial.map = deckMap(p);
      this.deckMaterial.map.anisotropy = Math.min(
        4,
        this.renderer.capabilities.getMaxAnisotropy(),
      );
      this.deckMaterial.needsUpdate = true;
    }
    this.mission = state.mission;
    const key = [region, kit.cannon, kit.armour, kit.reactor].join("/");
    if (this.kitKey !== key) {
      if (this.hero) release(this.hero.root);
      this.hero = buildTitan(this.mats, this.mission, kit);
      this.scene.add(this.hero.root);
      this.kitKey = key;
    }
    if (battle && this.enemyMission !== state.mission) {
      if (this.enemy) release(this.enemy.root);
      const index = state.mission % 4;
      this.enemy = buildTitan(
        this.mats,
        this.mission,
        {
          cannon: index === 3 ? 3 : 1 + region,
          armour: [0, 3, 0, 2][index],
          reactor: region,
        },
        true,
      );
      this.scene.add(this.enemy.root);
      this.enemyMission = state.mission;
    }
    if (this.enemy) this.enemy.root.visible = battle;
    this.pip.visible = !battle;
    this.shadows[1].visible = this.aura[1].visible = battle;
    this.frameView(document.querySelector(".battle-view") || this.canvas);
  }
  makeFX() {
    const f = this.fx;
    this.line = [0.041, 0.094, 0.224].map((r, i) =>
      makeMesh(
        f,
        new T.CylinderGeometry(r, r, 1, 14),
        new T.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: [1, 0.67, 0.21][i],
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.flash = this.sprite(f, cyan, 2);
    this.blast = this.sprite(f, cyan, 3);
    this.bubble = makeMesh(
      f,
      new T.SphereGeometry(1.51, 32, 20),
      new T.ShaderMaterial({
        uniforms: { color: { value: new T.Color(cyan) } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader:
          "varying vec3 n; varying float h;void main(){n=normalMatrix*normal;h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec3 n; varying float h;uniform vec3 color;void main(){float a=pow(1.-abs(normalize(n).z),2.);gl_FragColor=vec4(color,.07+.86*a+.085*step(.86,fract(h*4.)));}",
      }),
    );
    this.wave = makeMesh(
      f,
      new T.TorusGeometry(1, 0.027, 8, 48),
      new T.MeshBasicMaterial({
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    this.sparks = new T.InstancedMesh(
      new T.CylinderGeometry(0.024, 0.003, 0.31, 5),
      new T.MeshBasicMaterial({ color: 0xffdc86, toneMapped: false }),
      32,
    );
    this.sparks.frustumCulled = false;
    f.add(this.sparks);
    this.light = new T.PointLight(cyan, 0, 5);
    f.add(this.light);
    f.visible = false;
  }

  async action(event, sound = () => {}) {
    if (
      event?.type !== "combat" ||
      this.paused ||
      !this.enemy ||
      this.mode !== "battle"
    )
      return;
    const duration = this.reduced ? 630 : event.incoming ? 1590 : 960;
    await new Promise((resolve) => {
      const finish = () => {
        if (this.anim?.finish !== finish) return;
        clearTimeout(this.anim.timer);
        this.anim = null;
        this.fx.visible = false;
        this.light.intensity = 0;
        this.dirty = true;
        resolve();
      };
      this.anim = {
        start: performance.now(),
        event,
        sound,
        finish,
        duration,
        timer: setTimeout(finish, duration + 200),
      };
    });
  }
  pose(a, t) {
    const side = a.rival ? -1 : 1;
    const battle = this.mode === "battle";
    a.root.rotation.y = battle ? side * 0.79 : this.turn - 0.39;
    a.head.rotation.y = battle
      ? side * 0.32
      : Math.sin(t * 0.71) * 0.153 + 0.166;
    a.torso.rotation.y = 0.053 * side;
    a.torso.rotation.z = 0;
    a.torso.rotation.x = this.mode === "lost" ? 0.22 : 0;
    a.head.rotation.x = this.mode === "lost" ? 0.39 : Math.sin(t * 1.2) * 0.05;
    a.body.position.y = 2.126 + Math.sin(t * 1.72 + side) * 0.018;
    a.arms.forEach((arm, i) => {
      arm.rotation.z = (i ? 1 : -1) * (0.172 + 0.025 * Math.cos(t * 1.7));
      arm.rotation.x = i === a.gun ? 0.064 : 0.18;
    });
    if (this.mode === "won" || this.mode === "complete") {
      a.arms[0].rotation.z = -2.41 + 0.087 * Math.sin(t * 5);
      a.head.rotation.x = -0.12;
    }
  }
  combat(now) {
    const a = this.anim,
      e = a.event;
    const u = (now - a.start) / a.duration;
    if (u >= 1) {
      a.finish();
      return;
    }
    const at = u * (this.reduced ? 1.58 : e.incoming ? 1.59 : 0.96);
    const reply = at > 0.805 && !!e.incoming,
      src = reply ? this.enemy : this.hero,
      dst = reply ? this.hero : this.enemy;
    const t = reply ? at - 0.805 : at,
      shot = reply || e.damage > 0,
      healing = e.healing > 0;
    const heavy = reply ? e.intent === "charge" : e.move === "breaker";
    const tint = reply ? orange : healing ? 0x43ff96 : cyan;
    const motion = this.reduced ? 0 : 1;
    const key = reply ? "counter" : "sent";
    if (t > 0.13 && !a[key]) {
      a[key] = true;
      a.sound(reply ? "enemy" : !shot ? "shield" : heavy ? "breaker" : "shot");
    }
    const pulse = Math.sin(Math.PI * Math.min(1, t / 0.77));
    src.arms[src.gun].rotation.x -= pulse * 0.28 * motion;
    src.torso.rotation.y += (src.rival ? -1 : 1) * motion * pulse * 0.195;
    const hit = shot && t > 0.33 && t < 0.76;
    const j = Math.max(0, (t - 0.33) / 0.43);
    if (hit)
      dst.torso.rotation.z =
        (reply ? 1 : -1) *
        Math.sin(j * Math.PI) *
        motion *
        (heavy ? 0.26 : 0.16);
    this.fx.visible = true;
    const from = src.muzzle.getWorldPosition(V()),
      to = dst.core.getWorldPosition(V());
    const beam = shot && t > 0.16 && t < 0.5;
    this.flash.position.copy(from);
    this.flash.visible = shot && t < 0.48;
    this.flash.material.color.setHex(tint);
    this.flash.scale.setScalar(
      (heavy ? 3 : 2) * Math.sin(Math.min(1, t / 0.48) * Math.PI),
    );
    const ray = to.clone().sub(from),
      k = Math.min(1, Math.max(0, (t - 0.16) / 0.17));
    for (const [i, o] of this.line.entries()) {
      o.visible = beam;
      if (!beam) continue;
      const w = heavy ? 1.7 : 1;
      o.material.color.setHex(i ? tint : 0xffffff);
      o.scale.set(w, ray.length() * k, w);
      o.position.copy(from).addScaledVector(ray, k / 2);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), ray.clone().normalize());
    }
    this.burstFX(hit, j, to, tint, heavy, motion);
    this.light.position.copy(beam || hit ? to : src.core.getWorldPosition(V()));
    this.light.position.z += 0.67;
    this.light.color.setHex(tint);
    this.light.intensity = (beam ? 12 : 6) * Math.max(0, pulse);
    const guardianGuard = e.move === "brace" || (healing && !reply);
    this.bubble.visible = guardianGuard || (!reply && e.intent === "shield");
    this.bubble.material.uniforms.color.value.setHex(
      guardianGuard ? (healing ? 0x23ff73 : cyan) : orange,
    );
    this.bubble.position.copy(
      (guardianGuard ? this.hero : this.enemy).root.position,
    );
    this.bubble.position.y = 2.52;
    this.bubble.scale.set(1.42, 1.84, 1.42);
  }
  burstFX(hit, j, to, tint, heavy, motion) {
    this.blast.visible = this.wave.visible = hit;
    this.sparks.visible = !!(hit && motion);
    if (!hit) return;
    this.blast.position.copy(to);
    this.blast.material.color.setHex(tint);
    this.blast.scale.setScalar((heavy ? 5 : 3.6) * (1 - j));
    this.wave.position.copy(to);
    this.wave.material.color.setHex(tint);
    this.wave.material.opacity = 1 - j;
    this.wave.scale.setScalar(motion ? j * 1.9 : 1.2);
    if (!motion) return;
    const shard = new T.Object3D();
    for (let i = 0; i < this.sparks.count; i++) {
      const dir = V(
        Math.sin(i * 5.81),
        Math.cos(i * 5.81),
        0.5 * Math.sin(i * 4.67) + 0.55,
      );
      shard.position
        .copy(to)
        .addScaledVector(dir, j * (1.29 + (i % 6) * 0.344));
      shard.position.y -= 1.24 * j * j;
      shard.scale.setScalar(1 - j * 0.95);
      shard.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      shard.updateMatrix();
      this.sparks.setMatrixAt(i, shard.matrix);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
  }
  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    if (
      document.hidden ||
      this.mode === "briefing" ||
      !this.view ||
      this.paused
    )
      return;
    if (
      !this.dirty &&
      !this.anim &&
      (this.reduced || now - this.last < 1000 / 32)
    )
      return;
    this.dirty = false;
    this.elapsed += Math.min((now - this.last) * 0.001, 0.077);
    this.last = now;
    const t = this.reduced ? 0 : this.elapsed;
    this.pose(this.hero, t);
    if (this.enemy?.root.visible) this.pose(this.enemy, t + 2);
    if (this.anim) this.combat(now);
    for (const [i, actor] of [this.hero, this.enemy].entries()) {
      if (!actor?.root.visible) continue;
      const aura = this.aura[i];
      actor.core.getWorldPosition(aura.position);
      aura.material.opacity = 0.71 + 0.13 * Math.sin(t * 2);
      aura.scale.setScalar(
        i && this.intent === "charge" ? 2.85 + 0.42 * Math.sin(t * 6) : 1.57,
      );
    }
    this.pip.position.set(-2.18, 3.23 + 0.16 * Math.sin(2 * t), 0.95);
    this.pip.rotation.y = 0.5 + 0.24 * Math.sin(t * 1.3);
    this.dust.position.set(
      0.53 * Math.sin(0.38 * t),
      0.94 * Math.sin(0.55 * t),
      0,
    );
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.anim?.finish();
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    this.deckMaterial.map?.dispose();
    this.env.dispose();
    this.glow.dispose();
    this.renderer.dispose();
  }
}
