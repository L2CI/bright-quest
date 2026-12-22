// Rigid armour parts are built in the local frame of each joint. Join the
// lacquer, alloy and light surfaces before rendering to keep draw calls low.
import * as T from "../cave-river-quest/vendor/three.module.js";
import { mergeGeometries } from "../sparkbound/assets/mechs/vendor/BufferGeometryUtils.js";

const PI = Math.PI,
  sides = [-1, 1];
const steel = 0x465368,
  carbon = 0x132036,
  black = 0x091422,
  chrome = 0xaab9c9;
const gold = 0xe89c36,
  brass = 0xffd17a,
  white = 0xf9f8ef,
  blue = 0x1351c2,
  navy = 0x132f72;
const light = 0x25edff,
  ice = 0xbfffff,
  ember = 0xff4a0b,
  hot = 0xffdc64;
const emit = new Set([light, ice, ember, hot]);
const metal = new Set([steel, chrome, gold, brass]);
export function pivot(parent, x = 0, y = 0, z = 0, name = "") {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.name = name;
  parent?.add(g);
  return g;
}
export function release(group) {
  group.traverse((o) => o.geometry?.dispose());
  group.removeFromParent();
}
function batch(group, mats) {
  for (const joint of group.children.filter((n) => n.isGroup))
    batch(joint, mats);
  const buckets = new Map();
  for (const part of group.children.slice()) {
    if (!part.isMesh) continue;
    const tint = new T.Color(part.userData.tint);
    const kind = emit.has(part.userData.tint)
      ? "light"
      : metal.has(part.userData.tint)
        ? "alloy"
        : "paint";
    const list = buckets.get(kind) || [];
    const g = part.geometry.index
      ? part.geometry.toNonIndexed()
      : part.geometry;
    part.updateMatrix();
    g.applyMatrix4(part.matrix);
    g.deleteAttribute("uv");
    const rgb = new Float32Array(g.attributes.position.count * 3);
    // Shade the lower edges of each panel before merging into a rigid part.
    const xyz = g.attributes.position;
    g.computeBoundingBox();
    const low = g.boundingBox.min.y,
      height = Math.max(0.001, g.boundingBox.max.y - low);
    for (let i = 0; i < xyz.count; i++) {
      const t = (xyz.getY(i) - low) / height;
      const gain = kind === "light" ? 1 : 0.62 + 0.42 * t;
      tint.toArray(rgb, i * 3);
      for (let j = 0; j < 3; j++) rgb[i * 3 + j] *= gain;
    }
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    list.push(g);
    buckets.set(kind, list);
    part.removeFromParent();
    if (g !== part.geometry) part.geometry.dispose();
  }
  for (const [kind, list] of buckets) {
    const mesh = new T.Mesh(mergeGeometries(list), mats[kind]);
    mesh.castShadow = kind !== "light";
    mesh.receiveShadow = kind !== "light";
    group.add(mesh);
    for (const g of list) g.dispose();
  }
}

