// Check the shipped client without family credentials. Never send any game
// action to a real endpoint. The complete D1 flow runs in qa-skyforge.mjs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  applyAction,
  publicState,
  createState,
} from "../functions/_lib/skyforge.js";

const live = process.argv.includes("--live"),
  root = new URL("../", import.meta.url);
const out = new URL(
  "outputs/skyforge/" + (live ? "live" : "local") + "/",
  root,
);
await mkdir(out, { recursive: true });
const require = createRequire(import.meta.url),
  { chromium } = require(
    (process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES ||
      "C:/Users/gupta/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules") +
      "/playwright",
  );
let server,
  origin = "https://bright-quest.pages.dev";
if (!live) {
  server = createServer(async (req, res) => {
    let path = new URL(req.url, "http://localhost").pathname;
    if (path.endsWith("/")) path += "index.html";
    if (
      !/^\/(skyforge|cave-river-quest\/vendor|sparkbound\/assets\/mechs\/vendor)\//.test(
        path,
      )
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    try {
      const file = await readFile(new URL("." + path, root));
      res.setHeader(
        "content-type",
        {
          html: "text/html",
          webp: "image/webp",
          js: "text/javascript",
          css: "text/css",
        }[path.split(".").at(-1)] || "text/plain",
      );
      res.end(file);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = "http://127.0.0.1:" + server.address().port;
}
const b = await chromium.launch({
  executablePath:
    process.env.BQ_CHROMIUM_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--mute-audio",
  ],
});
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
});
const errors = [],
  checks = [],
  actions = [];
