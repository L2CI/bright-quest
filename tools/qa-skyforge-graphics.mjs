import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { writeFile, mkdir } from "node:fs/promises";
import { startSparkboundQa } from "./serve-sparkbound-qa.mjs";
await mkdir("outputs/skyforge", { recursive: true });
const require = createRequire(import.meta.url),
  { chromium } = require(
    `${process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || "C:/Users/gupta/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"}/playwright`,
  ),
  h = await startSparkboundQa({ port: 0 });
const b = await chromium.launch({
  executablePath:
    process.env.BQ_CHROMIUM_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: [
    "--no-sandbox",
    "--mute-audio",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const results = [];
try {
  await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
  await page.route("**/__skyforge-graphics-test", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<!doctype html><title>Isolated graphics QA</title><body></body>",
    }),
  );
  await page.goto(h.origin + "/__skyforge-graphics-test");
  await page.evaluate(async () => {
    document.body.innerHTML =
      '<canvas style="position:fixed;inset:0;width:100%;height:100%"></canvas><button id="audio" style="position:fixed;top:5px;left:5px">Test audio</button>';
    const { SkyWorld } = await import("/skyforge/world.js");
    window.w = new SkyWorld(document.querySelector("canvas"), {
      reduced: true,
    });
    window.T = await import("/cave-river-quest/vendor/three.module.js");
  });
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["phone", 390, 844],
  ])
    for (const mission of [0, 1, 2, 3, 7, 11]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        (mission) =>
          w.sync({
            phase: "battle",
            mission,
            kit: { cannon: 1, armour: 1, reactor: 1 },
            intent: "charge",
          }),
        mission,
      );
      await page.waitForTimeout(650);
      const r = await page.evaluate(() => {
        if (!w.scene.environment) throw Error("Missing armour reflections");
        let meshCount = 0,
          solid = 0,
          invalid = 0;
        w.scene.traverse((o) => {
          if (o.isMesh) {
            meshCount++;
            const p = o.geometry.attributes.position;
            if (p) {
              for (let i = 0; i < p.array.length; i++)
                if (!Number.isFinite(p.array[i])) invalid++;
              o.geometry.computeBoundingBox();
              const z = o.geometry.boundingBox.getSize(new T.Vector3());
              if (z.x > 0.01 && z.y > 0.01 && z.z > 0.01) solid++;
            }
          }
        });
        const boxes = [w.hero, w.enemy].map((a) => {
          // Project actual vertices, not the empty corners of a rotated bounding box.
          const v = new T.Vector3(),
            box = new T.Box3();
          let vertices = 0;
          a.root.traverse((o) => {
            if (!o.isMesh) return;
            const p = o.geometry.attributes.position;
            vertices += p.count;
            for (let i = 0; i < p.count; i++)
              box.expandByPoint(
                v
                  .fromBufferAttribute(p, i)
                  .applyMatrix4(o.matrixWorld)
                  .project(w.camera),
              );
          });
          return {
            vertices,
            x: [box.min.x, box.max.x],
            y: [box.min.y, box.max.y],
          };
        });
        return {
          meshCount,
          solid,
          invalid,
          boxes,
          materials: Object.keys(w.mats).length,
          drawCalls: w.renderer.info.render.calls,
        };
      });
      assert.equal(r.invalid, 0);
      assert(
        r.solid > 50 && r.drawCalls < 195,
        "solid batched geometry " + r.solid + " in " + r.drawCalls + " calls",
      );
      assert(r.boxes.every((b) => b.vertices > 15000));
      for (const box of r.boxes) {
        assert(
          box.x[0] > -1 && box.x[1] < 1,
          `fighters fit ${name} ${mission}: ${JSON.stringify(box)}`,
        );
        assert(box.y[0] > -1 && box.y[1] < 1);
      }
      results.push({ name, mission, ...r });
      await page.screenshot({
        path: `outputs/skyforge/graphics-${name}-${mission}.png`,
      });
    }
  const audio = await page.evaluate(async () => {
    const { SkyAudio } = await import("/skyforge/audio.js");
    window.a = new SkyAudio();
    a.music = false;
    document.querySelector("#audio").onclick = () => {
      a.start();
    };
    return true;
  });
  await page.locator("#audio").click();
  await page.evaluate(() => {
    window.an = a.ctx.createAnalyser();
    an.fftSize = 2048;
    an.connect(a.ctx.destination);
    const create = a.ctx.createGain.bind(a.ctx);
    a.ctx.createGain = () => {
      const g = create(),
        connect = g.connect.bind(g);
      g.connect = (target) =>
        connect(target === a.ctx.destination ? an : target);
      return g;
    };
    a.fx("breaker");
  });
  await page.waitForTimeout(80);
  const signal = await page.evaluate(() => {
    const v = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(v);
    return {
      state: a.ctx.state,
      peak: Math.max(...v.map(Math.abs)),
      finite: v.every(Number.isFinite),
    };
  });
  assert.equal(signal.state, "running");
  assert(signal.peak > 0.001 && signal.peak < 1 && signal.finite);
  await page.evaluate(() => {
    a.sound = false;
    a.music = false;
    a.suspend();
  });
  assert.equal(errors.length, 0, errors.join("\n"));
  await writeFile(
    "outputs/skyforge/graphics-audio-qa.json",
    JSON.stringify({ results, signal, errors }, null, 2),
  );
  console.log(
    "Graphics/audio QA passed: twelve arena/viewport combinations, finite solid meshes, both fighters in frame, synthesised audio signal present and unclipped.",
  );
} finally {
  await b.close();
  await h.close();
}