function mesh(p, g, c, x, y, z) {
  const m = new T.Mesh(g, null);
  m.userData.tint = c;
  m.position.set(x, y, z);
  p.add(m);
  return m;
}
// Variable-section plating. Each cross-section specifies height, half
// widths, swept depth and lateral rake. Flat facets catch the rim light.
function shell(p, c, x, y, z, rings) {
  const pts = [],
    profile = [
      [-0.57, 1],
      [0.57, 1],
      [1, 0.48],
      [1, -0.55],
      [0.6, -1],
      [-0.6, -1],
      [-1, -0.55],
      [-1, 0.48],
    ];
  const rows = rings.map(([h, w, d, dz = 0, dx = 0]) =>
    profile.map(([a, b]) => [dx + w * a, h, dz + d * b]),
  );
  const tri = (a, b, c) => pts.push(...a, ...b, ...c);
  for (let i = 1; i < rows.length; i++)
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8,
        lo = rows[i - 1],
        hi = rows[i];
      tri(lo[j], lo[k], hi[j]);
      tri(hi[j], lo[k], hi[k]);
    }
  for (let j = 1; j < 7; j++) {
    const cap = rows.at(-1);
    tri(rows[0][0], rows[0][j + 1], rows[0][j]);
    tri(cap[0], cap[j], cap[j + 1]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  return mesh(p, g, c, x, y, z);
}
// Cut a chamfer around custom armour outlines in the XY plane.
function panel(p, c, x, y, z, outline, depth = 0.06, b = 0.015) {
  const s = new T.Shape(outline.map(([a, h]) => new T.Vector2(a, h)));
  const g = new T.ExtrudeGeometry(s, {
    depth,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    steps: 1,
  });
  g.translate(0, 0, -depth / 2);
  return mesh(p, g, c, x, y, z);
}
function slab(p, c, x, y, z, w, h, d, tilt = 0) {
  const a = w / 2,
    b = h / 2,
    e = Math.min(a, b) * 0.33;
  const part = panel(
    p,
    c,
    x,
    y,
    z,
    [
      [-a + e, -b],
      [a - e, -b],
      [a, -b + e],
      [a, b - e],
      [a - e, b],
      [-a + e, b],
      [-a, b - e],
      [-a, -b + e],
    ],
    d,
    Math.min(0.016, e * 0.55),
  );
  part.rotation.z = tilt;
  return part;
}
function drum(p, c, x, y, z, r, length, axis = "z", r2 = r, n = 20) {
  const m = mesh(p, new T.CylinderGeometry(r, r2, length, n), c, x, y, z);
  if (axis === "x") m.rotation.z = -PI / 2;
  if (axis === "z") m.rotation.x = PI / 2;
  return m;
}
function ring(p, c, x, y, z, r, t) {
  return mesh(p, new T.TorusGeometry(r, t, 6, 32), c, x, y, z);
}
function lens(p, c, x, y, z, r, stretch = 1) {
  const m = mesh(p, new T.SphereGeometry(r, 20, 12), c, x, y, z);
  m.scale.z = stretch;
  return m;
}
function hub(p, x, y, z, r, side, tint) {
  drum(p, black, x, y, z, r, r * 0.92, "x");
  drum(p, steel, x + side * r * 0.34, y, z, r * 0.79, r * 0.37, "x");
  drum(
    p,
    tint,
    x + side * r * 0.55,
    y,
    z,
    r * 0.53,
    r * 0.13,
    "x",
    r * 0.46,
    8,
  );
  drum(p, carbon, x + side * r * 0.62, y, z, r * 0.23, 0.02, "x", r * 0.23, 6);
}
function reactor(p, x, y, z, r, rival) {
  const c = rival ? ember : light;
  drum(p, black, x, y, z, r * 1.14, 0.22);
  drum(
    p,
    rival ? steel : gold,
    x,
    y,
    z + 0.105,
    r * 1.04,
    0.08,
    "z",
    r * 1.1,
    12,
  );
  drum(p, navy, x, y, z + 0.155, r * 0.89, 0.06);
  ring(p, c, x, y, z + 0.19, r * 0.74, r * 0.044);
  lens(p, c, x, y, z + 0.19, r * 0.52, 0.36);
  lens(p, rival ? hot : ice, x, y, z + 0.21, r * 0.32, 0.51);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    slab(
      p,
      i % 3 === 0 ? c : chrome,
      x + r * 0.94 * Math.sin(a),
      y + r * 0.94 * Math.cos(a),
      z + 0.155,
      r * 0.14,
      r * 0.09,
      0.018,
      -a,
    );
  }
}
function visor(head, rival, boss) {
  const paint = rival ? 0x8e1827 : white,
    glow = rival ? ember : light;
  shell(head, carbon, 0, 0, 0, [
    [-0.35, 0.15, 0.17, 0.1],
    [-0.16, 0.32, 0.32],
    [0.15, 0.34, 0.3],
    [0.26, 0.24, 0.21],
  ]);
  shell(head, paint, 0, 0, 0, [
    [0.025, 0.355, 0.34, 0.03],
    [0.19, 0.37, 0.33, 0.005],
    [0.335, 0.23, 0.22, -0.025],
    [0.36, 0.14, 0.13, -0.04],
  ]);
  panel(
    head,
    black,
    0,
    0,
    0.328,
    [
      [-0.326, 0.09],
      [0, 0.042],
      [0.326, 0.09],
      [0.265, -0.08],
      [0, -0.196],
      [-0.265, -0.08],
    ],
    0.08,
  );
  for (const s of sides) {
    const cut = (c, z, points, depth = 0.05) =>
      panel(
        head,
        c,
        0,
        0,
        z,
        points.map(([x, y]) => [x * s, y]),
        depth,
        0.009,
      );
    cut(
      glow,
      0.387,
      [
        [0.015, -0.023],
        [0.3, 0.04],
        [0.235, -0.047],
        [0.023, -0.112],
      ],
      0.022,
    );
    cut(rival ? steel : white, 0.337, [
      [0.12, -0.167],
      [0.297, -0.062],
      [0.294, -0.198],
      [0.12, -0.33],
    ]);
    cut(rival ? steel : blue, 0.367, [
      [0, 0.062],
      [0.27, 0.174],
      [0.34, 0.12],
      [0.27, 0.085],
      [0, 0.018],
    ]);
    hub(head, s * 0.344, -0.042, -0.01, 0.163, s, rival ? ember : gold);
    const horn = boss ? 0.59 : rival ? 0.36 : 0.23;
    shell(head, rival ? steel : gold, s * 0.29, 0.012, -0.08, [
      [0, 0.08, 0.13],
      [0.11, 0.073, 0.15, -0.07, 0.075 * s],
      [horn, 0.008, 0.008, -0.38, s * (boss ? 0.31 : 0.17)],
    ]);
  }
  panel(
    head,
    rival ? steel : white,
    0,
    0,
    0.36,
    [
      [-0.113, -0.16],
      [0, -0.11],
      [0.113, -0.16],
      [0.079, -0.32],
      [0, -0.395],
      [-0.079, -0.32],
    ],
    0.095,
    0.012,
  );
  slab(head, carbon, 0, -0.254, 0.421, 0.042, 0.149, 0.03);
  shell(head, rival ? 0x391b30 : blue, 0, 0, 0, [
    [0.116, 0.065, 0.23, 0.17],
    [0.35, 0.084, 0.25, 0.06],
    [0.417, 0.044, 0.14, -0.05],
  ]);
  panel(
    head,
    rival ? hot : brass,
    0,
    0.15,
    0.399,
    [
      [0, -0.13],
      [0.063, 0.035],
      [0, 0.08],
      [-0.063, 0.035],
    ],
    0.04,
    0.006,
  );
}
function legs(root, trim, paint, base, glow, wide) {
  for (const s of sides) {
    const leg = pivot(root, s * 0.58 * wide, 0, s * 0.12, "Planted leg");
    leg.rotation.y = s * 0.18;
    slab(leg, black, 0, 0.102, 0.09, 0.686, 0.18, 1.14);
    shell(leg, base, 0, 0, 0, [
      [0.18, 0.366, 0.617, 0.105],
      [0.268, 0.38, 0.61, 0.11],
      [0.44, 0.33, 0.396],
      [0.52, 0.25, 0.3],
    ]);
    panel(
      leg,
      trim,
      0,
      0.3,
      0.714,
      [
        [-0.29, -0.102],
        [0.29, -0.102],
        [0.226, 0.036],
        [0, 0.077],
        [-0.226, 0.036],
      ],
      0.072,
    );
    for (let j = 0; j < 3; j++)
      slab(leg, steel, 0, 0.18 + j * 0.063, -0.46, 0.471, 0.029, 0.045);
    drum(leg, steel, 0, 0.605, 0, 0.244, 0.53, "y");
    shell(leg, paint, 0, 0, 0, [
      [0.44, 0.31, 0.33],
      [0.59, 0.35, 0.35],
      [0.99, 0.292, 0.32, 0.06],
      [1.25, 0.33, 0.305, 0.103],
      [1.32, 0.24, 0.216, 0.136],
    ]);
    shell(leg, base, s * 0.068, 0, 0.118, [
      [0.48, 0.27, 0.196, 0.071],
      [0.67, 0.29, 0.216, 0.06],
      [1.13, 0.18, 0.165, 0.073],
    ]);
    panel(
      leg,
      trim,
      0,
      0.8,
      0.425,
      [
        [-0.085, -0.22],
        [0.085, -0.22],
        [0.146, 0.18],
        [0, 0.31],
        [-0.146, 0.18],
      ],
      0.056,
    );
    for (let j = 0; j < 3; j++)
      slab(
        leg,
        black,
        -s * 0.185,
        0.64 + j * 0.076,
        0.382,
        0.111,
        0.038,
        0.067,
        s * 0.21,
      );
    hub(leg, s * 0.253, 1.292, 0.11, 0.238, s, trim);
    drum(leg, carbon, 0, 1.326, 0.128, 0.225, 0.575, "x");
    panel(
      leg,
      paint,
      0,
      1.29,
      0.405,
      [
        [-0.22, 0.113],
        [-0.16, 0.217],
        [0.16, 0.217],
        [0.22, 0.113],
        [0, -0.19],
      ],
      0.168,
    );
    slab(leg, glow, 0, 1.387, 0.503, 0.213, 0.032, 0.02);
    const thigh = pivot(leg, 0, 1.37, 0.1);
    thigh.rotation.z = s * 0.239;
    thigh.rotation.x = -0.185;
    drum(thigh, black, 0, 0.5, 0, 0.234, 1.1, "y");
    shell(thigh, base, 0, 0, 0, [
      [0.1, 0.237, 0.24],
      [0.225, 0.308, 0.302],
      [0.746, 0.35, 0.315],
      [0.856, 0.307, 0.277],
    ]);
    shell(thigh, paint, 0, 0.172, 0.208, [
      [0, 0.125, 0.08],
      [0.136, 0.213, 0.128],
      [0.49, 0.249, 0.125],
      [0.516, 0.171, 0.08],
    ]);
    slab(thigh, trim, 0, 0.662, 0.348, 0.322, 0.037, 0.04);
    for (let i = 0; i < 2; i++)
      drum(thigh, steel, s * 0.242, 0.43, -0.17 + i * 0.16, 0.046, 0.69, "y");
  }
}
function wings(back, s, n, trim, paint, glow, style) {
  const length = style === 2 ? 1.53 : style === 3 ? 1.26 : 0.99;
  for (let i = 0; i < n; i++) {
    const p = pivot(
      back,
      s * (0.61 + i * 0.193),
      0.07 - i * 0.25,
      -0.43 - i * 0.075,
      "Swept fin",
    );
    p.rotation.y = -s * 0.48;
    p.rotation.x = -0.35;
    const end = length * (1 - i * 0.11);
    const blade = (c, dx, dz, points) =>
      panel(
        p,
        c,
        s * dx,
        0,
        dz,
        points.map(([x, y]) => [x * s, y * end]),
        0.115,
      );
    blade(trim, 0, 0, [
      [-0.18, -0.4],
      [0.174, -0.27],
      [0.94, 1.19],
      [0.415, 1.03],
      [-0.104, 0.382],
    ]);
    blade(paint, 0, 0.093, [
      [-0.148, -0.27],
      [0.139, -0.19],
      [0.825, 1.092],
      [0.46, 0.96],
      [-0.062, 0.351],
    ]);
    blade(glow, 0, 0.169, [
      [0.155, 0.28],
      [0.233, 0.3],
      [0.639, 0.935],
      [0.49, 0.819],
    ]);
    slab(p, steel, 0.006 * s, 0.11, 0.11, 0.28, 0.101, 0.125, -s * 0.42);
    drum(p, black, 0, -0.3, 0, 0.17, 0.45, "y", 0.21);
    drum(p, glow, 0, -0.55, 0, 0.142, 0.086, "y");
  }
}
function gauntlet(arm, s, base, paint, trim, glow) {
  hub(arm, 0.11 * s, -0.71, 0, 0.218, s, trim);
  drum(arm, steel, 0, -0.916, 0, 0.195, 0.56, "y");
  shell(arm, base, 0, 0, 0, [
    [-1.483, 0.207, 0.228, 0.06],
    [-1.285, 0.315, 0.312, 0.064],
    [-0.871, 0.347, 0.34, 0.054],
    [-0.761, 0.248, 0.25],
  ]);
  shell(arm, paint, s * 0.107, 0, 0.057, [
    [-1.422, 0.174, 0.221, 0.054],
    [-1.18, 0.285, 0.326, 0.035],
    [-0.848, 0.316, 0.318],
    [-0.768, 0.276, 0.2],
  ]);
  slab(arm, trim, 0.096 * s, -0.954, 0.417, 0.356, 0.061, 0.07, s * 0.26);
  slab(arm, glow, 0.088 * s, -1.05, 0.415, 0.214, 0.035, 0.037, s * 0.26);
  drum(arm, trim, 0, -1.456, 0.064, 0.25, 0.086, "y", 0.23, 10);
  slab(arm, black, 0, -1.649, 0.118, 0.373, 0.318, 0.356, s * 0.068);
  for (let j = 0; j < 3; j++) {
    slab(arm, steel, (j - 1) * 0.131, -1.64, 0.312, 0.103, 0.174, 0.127);
    slab(arm, carbon, (j - 1) * 0.131, -1.773, 0.303, 0.113, 0.101, 0.095);
  }
  slab(arm, steel, -s * 0.191, -1.586, 0.24, 0.127, 0.223, 0.166, s * 0.44);
}
function cannon(arm, s, n, trim, paint, glow) {
  const p = pivot(arm, s * 0.342, -1.077, 0.172, "Pulse array");
  slab(p, carbon, 0, 0, 0, 0.362, 0.456, 0.806);
  slab(p, paint, 0.083 * s, 0, -0.069, 0.34, 0.51, 0.42);
  for (let j = 0; j < n; j++) {
    const y = (j - (n - 1) / 2) * 0.316;
    drum(p, steel, 0, y, 0.384, 0.153, 0.904, "z", 0.183, 12);
    for (let i = 0; i < 3; i++)
      drum(p, i === 1 ? glow : trim, 0, y, 0.424 + 0.099 * i, 0.166, 0.052);
    drum(p, black, 0, y, 0.798, 0.153, 0.178, "z", 0.179, 10);
    ring(p, trim, 0, y, 0.894, 0.132, 0.021);
    drum(p, glow, 0, y, 0.896, 0.081, 0.03);
  }
  return pivot(p, 0, 0, 0.96, "Muzzle");
}
function shield(arm, s, n, trim, paint, glow) {
  const p = pivot(arm, s * 0.178, -0.98, 0.54, "Aegis shield");
  p.rotation.y = s * 0.32;
  p.scale.setScalar(0.68 + n * 0.185);
  const face = (c, scale, z) =>
    panel(
      p,
      c,
      0,
      0,
      z,
      [
        [-0.48, 0.36],
        [0, 0.639],
        [0.48, 0.36],
        [0.416, -0.196],
        [0, -0.783],
        [-0.416, -0.196],
      ].map(([x, y]) => [x * scale, y * scale]),
      0.093,
    );
  face(carbon, 1, 0);
  face(trim, 0.944, 0.071);
  face(paint, 0.822, 0.15);
  for (let i = 0; i < n; i++)
    panel(
      p,
      glow,
      0,
      0.192 - i * 0.146,
      0.229,
      [
        [-0.24, 0.09],
        [0, 0],
        [0.24, 0.09],
        [0, -0.084],
      ],
      0.025,
      0.007,
    );
}

