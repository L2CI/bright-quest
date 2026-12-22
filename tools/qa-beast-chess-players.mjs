import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { Miniflare } from "miniflare";
const require = createRequire(import.meta.url);
const { chromium } = require(
  (process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES ||
    "C:/Users/gupta/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules") +
    "/playwright",
);
const live = process.argv.includes("--live");
const out = new URL(
  "../outputs/beast-chess/" + (live ? "live" : "local") + "/",
  import.meta.url,
);
await mkdir(out, { recursive: true });
let origin = "https://bright-quest.pages.dev",
  mf,
  server;
if (!live) {
  mf = new Miniflare({
    modules: true,
    compatibilityDate: "2026-05-14",
    d1Databases: ["DB"],
    d1Persist: false,
    script: await readFile(
      new URL("../outputs/private-routes-qa/worker/index.js", import.meta.url),
      "utf8",
    ),
  });
  server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.pathname === "/api/beast-chess") {
        let body = "";
        for await (const part of req) body += part;
        const r = await mf.dispatchFetch(url.href, {
          method: req.method,
          headers: req.headers,
          body,
        });
        res.writeHead(r.status, { "content-type": "application/json" });
        return res.end(await r.text());
      }
      if (!/^\/(beast-chess\/|cave-river-quest\/vendor\/)/.test(url.pathname))
        throw Error();
      if (url.pathname.endsWith("/")) url.pathname += "index.html";
      const file = await readFile(
        new URL(".." + url.pathname, import.meta.url),
      );
      res.setHeader(
        "content-type",
        {
          js: "text/javascript",
          html: "text/html",
          css: "text/css",
          woff2: "font/woff2",
          webp: "image/webp",
        }[url.pathname.split(".").pop()] || "application/octet-stream",
      );
      res.end(file);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = "http://127.0.0.1:" + server.address().port;
}
const game = origin + "/beast-chess/";
const browser = await chromium.launch({
  executablePath:
    process.env.BQ_CHROMIUM_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const checks = [],
  errors = [],
  rooms = [];
const key = "brightquest.beast-chess.v1";
const btn = (p, id) => p.locator('[data-cmd="' + id + '"]');
const cell = (p, sq) => p.locator('[data-square="' + sq + '"]');
const shot = (p, name) =>
  p.screenshot({
    path: fileURLToPath(new URL("players-" + name + ".png", out)),
    timeout: 20000,
  });
const ok = (value, label) => {
  assert.ok(value, label);
  checks.push(label);
  console.log(label);
};
const ready = (p) =>
  p.locator("#loading[hidden]").waitFor({ state: "attached" });
const act = async (p, from, to) => {
  await cell(p, from).click();
  await cell(p, to).click();
};
const menu = async (p) => {
  await p.locator("#menu").click();
  await btn(p, "players").click();
};
const gameTurn = async (p, id) =>
  p.waitForFunction(
    (id) =>
      document.querySelector("#" + id + ".turn small")?.textContent ===
        "Your turn" && !document.querySelector("#panel").open,
    id,
  );
const make = async (width, height) => {
  const ctx = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    serviceWorkers: "block",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().split("#")[0].slice(0, 120));
  });
  await p.route("**/*", (r) => {
    const req = r.request(),
      u = new URL(req.url());
    if (
      u.origin === origin &&
      u.pathname === "/api/beast-chess" &&
      req.method() === "POST"
    ) {
      rooms.push(req.postDataJSON().action);
      if (req.headers().cookie) errors.push("unexpected cookie");
      return r.continue();
    }
    if (
      u.origin === origin &&
      req.method() === "GET" &&
      /^\/(beast-chess\/|cave-river-quest\/vendor\/)/.test(u.pathname)
    )
      return r.continue();
    errors.push("Unexpected " + u.pathname);
    return r.abort();
  });
  await p.addInitScript(() => {
    localStorage.setItem("untouched", "yes");
    const Audio = window.AudioContext;
    window.AudioContext = class extends Audio {
      constructor(...args) {
        super(...args);
        const stream = this.createMediaStreamDestination();
        const compressor = this.createDynamicsCompressor.bind(this);
        this.createDynamicsCompressor = () => {
          const node = compressor();
          node.connect(stream);
          return node;
        };
        window.soundtrack = new MediaRecorder(stream.stream);
        window.soundtrack.ondataavailable = (ev) => {
          const reader = new FileReader();
          reader.onload = () => (window.recorded = reader.result);
          reader.readAsDataURL(ev.data);
        };
      }
    };
  });
  return p;
};
let a, b;
try {
  a = await make(390, 844);
  await a.goto(game);
  await ready(a);
  await a.evaluate(
    (k) =>
      localStorage.setItem(
        k,
        JSON.stringify({ side: "w", level: 1, moves: ["e2e4", "d7d5"] }),
      ),
    key,
  );
  await a.reload();
  await ready(a);
  const solo = await a.evaluate((k) => localStorage.getItem(k), key);
  await a.locator("#menu").click();
  await shot(a, "menu");
  await btn(a, "players").click();
  await shot(a, "chooser");
  await btn(a, "localStart").click();
  await gameTurn(a, "human");
  ok(
    (await a.locator("#human strong").textContent()) === "White",
    "White starts a shared match",
  );
  await cell(a, "e2").tap();
  await cell(a, "e4").tap();
  await gameTurn(a, "rival");
  await a.waitForTimeout(1200);
  await cell(a, "a2").tap();
  ok(
    !(await a.locator(".picked").count()) &&
      (await a.locator("#rival strong").textContent()) === "Black",
    "Black waits for human input and White cannot move twice",
  );
  await shot(a, "one-screen");
  await act(a, "d7", "d5");
  await gameTurn(a, "human");
  await act(a, "e4", "d5");
  await gameTurn(a, "rival");
  ok(
    (await cell(a, "d5").getAttribute("data-power")) === "1",
    "Local capture earns an upgrade",
  );
  await a.locator("#undo").click();
  await gameTurn(a, "human");
  ok(
    (await cell(a, "d5").locator(".badge").count()) === 1 &&
      !(await a.locator("#bench").isVisible()),
    "Undo takes back a single move",
  );
  await a.locator("#menu").click();
  await btn(a, "flip").click();
  await act(a, "g1", "f3");
  await a.locator('[data-square="h1"][data-i="0"]').waitFor();
  await a.reload();
  await ready(a);
  ok(
    (await cell(a, "h1").getAttribute("data-i")) === "0" &&
      (await a.locator("#human strong").textContent()) === "Black",
    "Automatic turn flipping survives reload",
  );
  ok(
    (await a.evaluate((k) => localStorage.getItem(k), key)) === solo,
    "Computer game preserved byte for byte",
  );
  await a.locator("#menu").click();
  await btn(a, "solo").click();
  ok(
    (await cell(a, "e4").locator(".badge").count()) === 1 &&
      !(await cell(a, "f3").locator(".badge").count()),
    "Computer board restored",
  );
  await menu(a);
  await btn(a, "duo").click();
  ok(
    (await cell(a, "f3").locator(".badge").count()) === 1,
    "Local game can be resumed",
  );
  await menu(a);
  await btn(a, "localNew").click();
  await btn(a, "localStart").click();
  await act(a, "f2", "f3");
  await a.locator('[data-square="h1"][data-i="0"]').waitFor();
  await act(a, "e7", "e5");
  await a.locator('[data-square="a8"][data-i="0"]').waitFor();
  await act(a, "g2", "g4");
  await a.locator('[data-square="h1"][data-i="0"]').waitFor();
  await a.evaluate(() => window.soundtrack.start());
  await act(a, "d8", "h4");
  await a.locator("#dance canvas").waitFor();
  ok(
    (await a.locator("#title").textContent()) === "Black wins!",
    "Black checkmate opens full-screen celebration",
  );
  await a.waitForTimeout(1150);
  await shot(a, "dance-phone");
  await a.setViewportSize({ width: 1280, height: 800 });
  await a.waitForTimeout(1300);
  await shot(a, "dance-wide");
  await a.setViewportSize({ width: 667, height: 375 });
  await a.waitForTimeout(900);
  await shot(a, "dance-landscape");
  await a.evaluate(() => window.soundtrack.stop());
  await a.waitForFunction(() => window.recorded);
  const audio = Buffer.from(
    await a.evaluate(() => window.recorded.split(",")[1]),
    "base64",
  );
  await writeFile(new URL("victory.webm", out), audio);
  ok(audio.length > 13000, "Victory audio recorded");
  await btn(a, "dance").click();
  ok(
    (await a.locator("#dance canvas").count()) === 1,
    "Encore reuses a single stage",
  );
  await btn(a, "board").click();
  await a.locator("#table canvas").waitFor();
  await a.locator("#undo").click();
  ok(
    (await cell(a, "d8").locator(".badge").count()) === 1,
    "Board returns intact and checkmate can be undone",
  );
  ok(!rooms.length, "Solo and shared games make no room requests");
  await a.setViewportSize({ width: 1152, height: 760 });
  await menu(a);
  await btn(a, "host").click();
  const url = await a.locator("#invite-url").inputValue();
  ok(
    url.startsWith(game + "#join/"),
    "Created an invite and kept the host seat private",
  );
  b = await make(390, 844);
  await b.goto(url);
  await ready(b);
  await btn(b, "join").click();
  await gameTurn(a, "human");
  await b.locator('[data-square="h1"][data-i="0"]').waitFor();
  ok(
    a.url().includes("#room/") &&
      a.url() === b.url() &&
      !b.url().includes("#join/"),
    "Two isolated seats joined with opposite views",
  );
  await act(a, "f2", "f3");
  await gameTurn(b, "human");
  ok(
    (await cell(b, "f3").locator(".badge").count()) === 1,
    "White move reached Black",
  );
  await b.reload();
  await ready(b);
  await gameTurn(b, "human");
  ok(
    (await b.locator("#hint").isHidden()) &&
      (await b.locator("#undo").isHidden()),
    "Seat restored with hints and undo disabled online",
  );
  await shot(b, "online-black");
  await act(b, "e7", "e5");
  await gameTurn(a, "human");
  ok(
    (await cell(a, "e5").locator(".badge").count()) === 1,
    "Black move reached White",
  );
  await shot(a, "online-white");
  await act(a, "g2", "g4");
  await gameTurn(b, "human");
  await act(b, "d8", "h4");
  await Promise.all([a, b].map((p) => p.locator("#dance canvas").waitFor()));
  ok(
    (await a.locator("#title").textContent()) === "Black wins!" &&
      (await b.locator("#title").textContent()) === "Black wins!",
    "Both devices celebrate Black's checkmate",
  );
  await btn(a, "board").click();
  await a.locator("#menu").click();
  await btn(a, "solo").click();
  await a.locator("#table canvas").waitFor();
  ok(
    (await cell(a, "e4").locator(".badge").count()) === 1 &&
      (await a.evaluate(() => localStorage.getItem("untouched"))) === "yes",
    "Online play leaves the existing game and unrelated data intact",
  );
  assert.deepEqual(errors, []);
  await writeFile(
    new URL("players.json", out),
    JSON.stringify(
      {
        checks,
        errors,
        roomActions: rooms,
        at: new Date().toISOString(),
        learnerWrites: 0,
      },
      null,
      2,
    ),
  );
  console.log(checks.length + " player checks passed");
} catch (e) {
  console.error(errors);
  for (const [i, p] of [a, b].entries())
    if (p) await shot(p, "failure" + i).catch(() => {});
  throw e;
} finally {
  await browser.close();
  server?.close();
  await mf?.dispose();
}
