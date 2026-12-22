import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { startSparkboundQa } from "./serve-sparkbound-qa.mjs";
const require = createRequire(import.meta.url),
  { chromium } = require(
    `${process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || "C:/Users/gupta/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"}/playwright`,
  );
const out = fileURLToPath(new URL("../outputs/skyforge/", import.meta.url));
await mkdir(out, { recursive: true });
const harness = await startSparkboundQa({ port: 0 });
const browser = await chromium.launch({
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
let checks = 0;
const errors = [];
let latest;
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
await context.addCookies([harness.fixture.cookie]);
await context.addInitScript(
  ({ cap, parent }) => {
    sessionStorage.setItem("brightQuestChildCapability", cap);
    sessionStorage.setItem("brightQuestParentCapability", parent);
    localStorage.setItem(
      "bqSkyforgeSettingsV1",
      JSON.stringify({ sound: false, music: false, reduced: true }),
    );
  },
  {
    cap: harness.fixture.childCapability,
    parent: harness.fixture.parentCapability,
  },
);
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("response", async (r) => {
  if (new URL(r.url()).pathname === "/api/skyforge" && r.ok()) {
    try {
      const d = await r.json();
      if (d.state) latest = d.state;
    } catch {}
  }
});
const check = (x, msg) => {
  assert(x, msg);
  checks++;
};
const snap = async (name) => {
  await page.screenshot({ path: out + name + ".png", fullPage: true });
};
const current = () =>
  page.evaluate(async () => {
    const r = await fetch("/api/skyforge", {
      headers: {
        "x-bq-child-capability": sessionStorage.getItem(
          "brightQuestChildCapability",
        ),
      },
    });
    return (await r.json()).state;
  });
async function solve() {
  const s = await current(),
    q = s.currentQuestion;
  await page.locator("#answer").fill(String(q.a * q.b));
  await page.getByRole("button", { name: "Check →", exact: true }).click();
  await page.waitForFunction(() =>
    document
      .querySelector("#saveStatus")
      ?.textContent.startsWith("Campaign synced"),
  );
}
try {
  await page.goto(harness.origin + "/skyforge/");
  await page.getByRole("button", { name: "Begin the expedition" }).waitFor();
  check(
    (await page.locator("h1").innerText()) === "The sky needs\na guardian.",
    "briefing rendered",
  );
  await snap("01-desktop-briefing");
  await page.getByRole("button", { name: "Begin the expedition" }).click();
  await page.locator("#answer").waitFor();
  await page.waitForTimeout(600);
  check(!(await page.locator(".fallback3d").count()), "WebGL started");
  await snap("02-desktop-training");
  check(
    !(await page.locator('input[type="file"]').count()),
    "no upload or camera",
  );
  await page.locator("#answer").fill("123");
  await page.waitForTimeout(100);
  await page.reload();
  await page.waitForFunction(
    () => document.querySelector("#answer")?.value === "123",
  );
  check(true, "typed draft survives reload");
  await page.getByRole("button", { name: "Need a place-value hint?" }).click();
  await page.locator(".coach").waitFor();
  await page.locator("#answer").fill("0");
  await page.getByRole("button", { name: "Check →", exact: true }).click();
  await page.getByText("Not quite yet.", { exact: false }).waitFor();
  check(
    (await current()).attempts.at(-1).correct === false,
    "wrong attempt retained",
  );
  check(!("photo" in (await current()).attempts.at(-1)), "no photo sent");
  await page.route("**/api/skyforge", async (route) => {
    if (route.request().method() === "POST")
      return route.abort("internetdisconnected");
    return route.continue();
  });
  const q = (await current()).currentQuestion;
  await page.locator("#answer").fill(String(q.a * q.b));
  await page.getByRole("button", { name: "Check →", exact: true }).click();
  await page.locator("#retrySave").waitFor();
  await page.unroute("**/api/skyforge");
  await page.reload();
  await page.locator("#retrySave").waitFor();
  await page.locator("#retrySave").click();
  await page.waitForFunction(
    () =>
      document.querySelector(".stage-count")?.textContent ===
      "Power code 2 / 3",
  );
  check((await current()).questionIndex === 1, "lost response safely resumes");
  for (const [name, width, height] of [
    ["phone", 390, 844],
    ["tablet", 834, 1112],
    ["desktop", 1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `${name} no overflow training`,
    );
    await snap(`03-${name}-training`);
  }
  await solve();
  await page.waitForFunction(
    () =>
      document.querySelector(".stage-count")?.textContent ===
      "Power code 3 / 3",
  );
  await solve();
  await page.getByRole("button", { name: "Deploy guardian" }).waitFor();
  await page.waitForTimeout(420);
  await snap("04-desktop-forge");
  await page.getByRole("button", { name: "Rotate guardian" }).click();
  await page.waitForTimeout(300);
  await snap("04-desktop-rotated");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await snap("04-phone-forge");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Remove Pulse cannon core" }).click();
  check(
    await page.getByRole("button", { name: "Deploy guardian" }).isDisabled(),
    "all cores required",
  );
  await page.getByRole("button", { name: "Add Aegis armour core" }).click();
  await page.getByRole("button", { name: "Deploy guardian" }).click();
  await page.locator(".command-deck").waitFor();
  await page.waitForTimeout(650);
  await snap("05-desktop-battle");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  check(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "phone battle no overflow",
  );
  await snap("06-phone-battle");
  await page.reload();
  await page.locator(".command-deck").waitFor();
  check((await current()).phase === "battle", "battle reload preserved");
  let moves = 0;
  while ((await current()).phase === "battle" && moves++ < 30) {
    const s = await current();
    const move =
      s.intent === "charge"
        ? "brace"
        : s.intent === "shield" && s.battle.charge >= 3
          ? "breaker"
          : "strike";
    await page.locator(`[data-move="${move}"]`).click();
    await page.waitForFunction(() =>
      document
        .querySelector("#saveStatus")
        ?.textContent.startsWith("Campaign synced"),
    );
  }
  check((await current()).phase === "won", "first operation playable and won");
  await snap("07-phone-victory");
  await page.getByRole("button", { name: "Next operation" }).click();
  await page.getByRole("button", { name: "Prepare this operation" }).waitFor();
  await page.locator("#journalButton").click();
  await page.locator(".journal-item").first().waitFor();
  check(
    (await page.locator(".journal-item").count()) === 4,
    "journal includes correction and three correct answers",
  );
  check(
    !(await page.locator("[data-photo]").count()),
    "new answers show no photo controls",
  );
  await snap("08-phone-journal");
  await page.locator(".dialog-close").click();
  await page.locator("#settingsButton").click();
  await page.locator('[data-setting="sound"]').check();
  await page.locator('[data-setting="music"]').check();
  await page.locator('[data-setting="reduced"]').uncheck();
  await page.locator(".dialog-close").click();
  check(
    (await page.locator("#soundButton").innerText()) === "Sound on",
    "audio controls functional",
  );
  // Finish remaining campaign through the real local API; domain simulations cover all loadouts.
  await page.evaluate(async () => {
    const cap = sessionStorage.getItem("brightQuestChildCapability"),
      headers = {
        "content-type": "application/json",
        "x-bq-child-capability": cap,
      };
    let d = await (await fetch("/api/skyforge", { headers })).json();
    headers["x-bq-child-id"] = d.profile.id;
    let s = d.state;
    const step = async (action) => {
      const r = await fetch("/api/skyforge", {
        method: "POST",
        headers,
        body: JSON.stringify({
          version: s.version,
          operationId: crypto.randomUUID(),
          action,
        }),
      });
      const x = await r.json();
      if (!r.ok) throw new Error(x.error);
      s = x.state;
    };
    while (s.phase !== "complete") {
      if (s.phase === "briefing") await step({ type: "start" });
      else if (s.phase === "training") {
        const q = s.currentQuestion;
        await step({
          type: "answer",
          questionId: q.id,
          answer: String(q.a * q.b),
        });
      } else if (s.phase === "forge")
        await step({
          type: "deploy",
          kit: { cannon: 1, armour: 1, reactor: 1 },
        });
      else if (s.phase === "battle")
        await step({
          type: "move",
          move:
            s.intent === "charge"
              ? "brace"
              : s.intent === "shield" && s.battle.charge >= 3
                ? "breaker"
                : "strike",
        });
      else if (s.phase === "won") await step({ type: "next" });
      else throw new Error(s.phase);
    }
  });
  await page.reload();
  await page.getByRole("button", { name: "Start a new expedition" }).waitFor();
  check((await current()).victories.length === 12, "full campaign complete");
  await snap("09-phone-finale");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(350);
  await snap("10-desktop-finale");
  await page.goto(
    harness.origin + "/skyforge/?childId=" + harness.fixture.legacyId,
  );
  await page.getByText("Your power-code journal.", { exact: true }).waitFor();
  check(
    (await page.locator(".journal-item").count()) === 37,
    "parent sees all original and corrected answers",
  );
  check(
    (await page.locator(".exit").getAttribute("href")) ===
      "../#parent/evidence",
    "parent header returns to Evidence",
  );
  await page.getByRole("link", { name: "Return to parent dashboard" }).click();
  await page.waitForURL("**/#parent/evidence");
  await page.getByText("Skyforge evidence", { exact: true }).waitFor();
  check(true, "parent review returns to the Evidence page");
  await page.getByText("Skyforge evidence", { exact: true }).click();
  await page.getByRole("link", { name: "Review power codes" }).click();
  await page.getByText("Your power-code journal.", { exact: true }).waitFor();
  check(
    (await page.locator(".journal-item").count()) === 37,
    "parent portal reopens complete Skyforge evidence",
  );
  await page.goto(harness.origin + "/#child/play");
  await page.getByText("Skyforge: Titan Command", { exact: true }).waitFor();
  check(true, "portal Play entry reachable");
  await snap("11-portal-play");
  await page.getByText("Skyforge: Titan Command", { exact: true }).click();
  await page.getByRole("button", { name: "Start a new expedition" }).waitFor();
  check(
    (await current()).victories.length === 12,
    "portal launches the saved campaign",
  );
  await page.locator("#helpButton").click();
  await page.getByRole("heading", { name: "Think. Forge. Command." }).waitFor();
  await page.locator(".dialog-close").click();
  check(!(await page.locator("#dialog").isVisible()), "help opens and closes");
  await page.getByRole("link", { name: "Return to Bright Quest" }).click();
  await page.waitForURL("**/#child/play");
  await page.getByText("Skyforge: Titan Command", { exact: true }).waitFor();
  check(true, "child returns to Play");
  // The deliberate offline POST emits a network console error; no unexpected runtime failures allowed.
  const unexpected = errors.filter(
    (e) =>
      !e.includes("ERR_INTERNET_DISCONNECTED") &&
      !e.includes("net::ERR_FAILED"),
  );
  check(
    unexpected.length === 0,
    `no unexpected browser errors: ${unexpected.join("; ")}`,
  );
  await writeFile(
    out + "browser-qa.json",
    JSON.stringify(
      { checks, errors, viewports: [1440, 834, 390], synthetic: true },
      null,
      2,
    ),
  );
  console.log(
    `Skyforge browser QA passed: ${checks} assertions, desktop/tablet/phone, local full campaign, typed drafts, retry, journal and portal.`,
  );
} catch (e) {
  await snap("FAILURE");
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  await harness.close();
}