export function buildTitan(mats, mission, k, rival = false) {
  const region = Math.floor(mission / 4),
    style = rival ? mission % 4 : -1,
    boss = style === 3;
  const bulky = style === 1 || boss;
  const trim = rival ? (boss ? 0xeb7334 : 0x9f8993) : gold;
  const paint = rival ? [0x9b2832, 0x87253f, 0x673cb2, 0xb61f28][style] : blue;
  const base = rival ? 0x352b43 : white,
    glow = rival ? ember : light;
  const root = pivot(
    null,
    0,
    0,
    0,
    rival ? ["Scout", "Warden", "Sentinel", "Colossus"][style] : "Aegis",
  );
  const body = pivot(root, 0, 2.126, 0, "Hip"),
    torso = pivot(body, 0, 1.212, 0, "Torso");
  const head = pivot(torso, 0, 0.893, 0.096, "Helmet");
  const arms = [];
  legs(root, trim, paint, base, glow, bulky ? 1.21 : 1);
  shell(body, carbon, 0, 0, 0, [
    [-0.324, 0.31, 0.216],
    [-0.121, 0.728, 0.391],
    [0.225, 0.681, 0.328],
    [0.561, 0.408, 0.34],
  ]);
  for (let i = 0; i < 4; i++)
    drum(
      body,
      i === 1 ? trim : steel,
      0,
      0.23 + i * 0.118,
      0,
      0.46,
      0.104,
      "y",
      0.395,
      10,
    );
  panel(
    body,
    paint,
    0,
    -0.03,
    0.39,
    [
      [-0.282, 0.196],
      [0.282, 0.196],
      [0.157, -0.215],
      [0, -0.31],
      [-0.157, -0.215],
    ],
    0.173,
  );
  slab(body, trim, 0, 0.067, 0.491, 0.341, 0.109, 0.11);
  for (const s of sides) {
    shell(body, base, s * 0.515, 0, 0, [
      [-0.26, 0.21, 0.323, 0.032, s * 0.096],
      [-0.053, 0.258, 0.43],
      [0.183, 0.204, 0.375],
    ]);
    slab(body, paint, s * 0.56, -0.059, 0.41, 0.267, 0.235, 0.094, -s * 0.171);
    for (let j = 0; j < 3; j++)
      slab(
        body,
        steel,
        s * 0.536,
        0.057 * j - 0.135,
        0.474,
        0.19,
        0.016,
        0.015,
        -s * 0.171,
      );
  }
  shell(torso, carbon, 0, 0, 0, [
    [-0.73, 0.405, 0.28],
    [-0.565, 0.632, 0.435],
    [0.052, 0.978, 0.522],
    [0.371, 0.916, 0.403],
    [0.432, 0.646, 0.323],
  ]);
  shell(torso, paint, 0, 0, 0.036, [
    [-0.647, 0.33, 0.317],
    [-0.249, 0.775, 0.543],
    [0.181, 0.978, 0.542],
    [0.41, 0.795, 0.425],
  ]);
  drum(torso, steel, 0, 0.516, 0, 0.275, 0.371, "y");
  drum(torso, trim, 0, 0.58, 0, 0.327, 0.046, "y");
  for (const s of sides) {
    const cut = (c, z, points, depth) =>
      panel(
        torso,
        c,
        0,
        0,
        z,
        points.map(([x, y]) => [s * x, y]),
        depth,
      );
    cut(
      trim,
      0.519,
      [
        [0.081, 0.272],
        [0.687, 0.47],
        [1.033, 0.261],
        [0.665, 0.032],
        [0.321, -0.056],
      ],
      0.105,
    );
    cut(
      base,
      0.582,
      [
        [0.139, 0.297],
        [0.68, 0.514],
        [1.006, 0.358],
        [0.659, 0.135],
        [0.31, 0.032],
      ],
      0.127,
    );
    cut(
      trim,
      0.44,
      [
        [0.283, -0.51],
        [0.766, -0.103],
        [0.784, -0.254],
        [0.326, -0.622],
      ],
      0.082,
    );
    for (let j = 0; j < 3; j++)
      slab(
        torso,
        steel,
        s * (0.497 + 0.087 * j),
        -0.161 + 0.064 * j,
        0.534,
        0.042,
        0.151,
        0.089,
        s * 0.45,
      );
    const n = style === 1 ? 0 : style === 0 ? 1 : style === 2 ? 3 : 2 + region;
    wings(torso, s, n, trim, paint, glow, style);
    for (let i = 0; i < 3; i++) {
      drum(
        torso,
        steel,
        s * (0.407 + 0.098 * i),
        0.231 + 0.039 * i,
        0.658,
        0.022,
        0.025,
        "z",
        0.022,
        6,
      );
    }
    const arm = pivot(torso, s * 1.148, 0.036, 0, "Shoulder");
    const pauldron = pivot(arm, s * 0.12, 0, 0, "Mantle");
    if (bulky) pauldron.scale.set(1.34, 1.4, 1.21);
    hub(arm, 0, 0, 0, 0.345, s, trim);
    drum(arm, steel, 0, -0.488, 0, 0.208, 0.606, "y");
    drum(arm, trim, 0, -0.46, 0, 0.22, 0.086, "y");
    for (let j = 0; j < 2; j++)
      drum(
        arm,
        carbon,
        s * 0.092,
        -0.503,
        j * 0.348 - 0.166,
        0.073,
        0.431,
        "y",
      );
    shell(pauldron, paint, 0, 0, 0, [
      [-0.253, 0.439, 0.4, 0, s * 0.079],
      [0.068, 0.505, 0.472],
      [0.341, 0.414, 0.415],
      [0.456, 0.257, 0.294],
    ]);
    shell(pauldron, base, 0, 0, 0, [
      [0.065, 0.567, 0.496, 0.004, s * 0.052],
      [0.188, 0.582, 0.532, 0.004, s * 0.042],
      [0.495, 0.33, 0.359, 0, -s * 0.093],
      [0.554, 0.179, 0.293, 0, -s * 0.118],
    ]);
    shell(pauldron, trim, 0, 0, 0, [
      [-0.025, 0.563, 0.479, 0, s * 0.047],
      [0.086, 0.582, 0.519, 0, s * 0.047],
    ]);
    const vent = pivot(pauldron, 0, 0.281, 0.467);
    vent.rotation.z = -s * 0.154;
    vent.rotation.x = -0.34;
    slab(vent, carbon, 0, 0, 0, 0.427, 0.101, 0.07);
    for (const side of sides)
      drum(vent, steel, side * 0.187, 0, 0.043, 0.032, 0.02, "z", 0.032, 6);
    for (let j = 0; j < 3; j++) {
      const strip = slab(
        pauldron,
        trim,
        s * (0.254 + 0.064 * j),
        0.332 - 0.044 * j,
        0.438,
        0.026,
        0.125,
        0.025,
        -s * 0.31,
      );
      strip.rotation.y = s * 0.59;
    }
    slab(vent, glow, 0, 0, 0.042, 0.214, 0.031, 0.023);
    hub(pauldron, s * 0.461, 0.032, 0.023, 0.229, s, trim);
    if (style === 1 || boss || region === 2) {
      const pod = pivot(pauldron, 0, 0.508, -0.173, "Salvo launcher");
      slab(pod, base, 0, 0, 0, 0.693, boss ? 0.542 : 0.343, 0.689);
      for (let j = 0; j < (boss ? 6 : 3); j++) {
        const x = ((j % 3) - 1) * 0.189,
          y = boss ? (j > 2 ? 0.103 : -0.103) : 0;
        drum(pod, carbon, x, y, 0.359, 0.091, 0.074);
        drum(pod, glow, x, y, 0.398, 0.055, 0.016);
      }
    }
    gauntlet(arm, s, base, paint, trim, glow);
    arms.push(arm);
  }
  visor(head, rival, boss);
  reactor(torso, 0, -0.065, 0.575, boss ? 0.522 : 0.38, rival);
  const core = pivot(torso, 0, -0.065, 0.92, "Core");
  const gunSide = rival ? -1 : 1,
    gun = rival ? 0 : 1;
  const muzzle = cannon(
    arms[gun],
    gunSide,
    Math.max(1, k.cannon),
    trim,
    paint,
    glow,
  );
  if (!k.cannon) muzzle.parent.scale.setScalar(0.68);
  if (k.armour) shield(arms[1 - gun], -gunSide, k.armour, trim, paint, glow);
  if (style === 0) {
    // Twin turbine backpack on the scout.
    for (const s of sides) {
      const rotor = pivot(torso, s * 1.38, 0.754, -0.631);
      drum(rotor, carbon, 0, 0, 0, 0.496, 0.359);
      ring(rotor, trim, 0, 0, 0.179, 0.459, 0.064);
      reactor(rotor, 0, 0, 0.142, 0.303, true);
    }
  }
  for (let j = 0; j < k.reactor; j++) {
    const x = (j - (k.reactor - 1) * 0.5) * 0.453;
    drum(torso, carbon, x, 0.033, -0.67, 0.231, 1.49, "y");
    drum(torso, glow, x, 0.497, -0.67, 0.248, 0.337, "y");
    for (let i = 0; i < 4; i++)
      drum(torso, trim, x, 0.286 + i * 0.15, -0.67, 0.257, 0.041, "y");
    const cellX = (j - (k.reactor - 1) * 0.5) * 0.174;
    slab(torso, carbon, cellX, -0.563, 0.482, 0.145, 0.193, 0.153);
    slab(torso, glow, cellX, -0.557, 0.57, 0.074, 0.125, 0.03);
    slab(torso, trim, cellX, -0.652, 0.536, 0.119, 0.026, 0.057);
  }
  if (bulky) torso.scale.x = 1.14;
  if (style === 0) torso.scale.x = 0.88;
  batch(root, mats);
  root.scale.setScalar(rival ? [0.88, 1.015, 1.02, 1.165][style] : 1);
  return { root, body, head, torso, arms, core, muzzle, gun, rival };
}
export function buildPip(mats) {
  const pip = pivot(null, 0, 0, 0, "Pip");
  lens(pip, white, 0, 0, 0, 0.285);
  drum(pip, blue, 0, 0, 0, 0.307, 0.214, "z");
  ring(pip, gold, 0, 0, 0.132, 0.273, 0.047);
  reactor(pip, 0, 0, 0.167, 0.161, false);
  for (const s of sides) {
    hub(pip, s * 0.268, 0, 0, 0.132, s, gold);
    slab(pip, blue, s * 0.383, 0.143, 0, 0.086, 0.331, 0.158, -s * 0.54);
    slab(pip, brass, s * 0.474, 0.282, 0, 0.088, 0.061, 0.154, -s * 0.54);
  }
  batch(pip, mats);
  return pip;
}
