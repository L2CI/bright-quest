import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { Chess } from "../beast-chess/assets/chess.js";

const require = createRequire(import.meta.url);
const { chromium } = require(
  (process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES ||
    "C:/Users/gupta/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules") +
    "/playwright",
);
const root = new URL("../", import.meta.url);
const live = process.argv.includes("--live"),
  out = new URL(
    "../outputs/beast-chess/" + (live ? "live" : "local") + "/",
    import.meta.url,
  );
await mkdir(out, { recursive: true });
const allowed = (path) =>
  /^\/(?:beast-chess\/|cave-river-quest\/vendor\/)/.test(path);
let server, origin;
if (live) origin = "https://bright-quest.pages.dev";
else {
  server = createServer(async (req, res) => {
    let path = new URL(req.url, "http://localhost").pathname;
    try {
      if (!allowed(path)) throw Error();
      if (path.endsWith("/")) path += "index.html";
      const file = await readFile(new URL("." + path, root));
      res.setHeader(
        "Content-Type",
        {
          js: "text/javascript",
          woff2: "font/woff2",
          css: "text/css",
          html: "text/html",
          webp: "image/webp",
          jpg: "image/jpeg",
        }[path.split(".").at(-1)] || "text/plain",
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
const url = origin + "/beast-chess/";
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
let checks = [],
  errors = [],
  requests = [],
  hashes = [],
  page;
const ok = (bool, label) => {
  assert.ok(bool, label);
  checks.push(label);
};
const snap = async (label) =>
  page.screenshot({
    path: fileURLToPath(new URL(label + ".png", out)),
    timeout: 10000,
  });
const key = "brightquest.beast-chess.v1";
const leap = "e4 d5 exd5 Qxd5 Nc3 Qa5 b4 Qxb4 a3 Qxa3".split(" ");
const clash =
  "a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=Q gxh1=Q Qxb8 Qxg1 Qb6 Qg6".split(" ");
const cell = (s) => page.locator('[data-square="' + s + '"]');
const click = (s) => cell(s).click({ timeout: 5000 });
const button = (id) => page.locator('[data-cmd="' + id + '"]').click();
const wait = (ms) => page.waitForTimeout(ms);
const ready = () =>
  page.waitForFunction(
    () =>
      document.querySelector("#loading")?.hidden &&
      document.querySelectorAll(".cell").length === 64,
    null,
    { timeout: 9000 },
  );
const state = () =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const setGame = async (line, side = "w", level = 0) => {
  const game = new Chess(),
    moves = line.map((m) => game.move(m).lan);
  await page.evaluate(
    ([k, moves, side, level]) =>
      localStorage.setItem(k, JSON.stringify({ moves, side, level })),
    [key, moves, side, level],
  );
  await page.reload();
  await ready();
};
async function turn(n) {
  await page.waitForFunction(
    ([k, n]) => {
      const s = JSON.parse(localStorage.getItem(k));
      return s?.moves.length === n && !document.querySelector("#hint").disabled;
    },
    [key, n],
    { timeout: 11000 },
  );
}
async function layout(width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() =>
    Promise.all(Array.from(document.images, (im) => im.decode())),
  );
  await wait(230);
  const faults = await page.evaluate(() => {
    const els = [
      ...document.querySelectorAll(
        "#logo,#human,#rival,#actions button,#tools button,#board,#bench",
      ),
    ].filter((e) => e.offsetWidth);
    const rect = (e) => e.getBoundingClientRect();
    const issues = [];
    for (const [i, el] of els.entries()) {
      const r = rect(el);
      if (
        r.x < -0.5 ||
        r.right > innerWidth + 0.5 ||
        r.y < -0.5 ||
        r.bottom > innerHeight + 0.5
      )
        issues.push(el.id + " clipped");
      for (const other of els.slice(i + 1)) {
        const b = rect(other);
        if (
          Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 &&
          Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1
        )
          issues.push(el.id + " overlaps " + other.id);
      }
    }
    if ([...document.images].some((e) => !e.naturalWidth))
      issues.push("missing image");
    return issues;
  });
  if (faults.length) console.error(width, height, faults);
  await snap(
    ((await page.locator("#bench").isVisible()) ? "power-" : "board-") + width,
  );
  ok(
    !faults.length,
    width + "×" + height + " controls separate and inside viewport",
  );
}
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
    serviceWorkers: "block",
  });
  await context.route("**/*", (r) => {
    const req = r.request(),
      u = new URL(req.url());
    requests.push([req.method(), u.pathname]);
    if (u.origin !== origin || req.method() !== "GET" || !allowed(u.pathname)) {
      errors.push("unexpected request " + u.pathname);
      return r.abort();
    }
    return r.continue();
  });
  await context.addInitScript(() => {
    localStorage.setItem("existingGame", "preserve");
    const Native = window.AudioContext;
    window.AudioContext = class extends Native {
      constructor(...a) {
        super(...a);
        window.testSound = this;
        const target = this.createMediaStreamDestination(),
          output = this.destination;
        const recorder = new MediaRecorder(target.stream, {
          mimeType: "audio/webm;codecs=opus",
        });
        window.recording = recorder;
        recorder.ondataavailable = (e) => {
          let r = new FileReader();
          r.onload = () => (window.sample = r.result);
          r.readAsDataURL(e.data);
        };
        const original = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (...a) {
          if (a[0] === output) original.call(this, target);
          return original.apply(this, a);
        };
        recorder.start();
      }
    };
  });
  page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 170));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await page.goto(url);
  await ready();
  await page.evaluate(() => document.fonts.ready);
  ok(
    page.url() === url && !(await page.locator("#table.flat").count()),
    "Direct anonymous entry with real WebGL board",
  );
  ok((await page.locator(".badge").count()) === 32, "Both armies visible");
  for (const [w, h] of [
    [1440, 900],
    [1366, 768],
    [1280, 720],
    [1024, 768],
    [820, 1180],
    [844, 390],
    [667, 375],
    [568, 320],
    [390, 844],
    [375, 667],
    [320, 568],
    [412, 915],
  ])
    await layout(w, h);
  await page.setViewportSize({ width: 390, height: 844 });
  await cell("e2").tap();
  ok(
    (await page.locator(".target").count()) === 2,
    "Touch finds the opening pawn’s two legal moves",
  );
  await snap("legal-touch");
  await cell("e4").tap();
  await turn(2);
  const saved = await state();
  ok(
    saved.moves[0] === "e2e4",
    "White T. rex advances two squares and computer replies",
  );
  await page.reload();
  await ready();
  ok(
    JSON.stringify((await state()).moves) === JSON.stringify(saved.moves),
    "Reload preserves both moves",
  );
  await page.locator("#undo").click();
  await turn(0);
  ok(
    (await cell("e2").locator(".badge").count()) === 1,
    "Undo restores both armies",
  );
  await page.locator("#hint").click();
  await page.locator(".suggest").waitFor();
  ok(
    (await page.locator(".suggest").count()) === 1,
    "Computer gives a legal hint",
  );
  await page.keyboard.press("Escape");
  await page.locator("#menu").click();
  await snap("menu");
  // Inspect the OS share payload without opening a share sheet or sending anything.
  await page.evaluate(() =>
    Object.defineProperty(navigator, "share", {
      value: async (data) => {
        window.shareData = data;
      },
    }),
  );
  await button("share");
  ok(
    (await page.evaluate(() => window.shareData?.url)) === url,
    "Share includes the public URL alone",
  );
  await button("team");
  ok((await page.locator(".pair").count()) === 6, "Meet all six beasts");
  const beforePreview = await state();
  for (const color of ["w", "b"]) {
    if (color === "b") await button("lookb4");
    for (const tier of color === "w" ? [1, 2, 3, 4] : [4, 3, 2, 1, 0]) {
      await button("look" + color + tier);
      const art = await page
        .locator(".pair img")
        .evaluateAll(async (images) => {
          await Promise.all(images.map((img) => img.decode()));
          return images.map((img) => img.getAttribute("src"));
        });
      ok(
        art.length === 6 &&
          art.every(
            (src) =>
              src.startsWith("assets/" + color) &&
              src.endsWith((tier === 4 ? "-champ" : tier || "") + ".webp"),
          ),
        "Preview six forms for " +
          color +
          " at " +
          (tier === 4 ? "Champion" : tier + " stars"),
      );
      if (tier === 3) await snap("evolution-" + color);
      if (tier === 4) await snap("champions-" + color);
    }
  }
  assert.deepEqual(await state(), beforePreview);
  ok(true, "Preview does not affect the match");
  await button("menu");
  await button("level1");
  await button("music");
  ok((await state()).music === false, "Independent music control");
  await button("new");
  await button("startb");
  await turn(1);
  ok(
    (await cell("h1").getAttribute("data-i")) === "0" &&
      (await state()).level === 1,
    "Playing Black rotates the board and computer opens",
  );
  await page.locator("#menu").click();
  await button("new");
  await button("newlevel0");
  await button("startw");
  await turn(0);
  await page.locator("#sound").click();
  ok(!(await state()).effects, "Mute all sounds");
  await page.locator("#sound").click();
  await page.locator("#full").click();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.locator("#full").click();
  await page.waitForFunction(() => !document.fullscreenElement);
  ok(true, "Browser fullscreen entry and exit");
  await page.setViewportSize({ width: 1200, height: 782 });
  await wait(200);
  await cell("e2").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await turn(2);
  ok((await state()).moves[0] === "e2e4", "Keyboard move");
  await page.locator("#undo").click();
  const center = async (s) => {
    const r = await cell(s).boundingBox();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  await page.mouse.move(...(await center("b1")));
  await page.mouse.down();
  await page.mouse.move(...(await center("c3")), { steps: 4 });
  await page.mouse.up();
  await turn(2);
  ok((await state()).moves[0] === "b1c3", "Dragon drag and drop");
  await setGame(["e4", "d5"]);
  await click("e4");
  ok(
    await cell("d5").evaluate((e) => e.classList.contains("capture")),
    "Capture marked",
  );
  await click("d5");
  ok(
    (await page.locator("#bench.arriving").isVisible()) &&
      (await page.locator("#stage.journey").isVisible()),
    "Walk to the bench starts with the capture",
  );
  await wait(465);
  await snap("capture");
  await turn(4);
  ok((await state()).moves[2] === "e4d5", "T. rex capture completed");
  await snap("after-capture");
  await page.evaluate(() => window.recording.stop());
  await page.waitForFunction(() => window.sample);
  const sound = await page.evaluate(() => window.sample.split(",")[1]);
  await writeFile(new URL("sample.webm", out), Buffer.from(sound, "base64"));
  ok(sound.length > 4000, "Web Audio recorded from live signal path");
  // The first target has a star. Its captor should reach one, then two.
  const opening = ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qa5", "b4", "Qxb4"];
  await setGame(opening);
  ok(
    (await cell("b4").getAttribute("aria-label")).includes("Ice fangs"),
    "Saved tiger's second upgrade returns with its stars",
  );
  ok(
    (await cell("b4").getAttribute("data-power")) === "2" &&
      (await page.locator("#total").textContent()) === "3",
    "Reload restores individual streaks and the bench",
  );
  for (const [w, h] of [
    [1440, 900],
    [1366, 768],
    [1280, 720],
    [1024, 768],
    [820, 1180],
    [844, 390],
    [667, 375],
    [568, 320],
    [390, 844],
    [375, 667],
    [320, 568],
    [412, 915],
    [640, 710],
    [768, 680],
    [600, 600],
    [1102, 1000],
  ])
    await layout(w, h);
  await page.locator("#bench").click();
  ok(
    (await page.locator('.lineup img[src="assets/wp1.webp"]').count()) === 1,
    "A captured creature keeps its earned features on the bench",
  );
  ok(
    (await page.locator(".lineup img").count()) === 3,
    "Both teams' captured pieces can be inspected",
  );
  await snap("lineup");
  await button("board");
  await page.locator("#undo").click();
  await turn(6);
  ok(
    (await cell("a5").getAttribute("aria-label")).includes("Spiked mane"),
    "Undo returns the tiger to its first form",
  );
  ok(
    (await cell("a5").getAttribute("data-power")) === "1" &&
      (await page.locator("#total").textContent()) === "2",
    "Undo removes earned power and returns the captured piece",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await setGame(opening.slice(0, -1), "b");
  await click("a5");
  await click("b4");
  await wait(1150);
  await snap("walking-phone");
  await page.locator("#undo").click();
  await wait(1300);
  ok(
    !(await page.locator(".journey,.arriving").count()) &&
      (await page.locator("#total").textContent()) === "2" &&
      (await cell("a5").getAttribute("data-power")) === "1",
    "Undo during a walk cancels landing as Black",
  );
  await page.setViewportSize({ width: 1200, height: 782 });
  await setGame(leap);
  await click("a1");
  await click("a3");
  await page
    .locator('[data-square="a3"][data-power="3"]:not(.black)')
    .waitFor();
  ok(
    (await cell("a3").getAttribute("aria-label")).includes("Jewel collar") &&
      !(await page.locator(".champion").count()) &&
      (await page.locator("#message").textContent()).includes("Straight to ★3"),
    "A zero-star rook takes a level-three tiger and jumps straight to level three",
  );
  await snap("jump");
  await page.locator("#undo").click();
  await turn(leap.length);
  ok(
    !(await cell("a1").getAttribute("data-power")) &&
      (await cell("a3").getAttribute("aria-label")).includes("Jewel tiara"),
    "Undo reverses the level jump",
  );
  await setGame(clash);
  await click("b6");
  await click("g6");
  await wait(1290);
  await snap("champion-flight");
  await page.locator('[data-square="g6"].champion').waitFor();
  ok(
    (await cell("g6").getAttribute("aria-label")).includes("Champion") &&
      (await page.locator("#message").textContent()).includes("Champion") &&
      (await page.locator("#rest img").getAttribute("src")) ===
        "assets/bq3.webp",
    "Two level-three tigers clash and only the winner earns gold wings",
  );
  await wait(750);
  ok(
    await page.locator("#message").isVisible(),
    "The reward stays visible past the usual computer reply time",
  );
  await snap("champion");
  await page.locator("#undo").click();
  await turn(clash.length);
  ok(
    (await page.locator('.cell[data-power="3"]').count()) === 2 &&
      !(await page.locator(".champion").count()),
    "Undo restores both three-star tigers",
  );
  await setGame([...clash, "Qxg6", "d6"]);
  ok(
    (await cell("g6").getAttribute("aria-label")).includes("Champion") &&
      (await page.locator(".champion").count()) === 1,
    "Champion survives the opponent's turn and a restored save",
  );
  await setGame([...clash, "Qxg6", "fxg6"]);
  ok(
    (await cell("g6").getAttribute("data-power")) === "3" &&
      !(await page.locator(".champion").count()) &&
      (await page.locator("#rest img").getAttribute("alt")).includes(
        "Champion",
      ),
    "A new pawn matches the captured Champion's level without taking the trophy",
  );
  await page.locator("#bench").click();
  ok(
    (await page.locator('.lineup img[src="assets/wq-champ.webp"]').count()) ===
      1,
    "The captured Champion keeps gold wings on the bench",
  );
  await snap("champion-bench");
  await button("board");
  await setGame(["e4", "a5", "e5", "d5"]);
  await click("e5");
  await click("d6");
  await turn(6);
  ok(
    (await state()).moves.at(4) === "e5d6" &&
      !(await cell("d5").locator(".badge").count()),
    "En passant removes the adjacent pawn",
  );
  await setGame(["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"]);
  await click("e1");
  await click("g1");
  await turn(8);
  ok(
    (await state()).moves.at(6) === "e1g1" &&
      (await cell("f1").getAttribute("data-desc")).includes("rook"),
    "Castling moves both pieces",
  );
  await setGame(["a4", "h5", "a5", "h4", "a6", "h3", "axb7", "hxg2"]);
  await click("b7");
  await click("a8");
  await snap("promotion");
  ok(
    (await page.locator('.gallery img[src="assets/wn2.webp"]').count()) === 1,
    "Promotion previews the dragon with both upgrades",
  );
  ok(
    (await page.locator(".gallery button").count()) === 4,
    "All four promotion choices",
  );
  await button("promoten");
  await turn(10);
  ok((await state()).moves[8] === "b7a8n", "Underpromotion to dragon");
  await setGame(["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6"]);
  await click("h5");
  await click("f7");
  await page.locator("dialog[open]").waitFor();
  ok(
    (await page.locator("#title").textContent()) === "You win!",
    "Tiger queen delivers checkmate",
  );
  await snap("won");
  await button("board");
  await page.locator("#undo").click();
  await turn(6);
  await setGame(["f3", "e5"], "w", 2);
  await click("g2");
  await click("g4");
  await page.locator("dialog[open]").waitFor({ timeout: 11000 });
  ok(
    (await page.locator("#title").textContent()) === "Computer wins",
    "Hard opponent finds mate",
  );
  await setGame(["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]);
  ok(
    (await page.locator("#title").textContent()) === "It’s a draw!",
    "Repetition survives reload",
  );
  await setGame(["f3", "e5", "g4"], "b");
  await click("d8");
  await click("h4");
  await page.locator("dialog[open]").waitFor();
  ok(
    (await page.locator("#title").textContent()) === "You win!",
    "Playing Black correctly reports a win",
  );
  await setGame(["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"], "b");
  ok(
    (await page.locator("#title").textContent()) === "Computer wins",
    "A saved loss as Black displays correctly",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await setGame([...clash.slice(0, -1), "Qg5", "Qb5"], "b");
  await click("g5");
  await click("b5");
  await page.locator('[data-square="b5"].champion.black').waitFor();
  ok(
    !(await page.locator(".journey").count()) &&
      (await cell("b5").getAttribute("data-power")) === "4",
    "Black earns the Champion trophy in reduced motion",
  );
  await snap("champion-phone");
  await page.setViewportSize({ width: 1200, height: 782 });
  await setGame(["e4", "d5"]);
  await click("e4");
  await click("d5");
  await page.locator("#rest img").waitFor();
  ok(
    (await cell("d5").getAttribute("data-power")) === "1" &&
      !(await page.locator(".journey").count()),
    "Reduced motion skips the walk and preserves power",
  );
  await setGame([]);
  await click("d2");
  await click("d4");
  await page.locator("#undo").click();
  await wait(960);
  ok(
    !(await state()).moves.length,
    "Undo during computer turn cancels late reply",
  );
  await page.addInitScript(() => {
    const old = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) {
      return t.startsWith("webgl") ? null : old.call(this, t, ...a);
    };
  });
  await page.reload();
  await ready();
  ok(
    (await page.locator("#table.flat").count()) === 1,
    "Fallback available without WebGL",
  );
  await snap("fallback");
  await setGame(["f3", "e5", "g4", "Qh4#"]);
  ok(
    (await page.locator("#dance.illustrated img").count()) === 16 &&
      !(await page.locator(".confetti").count()),
    "All sixteen winners appear without motion or WebGL",
  );
  await setGame([]);
  await click("d2");
  await click("d4");
  await turn(2);
  ok((await state()).moves[0] === "d2d4", "Fallback remains playable");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const [line, from, to, art] of [
    [leap, "a1", "a3", "wr3"],
    [clash, "b6", "g6", "wq-champ"],
  ]) {
    await setGame(line);
    await click(from);
    await click(to);
    const selector = 'img[src="assets/' + art + '.webp"]';
    ok(
      (await cell(from).locator(selector).count()) === 1,
      "Illustrated capture animates to " + art,
    );
    await cell(to).locator(selector).waitFor();
    ok(
      (await cell(to).getAttribute("data-power")) ===
        (art === "wr3" ? "3" : "4"),
      "Illustrated landing preserves the upgrade for " + art,
    );
  }
  await setGame(["e4", "d5"]);
  await click("e4");
  await click("d5");
  await page.locator('.moving img[src="assets/wp1.webp"]').waitFor();
  ok(
    (await page.locator('.moving img[src="assets/wp1.webp"]').count()) === 1,
    "Illustrated capture animates into the first evolved portrait",
  );
  await wait(950);
  await snap("walking-fallback");
  await page.locator("#rest img").waitFor();
  ok(
    (await cell("d5").locator('img[src="assets/wp1.webp"]').count()) === 1,
    "Illustrated mode keeps the T. rex crest after landing",
  );
  ok(
    (await cell("d5").getAttribute("data-power")) === "1" &&
      (await page.locator("#total").textContent()) === "1",
    "Illustrated mode lands the captured piece and grows the winner",
  );
  await page.locator("#menu").click();
  // Stub only the destination shell, keeping authenticated app traffic out of this replay.
  await page.route(origin + "/", (r) =>
    r.fulfill({ contentType: "text/html", body: "<title>Portal</title>" }),
  );
  await button("exit");
  await page.waitForURL(origin + "/");
  ok(page.url() === origin + "/", "Exit returns to the Bright Quest root");
  ok(
    await page.evaluate(
      () => localStorage.getItem("existingGame") === "preserve",
    ),
    "Other game data preserved",
  );
  ok(
    !requests.some(([, p]) => p.startsWith("/api/")),
    "No API requests, accounts or learner writes",
  );
  if (live) {
    const paths = [
      "index.html",
      "game.js",
      "match.js",
      "opponent.js",
      "rooms.js",
      "victory.js",
      "score.js",
      "stage.js",
      "creatures.js",
      "style.css",
      ...(await readdir(new URL("beast-chess/assets/", root))).map(
        (s) => "assets/" + s,
      ),
    ];
    const hash = (file, b) =>
      createHash("sha256")
        .update(
          /\.(js|html|css|txt)$/.test(file)
            ? b.toString().replace(/\r\n/g, "\n")
            : b,
        )
        .digest("hex");
    await Promise.all(
      paths.map(async (file) => {
        const r = await fetch(url + file);
        assert.equal(r.status, 200);
        const digest = hash(file, Buffer.from(await r.arrayBuffer()));
        assert.equal(
          digest,
          hash(file, await readFile(new URL("beast-chess/" + file, root))),
          file,
        );
        hashes.push({ file, digest });
      }),
    );
    ok(true, "All game files and media match production");
  }
  assert.deepEqual(errors, []);
  await writeFile(
    new URL("report.json", out),
    JSON.stringify(
      {
        url,
        checks,
        errors,
        hashes,
        productionLearnerWrites: 0,
        at: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  console.log(
    checks.length +
      " checks passed, " +
      hashes.length +
      " live hashes, zero errors or learner writes",
  );
} catch (e) {
  console.error(checks.at(-1), errors);
  if (page) await snap("failure");
  throw e;
} finally {
  await browser.close();
  server?.close();
}
