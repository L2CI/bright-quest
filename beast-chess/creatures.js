// Original hand-shaped miniature creatures. One unit is a board square.
// Each joint is batched once per species/side, then cloned for the army.
import * as T from "../cave-river-quest/vendor/three.module.js";
import { mergeGeometries } from "../cave-river-quest/vendor/examples/jsm/utils/BufferGeometryUtils.js";

const clay = new T.MeshPhongMaterial({
  vertexColors: true,
  shininess: 27,
  specular: 0x333332,
  side: T.DoubleSide,
});
const proto = new Map(),
  V = T.Vector3,
  pi = Math.PI;
const milk = "#fff4d5",
  ink = "#241726",
  gold = "#ffc54d",
  spark = "#fff9be",
  nose = "#351d24",
  pink = "#ee8b7c";
function joint(parent, name, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.name = name;
  g.userData.parts = [];
  parent?.add(g);
  return g;
}
function part(g, c, geo, x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0) {
  geo.rotateX(ax);
  geo.rotateY(ay);
  geo.rotateZ(az);
  geo.translate(x, y, z);
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute("uv");
  const points = geo.attributes.position,
    colors = [],
    base = new T.Color(c);
  let min = Infinity,
    max = -Infinity;
  for (let i = 0; i < points.count; i++) {
    min = Math.min(min, points.getY(i));
    max = Math.max(max, points.getY(i));
  }
  for (let i = 0; i < points.count; i++) {
    let v = (points.getY(i) - min) / (max - min || 1),
      s = 0.58 + 0.47 * v;
    colors.push(base.r * s, base.g * s, base.b * (0.7 + 0.34 * v));
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.userData.parts.push(geo);
}
function ball(g, c, x, y, z, w, h, d, ax = 0, ay = 0, az = 0) {
  let n = w + h + d > 0.38 ? 20 : 12;
  part(
    g,
    c,
    new T.SphereGeometry(1, n, n * 0.67).scale(w, h, d),
    x,
    y,
    z,
    ax,
    ay,
    az,
  );
}
function ring(g, c, y, r, thickness, x = 0, z = 0) {
  part(g, c, new T.TorusGeometry(r, thickness, 7, 40), x, y, z, pi / 2);
}
function disk(g, c, y, top, btm, h, x = 0, z = 0) {
  part(g, c, new T.CylinderGeometry(top, btm, h, 40), x, y, z);
}
// Tapered sweeps for soft anatomical contours, curved horns and tapered markings.
function sweep(g, c, profile, aspect = 1, sides = 10) {
  const path = new T.CatmullRomCurve3(
    profile.map((v) => new V(...v.slice(0, 3))),
  );
  const segments = profile.length * 3,
    frames = path.computeFrenetFrames(segments, false);
  const pos = [],
    ix = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      p = path.getPointAt(t),
      k = t * (profile.length - 1),
      j = Math.min(Math.floor(k), profile.length - 2);
    const r = Math.max(
      0.0004,
      T.MathUtils.lerp(profile[j][3], profile[j + 1][3], k - j),
    );
    for (let a = 0; a < sides; a++) {
      const phi = (a * pi * 2) / sides;
      const point = p
        .clone()
        .addScaledVector(frames.normals[i], Math.cos(phi) * r)
        .addScaledVector(frames.binormals[i], Math.sin(phi) * r * aspect);
      pos.push(point.x, point.y, point.z);
      if (i < segments) {
        const f = i * sides + a,
          h = i * sides + ((a + 1) % sides);
        ix.push(f, h, f + sides, h, h + sides, f + sides);
      }
    }
  }
  for (let a = 1; a < sides - 1; a++) {
    let e = segments * sides;
    ix.push(0, a + 1, a, e, e + a, e + a + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  part(g, c, geo);
}
function batch(group) {
  const kids = [...group.children];
  for (const k of kids) batch(k);
  const parts = group.userData.parts;
  delete group.userData.parts;
  if (parts.length) group.add(new T.Mesh(mergeGeometries(parts), clay));
}
function eyes(g, x, y, z, size, side = 0) {
  for (const d of [-1, 1]) {
    const pos = (dx, dy, dz, w, h, b, c) =>
      ball(
        g,
        c,
        d * (x + dx * size),
        y + dy * size,
        z + dz * size,
        w * size,
        h * size,
        b * size,
        0,
        d * side,
      );
    pos(0, 0, 0, 1.19, 1.32, 0.68, ink);
    pos(0.02, -0.05, 0.13, 1.1, 1.17, 0.66, "#fff8e0");
    pos(-0.03, 0.02, 0.4, 0.91, 1.06, 0.62, "#502533");
    pos(-0.08, 0.1, 0.6, 0.76, 0.86, 0.56, "#101327");
    pos(-0.28, 0.5, 1.08, 0.29, 0.3, 0.15, "#ffffff");
    pos(0.3, -0.3, 1.06, 0.13, 0.13, 0.11, spark);
  }
}
function crown(g, y, r, h, gem, queen) {
  const n = queen ? 7 : 5;
  disk(g, "#c77418", y + 0.017, r * 1.03, r * 0.94, 0.065);
  ring(g, gold, y, r, 0.018);
  for (let i = 0; i < n; i++) {
    const a = (i * pi * 2) / n,
      x = Math.sin(a),
      z = Math.cos(a),
      len = h * (i === 0 ? 1.16 : 1);
    sweep(
      g,
      gold,
      [
        [x * r * 0.79, y, z * r * 0.79, r * 0.48],
        [x * r * 0.91, y + len * 0.45, z * r * 0.91, r * 0.33],
        [x * r * 1.14, y + len, z * r * 1.14, 0.009],
      ],
      1,
      8,
    );
    ball(g, spark, x * r * 1.14, y + len, z * r * 1.14, 0.023, 0.023, 0.023);
  }
  part(
    g,
    gem,
    new T.OctahedronGeometry(0.054).scale(0.8, 1.28, 0.54),
    0,
    y + 0.062,
    r + 0.024,
  );
}
function build(type, side) {
  const white = side === "w",
    trim = white ? "#f3ab30" : "#b69cff",
    gem = white ? "#00ccba" : "#ff5474",
    enamel = white ? "#fff3d4" : "#202342",
    band = white ? "#ffefba" : "#68609e";
  const skin = {
    p: white ? "#91ca52" : "#5371b6",
    n: white ? "#18bba7" : "#a767e6",
    r: white ? "#6ad2e7" : "#518bb7",
    b: white ? "#273957" : "#25203e",
    k: white ? "#c07646" : "#77526b",
    q: white ? "#ff9f35" : "#ded5f5",
  }[type];
  const deep = {
    p: white ? "#38783c" : "#344375",
    n: white ? "#097282" : "#50297d",
    r: white ? "#22788e" : "#264b80",
    b: ink,
    k: white ? "#763826" : "#442c4a",
    q: "#432435",
  }[type];
  const pawn = type === "p",
    r = pawn ? 0.315 : 0.398;
  const root = joint(null, "creature"),
    base = joint(root, "base");
  disk(base, "#402829", 0.034, r, r - 0.023, 0.054);
  disk(base, trim, 0.062, r + 0.005, r, 0.03);
  disk(base, enamel, 0.103, r - 0.025, r + 0.005, 0.065);
  disk(base, enamel, 0.134, r - 0.045, r - 0.025, 0.026);
  ring(base, band, 0.138, r - 0.036, 0.016);
  ring(base, trim, 0.15, r - 0.09, 0.011);
  // Creature faces the child at a three-quarter angle. Distinct silhouette per role.
  const pose = joint(root, "pose", 0, 0.156, 0),
    body = joint(pose, "body");
  const turn = { p: 0.7, k: 0.06, q: 0.2, r: 0.83, b: 0.26, n: 0.62 }[type];
  pose.rotation.y = turn * (white ? 1 : -1);
  pose.rotation.x = -0.28;
  const f = pawn ? 0.79 : type === "k" ? 0.96 : type === "b" ? 0.91 : 0.9;
  pose.scale.setScalar(f);
  function foot(s, x, z, y, w, tint = skin) {
    const leg = joint(pose, "foot" + s, x, y, z);
    ball(leg, tint, 0, -y * 0.39, 0, w * 0.86, y * 0.64, w * 0.86);
    ball(leg, tint, 0, -y + 0.071, 0.028, w, 0.079, w * 1.16);
    for (let a = -1; a <= 1; a++)
      ball(
        leg,
        milk,
        a * w * 0.5,
        -y + 0.057,
        0.034 + w * (1 - 0.11 * Math.abs(a)),
        w * 0.235,
        0.031,
        0.037,
      );
    return leg;
  }
  const sides = [-1, 1];
  if (type === "p" || type === "n") {
    const dragon = type === "n";
    ball(body, skin, 0, 0.304, 0, 0.199, 0.245, 0.221, -0.25);
    ball(body, "#ffe6a1", 0, 0.298, 0.101, 0.151, 0.196, 0.135, -0.24);
    sweep(body, skin, [
      [0, 0.25, -0.095, 0.151],
      [0, 0.22, -0.26, 0.118],
      [0.015, 0.23, -0.42, 0.061],
      [0.065, 0.32, -0.53, 0.009],
    ]);
    for (const s of sides) {
      const leg = foot(s, 0.152 * s, 0, 0.248, 0.122);
      ball(leg, skin, 0.014 * s, 0, -0.02, 0.12, 0.156, 0.134);
      const arm = joint(body, "arm" + s, 0.16 * s, 0.37, 0.085);
      sweep(arm, skin, [
        [0, 0, 0, 0.055],
        [0.05 * s, -0.05, 0.065, 0.045],
        [0.05 * s, -0.076, 0.16, 0.033],
      ]);
      ball(arm, skin, 0.05 * s, -0.08, 0.16, 0.057, 0.047, 0.055);
      for (let i = 0; i < 2; i++)
        ball(
          arm,
          milk,
          (0.032 + 0.038 * i) * s,
          -0.085,
          0.197,
          0.015,
          0.02,
          0.035,
        );
    }
    const head = joint(body, "head", 0, 0.555, 0.126);
    ball(head, skin, 0, 0, 0, 0.269, 0.247, 0.259);
    ball(head, "#ffdea1", 0, -0.081, 0.183, 0.217, 0.138, 0.21);
    ball(head, nose, 0, -0.039, 0.211, 0.231, 0.1, 0.217);
    ball(head, skin, 0, 0.013, 0.204, 0.24, 0.135, 0.232);
    for (const s of sides) {
      ball(head, deep, 0.112 * s, 0.079, 0.4, 0.026, 0.02, 0.015, 0.23);
      ball(head, skin, 0.164 * s, 0.112, 0.155, 0.113, 0.126, 0.115);
      for (let i = 0; i < 3; i++)
        sweep(head, milk, [
          [s * (0.208 - i * 0.047), -0.024, 0.279 + 0.05 * i, 0.032],
          [s * (0.2 - i * 0.047), -0.095 + 0.009 * i, 0.302 + 0.052 * i, 0.002],
        ]);
      sweep(head, deep, [
        [s * 0.097, 0.204, 0.19, 0.005],
        [s * 0.17, 0.225, 0.17, 0.026],
        [s * 0.24, 0.188, 0.115, 0.009],
      ]);
      if (dragon) {
        sweep(head, gold, [
          [s * 0.164, 0.153, -0.008, 0.083],
          [s * 0.235, 0.252, -0.07, 0.057],
          [s * 0.252, 0.34, -0.17, 0.004],
        ]);
        sweep(head, deep, [
          [s * 0.199, 0.05, -0.04, 0.087],
          [s * 0.334, 0.12, -0.106, 0.05],
          [s * 0.404, 0.19, -0.18, 0.001],
        ]);
        const wing = joint(body, "wing" + s, s * 0.13, 0.396, -0.126);
        const ribs = [
          [0, 0, 0],
          [0.2, 0.27, -0.1],
          [0.415, 0.35, -0.15],
          [0.366, 0.12, -0.18],
          [0.42, 0.049, -0.19],
          [0.29, 0.02, -0.19],
          [0.28, -0.075, -0.19],
          [0.16, -0.068, -0.15],
          [0.08, -0.144, -0.114],
        ];
        const geo = new T.BufferGeometry(),
          verts = [];
        for (let i = 1; i < ribs.length - 1; i++)
          for (const v of [ribs[0], ribs[i], ribs[i + 1]])
            verts.push(s * v[0], v[1], v[2]);
        geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
        geo.computeVertexNormals();
        part(wing, white ? "#ef822f" : "#df477d", geo);
        for (let i of [2, 4, 6, 8])
          sweep(wing, deep, [
            [0, 0, 0, 0.03],
            [0.196 * s, 0.248 - i * 0.023, -0.105, 0.025],
            [ribs[i][0] * s, ...ribs[i].slice(1), 0.006],
          ]);
      }
    }
    eyes(head, 0.174, 0.113, 0.233, 0.072, 0.38);
    for (let i = 0; i < 4; i++)
      sweep(head, dragon ? gold : deep, [
        [0, 0.205 - i * 0.031, 0.005 - i * 0.074, 0.056],
        [0, 0.296 - i * 0.04, -0.058 - i * 0.082, 0.002],
      ]);
    for (let i = 0; i < 3; i++)
      ball(
        head,
        white ? "#dafa90" : "#a5bcff",
        0.254,
        0.04 - i * 0.037,
        0.04 - i * 0.024,
        0.015,
        0.018,
        0.022,
      );
  }
  if (type === "k" || type === "q") {
    const king = type === "k";
    ball(body, skin, 0, 0.325, -0.071, 0.28, 0.291, 0.295);
    for (let s of sides) {
      foot(s, s * 0.167, 0.117, 0.32, 0.126);
      foot(s * 2, s * 0.168, -0.196, 0.3, 0.118);
      if (!king) {
        sweep(body, skin, [
          [s * 0.16, 0.21, -0.2, 0.061],
          [s * 0.356, 0.28, -0.178, 0.049],
          [s * 0.4, 0.48, -0.178, 0.05],
          [s * 0.357, 0.553, -0.172, 0.039],
        ]);
        for (let i = 0; i < 3; i++)
          ball(
            body,
            deep,
            s * (0.397 - i * 0.011),
            0.38 + i * 0.073,
            -0.178,
            0.054,
            0.023,
            0.054,
          );
      }
    }
    const head = joint(body, "head", 0, 0.542, 0.103);
    ball(head, skin, 0, 0.004, 0, 0.328, 0.297, 0.283);
    if (king) {
      for (const s of sides) {
        ball(
          head,
          deep,
          s * 0.295,
          0.021,
          -0.047,
          0.182,
          0.237,
          0.094,
          0,
          s * 0.3,
          -s * 0.35,
        );
        ball(
          head,
          "#ce806b",
          s * 0.309,
          0.033,
          -0.022,
          0.125,
          0.164,
          0.096,
          0,
          s * 0.3,
          -s * 0.35,
        );
        for (let i = 0; i < 4; i++)
          sweep(head, skin, [
            [s * (0.225 + 0.036 * i), 0.098 - i * 0.03, 0.054, 0.084],
            [s * (0.338 + 0.032 * i), -0.04 - i * 0.04, 0.09, 0.051],
            [s * (0.286 + 0.029 * i), -0.23 - i * 0.024, 0.075, 0.001],
          ]);
        sweep(head, milk, [
          [s * 0.123, -0.127, 0.136, 0.07],
          [s * 0.181, -0.2, 0.304, 0.064],
          [s * 0.311, -0.165, 0.375, 0.04],
          [s * 0.36, -0.039, 0.389, 0.001],
        ]);
        for (let i = 0; i < 3; i++)
          sweep(head, i === 1 ? skin : deep, [
            [0.065 * i * s, 0.248, -0.012, 0.094],
            [s * (0.043 + i * 0.067), 0.215, 0.178, 0.078],
            [s * (0.019 + i * 0.088), 0.097 + 0.022 * i, 0.252, 0.004],
          ]);
        sweep(head, deep, [
          [s * 0.07, 0.127, 0.226, 0.017],
          [s * 0.151, 0.153, 0.209, 0.031],
          [s * 0.222, 0.119, 0.17, 0.003],
        ]);
      }
      const trunk = joint(head, "trunk", 0, -0.066, 0.197);
      sweep(trunk, skin, [
        [0, 0.057, 0, 0.111],
        [0, -0.049, 0.093, 0.103],
        [0, -0.172, 0.149, 0.074],
        [-0.022, -0.223, 0.244, 0.063],
        [-0.059, -0.163, 0.317, 0.078],
      ]);
      ball(trunk, deep, -0.06, -0.152, 0.336, 0.047, 0.043, 0.028);
      eyes(head, 0.153, 0.035, 0.233, 0.076, 0.24);
      crown(head, 0.264, 0.181, 0.184, gem, false);
    } else {
      for (const s of sides) {
        ball(head, deep, s * 0.245, 0.219, 0, 0.123, 0.133, 0.074);
        ball(head, pink, s * 0.244, 0.22, 0.029, 0.087, 0.094, 0.056);
        ball(head, milk, s * 0.177, -0.031, 0.137, 0.154, 0.155, 0.129);
        ball(head, milk, s * 0.08, -0.079, 0.224, 0.115, 0.088, 0.101);
        sweep(head, deep, [
          [s * 0.316, 0.028, 0.073, 0.006],
          [s * 0.28, 0.049, 0.147, 0.04],
          [s * 0.2, 0.02, 0.224, 0.003],
        ]);
        for (let i = 0; i < 2; i++)
          sweep(head, deep, [
            [s * 0.309, -0.037 - i * 0.055, 0.141, 0.026],
            [s * 0.253, -0.048 - i * 0.052, 0.232, 0.019],
            [s * 0.197, -0.083 - i * 0.044, 0.249, 0.001],
          ]);
        sweep(head, deep, [
          [s * 0.073, 0.137, 0.242, 0.008],
          [s * 0.15, 0.166, 0.201, 0.031],
          [s * 0.217, 0.164, 0.158, 0.006],
        ]);
        for (let i = 0; i < 2; i++)
          ball(
            head,
            ink,
            s * (0.1 + i * 0.031),
            -0.074 - i * 0.02,
            0.322 - i * 0.018,
            0.008,
            0.009,
            0.008,
          );
      }
      for (let i = -1; i <= 1; i++)
        sweep(head, deep, [
          [i * 0.114, 0.252, 0.092, 0.043],
          [i * 0.099, 0.226, 0.163, 0.029],
          [
            i * 0.059,
            0.125 + Math.abs(i) * 0.04,
            0.257 - Math.abs(i) * 0.015,
            0.001,
          ],
        ]);
      eyes(head, 0.139, 0.055, 0.241, 0.08, 0.3);
      ball(head, nose, 0, -0.035, 0.311, 0.063, 0.046, 0.041);
      ball(head, pink, 0, -0.029, 0.338, 0.048, 0.024, 0.022);
      sweep(head, nose, [
        [-0.076, -0.122, 0.303, 0.004],
        [0, -0.104, 0.32, 0.011],
        [0.076, -0.122, 0.303, 0.004],
      ]);
      crown(head, 0.269, 0.144, 0.112, gem, true);
    }
  }
  if (type === "r") {
    body.rotation.y = 0.21;
    ball(body, skin, 0, 0.287, -0.049, 0.233, 0.211, 0.309);
    sweep(body, skin, [
      [0, 0.325, 0.099, 0.17],
      [0, 0.525, 0.162, 0.136],
      [0, 0.842, 0.14, 0.103],
      [0, 0.88, 0.197, 0.12],
    ]);
    sweep(body, skin, [
      [0, 0.302, -0.185, 0.144],
      [0, 0.217, -0.368, 0.088],
      [0.05, 0.214, -0.513, 0.045],
      [0.14, 0.273, -0.548, 0.002],
    ]);
    for (const s of sides) {
      foot(s, s * 0.137, 0.141, 0.263, 0.098);
      foot(2 * s, s * 0.143, -0.222, 0.272, 0.105);
      for (let i = 0; i < 3; i++)
        ball(
          body,
          deep,
          0.217 * s,
          0.331,
          -0.163 + i * 0.087,
          0.025,
          0.043 - i * 0.005,
          0.032,
        );
    }
    const head = joint(body, "head", 0, 0.88, 0.176);
    ball(head, skin, 0, 0, 0, 0.199, 0.17, 0.201);
    ball(head, milk, 0, -0.061, 0.125, 0.145, 0.086, 0.153);
    ball(head, skin, 0, -0.017, 0.132, 0.166, 0.096, 0.16);
    for (const s of sides)
      ball(head, deep, s * 0.069, 0.043, 0.245, 0.023, 0.017, 0.019);
    eyes(head, 0.131, 0.064, 0.109, 0.061, 0.47);
    ring(body, gold, 0.573, 0.132, 0.027, 0, 0.153);
    for (let i = 0; i < 3; i++)
      ball(body, deep, 0, 0.508 + i * 0.097, 0.018, 0.049, 0.056, 0.034);
  }
  if (type === "b") {
    for (const s of sides)
      ball(
        joint(pose, "foot" + s, 0.123 * s, 0.09, 0),
        "#f6a531",
        0,
        -0.042,
        0.071,
        0.113,
        0.055,
        0.172,
        0,
        s * 0.2,
      );
    ball(body, skin, 0, 0.36, 0, 0.253, 0.35, 0.227);
    ball(body, milk, 0, 0.317, 0.085, 0.219, 0.305, 0.186);
    for (let s of sides) {
      const flipper = joint(body, "arm" + s, s * 0.194, 0.554, 0);
      ball(
        flipper,
        skin,
        0.083 * s,
        -0.151,
        0,
        0.074,
        0.236,
        0.116,
        -0.35,
        0,
        0.51 * s,
      );
      ball(body, gold, 0.159 * s, 0.532, 0.104, 0.073, 0.136, 0.068);
    }
    const head = joint(body, "head", 0, 0.679, 0.01);
    ball(head, skin, 0, 0, 0, 0.256, 0.224, 0.245);
    for (const s of sides)
      ball(head, milk, s * 0.087, -0.015, 0.14, 0.145, 0.148, 0.107);
    eyes(head, 0.113, 0.022, 0.216, 0.066, 0.16);
    sweep(
      head,
      "#ffb325",
      [
        [0, -0.043, 0.194, 0.098],
        [0, -0.053, 0.279, 0.082],
        [0, -0.102, 0.376, 0.002],
      ],
      0.64,
    );
    disk(head, white ? "#218f9e" : "#a93970", -0.164, 0.252, 0.239, 0.084);
    ring(head, trim, -0.135, 0.235, 0.02);
    sweep(head, skin, [
      [0, 0.155, -0.057, 0.106],
      [0, 0.219, -0.081, 0.077],
      [0.087, 0.278, -0.152, 0.002],
    ]);
  }
  batch(root);
  return root;
}
export function createBeast(type, color) {
  const id = color + type;
  if (!proto.has(id)) proto.set(id, build(type, color));
  const root = proto.get(id).clone();
  const j = {};
  root.traverse((e) => {
    if (e.name) j[e.name] = e;
    if (e.name.startsWith("foot")) e.userData.restY = e.position.y;
  });
  return { root, j, type, color, home: j.pose.rotation.y };
}