let s;
const path = origin + "/skyforge/";
const check = (v, name) => {
  assert(v, name);
  checks.push(name);
};
const setup = (mission = 0) => {
  s = createState("qa");
  s.mission = mission;
  s = applyAction(s, { type: "start" }, () => 0.999999);
};
const solve = () => {
  const q = s.questions[s.questionIndex];
  s = applyAction(s, {
    type: "answer",
    answer: String(q.a * q.b),
    questionId: q.id,
  });
};
await p.route("**/*", async (route) => {
  const r = route.request(),
    u = new URL(r.url());
  if (u.origin === origin && u.pathname === "/api/skyforge") {
    if (r.method() === "POST") {
      const a = r.postDataJSON().action;
      actions.push(a.type);
      if (a.photo) errors.push("unexpected photo submission");
      s = applyAction(s, a);
    }
    return route.fulfill({
      json: {
        state: publicState(s),
        owner: "qa:qa",
        profile: { id: "qa", name: "Pilot" },
      },
    });
  }
  if (
    !["GET", "HEAD"].includes(r.method()) ||
    u.origin !== origin ||
    !/^\/(skyforge|sparkbound\/assets\/mechs\/vendor|cave-river-quest\/vendor)\//.test(
      u.pathname,
    )
  ) {
    errors.push("unexpected request " + r.method() + " " + u.pathname);
    return route.abort();
  }
  return route.continue();
});
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.status() + " " + r.url());
});
await p.addInitScript(() => {
  localStorage.setItem(
    "bqSkyforgeSettingsV1",
    JSON.stringify({ reduced: true, sound: false, music: false }),
  );
});
const visit = async (selector) => {
  await p.goto(path);
  await p.locator(selector).first().waitFor();
  await p.waitForLoadState("networkidle");
};
const shot = async (name) => {
  await p.waitForTimeout(350);
  await p.screenshot({
    path: fileURLToPath(new URL(name + ".png", out)),
    fullPage: true,
  });
};
const size = (width, height) => p.setViewportSize({ width, height });
const fit = async (name) => {
  const info = await p.evaluate(() => [
    innerWidth,
    innerHeight,
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  check(info[2] <= info[0] + 1, name + " horizontal fit " + info.join(" "));
  if (name.includes("fight"))
    check(info[3] <= info[1] + 2, name + " vertical fit " + info.join(" "));
};
try {
  setup(11);
  const old = { hash: "e".repeat(64), bytes: 1024 };
  s = applyAction(s, {
    type: "answer",
    questionId: s.questions[0].id,
    answer: "0",
    photo: old,
  });
  await visit("#answer");
  await p.evaluate(async (hash) => {
    const storage = await import("./storage.js?v=titans-2");
    const canvas = document.createElement("canvas");
    canvas.width = 140;
    canvas.height = 85;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 140, 85);
    ctx.fillStyle = "#000";
    ctx.fillText("Old working", 9, 39);
    await storage.put(
      "photos",
      "qa:qa:" + hash,
      await new Promise((resolve) => canvas.toBlob(resolve)),
    );
  }, old.hash);
  await size(320, 640);
  await shot("phone-maths");
  await fit("large question");
  check(!(await p.locator("input[type=file]").count()), "no camera");
  check(!(await p.locator(".fallback3d").count()), "WebGL active");
  for (let i = 0; i < 3; i++) {
    const q = s.questions[i];
    await p.locator("#answer").fill(String(q.a * q.b));
    await p.locator("#answerForm button").click();
    await p
      .locator(i === 2 ? "[data-action=deploy]" : ".stage-count")
      .filter(i === 2 ? {} : { hasText: "Power code " + (i + 2) })
      .waitFor();
  }
  check(
    s.phase === "forge" && s.attempts.length === 4,
    "typed answers reached loadout",
  );
  await p.locator("#journalButton").click();
  await p.locator("[data-photo]").first().waitFor();
  check(
    (await p.locator("[data-photo]").count()) === 1,
    "only old attachment has a button",
  );
  await p.locator("[data-photo]").click();
  await p.waitForFunction(
    () => document.querySelector(".photo-full")?.naturalWidth === 140,
  );
  check(true, "historical local image opens");
  await p.locator(".dialog-close").click();
  await size(1440, 900);
  await p.locator("[data-action=deploy]").click();
  await p.locator(".battle-view").waitFor();
  check(s.phase === "battle", "operation twelve deployed");
  await shot("boss");
  await fit("boss fight");
  await size(390, 844);
  await shot("phone-boss");
  await fit("phone boss fight");
  await size(844, 390);
  await shot("landscape");
  await fit("landscape fight");
  await size(320, 640);
  await shot("phone-tiny");
  await fit("phone tiny fight");
  await size(1366, 768);
  for (const mission of [1, 6, 7, 11]) {
    setup(mission);
    solve();
    solve();
    solve();
    s = applyAction(s, {
      type: "deploy",
      kit: { armour: 1, cannon: 1, reactor: 1 },
    });
    await visit(".battle-view");
    await shot("battle-" + mission);
    await fit("fight " + mission);
  }
  await p.locator("#settingsButton").click();
  await p.locator('[data-setting="reduced"]').uncheck();
  await p.locator(".dialog-close").click();
  for (const move of ["brace", "breaker", "strike", "repair"]) {
    const oldTurn = s.battle.turn;
    await p.locator("[data-move=" + move + "]").click();
    await p.waitForTimeout(310);
    await p.screenshot({ path: fileURLToPath(new URL(move + ".png", out)) });
    await p.waitForFunction(() =>
      document
        .querySelector("#saveStatus")
        .textContent.startsWith("Campaign synced"),
    );
    check(s.battle.turn === oldTurn + 1, "animated " + move);
  }
  check(errors.length === 0, errors.join(" ") || "zero errors");
  await writeFile(
    new URL("scenes.json", out),
    JSON.stringify(
      {
        at: new Date().toISOString(),
        origin,
        checks,
        errors,
        intercepted: actions,
        learnerWrites: 0,
      },
      null,
      2,
    ),
  );
  console.log(checks.length, "scene checks passed. All API calls intercepted.");
} catch (e) {
  await shot("failure");
  console.error(errors);
  throw e;
} finally {
  await b.close();
  server?.close();
}
