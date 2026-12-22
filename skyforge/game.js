import { SkyWorld } from "./world.js?v=titans-2";
import { SkyAudio } from "./audio.js";
import * as storage from "./storage.js?v=titans-2";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  dialog = $("#dialog"),
  audio = new SkyAudio();
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const fmt = (n) => Number(n).toLocaleString("en-AU");
const readSetting = () => {
  try {
    return JSON.parse(localStorage.getItem("bqSkyforgeSettingsV1") || "{}");
  } catch {
    return {};
  }
};
const settings = {
  sound: true,
  music: true,
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  ...readSetting(),
};
audio.sound = settings.sound;
audio.music = settings.music;
let state,
  profile,
  owner,
  world,
  busy = false,
  pending = null,
  draft = {},
  renderId = 0,
  draftReady = false,
  authenticated = false,
  noticeTimer,
  kit = { cannon: 1, armour: 1, reactor: 1 };
const reviewId = new URL(location.href).searchParams.get("childId");
// Capture the capability for this tab. A later profile switch cannot silently retarget a queued action.
let childCapability = "",
  parentCapability = "";
try {
  childCapability = sessionStorage.getItem("brightQuestChildCapability") || "";
  parentCapability =
    sessionStorage.getItem("brightQuestParentCapability") || "";
} catch {}
function headers() {
  return {
    "content-type": "application/json",
    "x-bq-child-capability": childCapability,
    "x-bq-parent-capability": parentCapability,
    ...(profile ? { "x-bq-child-id": profile.id } : {}),
  };
}
function notify(message) {
  $("#notice").textContent = message;
  $("#notice").hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("#notice").hidden = true), 4800);
}
function status(text) {
  $("#saveStatus").textContent = text;
}
async function api(method = "GET", body) {
  const r = await fetch(
    `/api/skyforge${reviewId ? `?childId=${encodeURIComponent(reviewId)}` : ""}`,
    {
      method,
      headers: headers(),
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
  );
  let data;
  try {
    data = await r.json();
  } catch {
    throw new Error(
      "The uplink did not respond. Your last saved progress is safe.",
    );
  }
  if (!r.ok) {
    const e = new Error(data.error || "The uplink is unavailable.");
    e.code = data.code;
    e.status = r.status;
    throw e;
  }
  return data;
}
function startAudio() {
  audio.start();
  $("#soundButton").textContent = audio.sound ? "Sound on" : "Sound off";
  $("#soundButton").setAttribute("aria-pressed", String(audio.sound));
}
function setBusy(value) {
  busy = value;
  app.querySelectorAll("button,input").forEach((b) => {
    if (value) {
      b.dataset.wasDisabled = b.disabled ? "1" : "0";
      b.disabled = true;
    } else if (b.dataset.wasDisabled !== undefined) {
      b.disabled = b.dataset.wasDisabled === "1";
      delete b.dataset.wasDisabled;
    }
  });
}
async function boot() {
  try {
    const data = await api();
    state = data.state;
    profile = data.profile;
    owner = data.owner;
    authenticated = true;
    pending = await storage.get("pending", owner);
    if (reviewId) {
      renderReview();
      return;
    }
    try {
      world = new SkyWorld($("#world"), {
        reduced: settings.reduced,
        onError: show3DError,
      });
    } catch {
      show3DError(
        "3D could not start on this browser. Try enabling hardware acceleration or opening Chrome. Your saved progress is safe.",
      );
    }
    render();
    if (pending)
      showPending(
        "An earlier action is waiting for confirmation. Retry it safely to continue.",
      );
    else status(`Campaign synced · ${profile.name}`);
  } catch (e) {
    app.innerHTML = `<section class="loading"><p class="eyebrow">BRIGHT QUEST ACCOUNT</p><h1>Meet your guardian.</h1><p>${esc(e.message)}</p><a class="primary" href="../#child/play">Open Bright Quest →</a><p class="form-note">Sign in and select your child profile, then open Skyforge from Play.</p></section>`;
    status("Campaign not loaded");
  }
}
function show3DError(message) {
  let el = $(".fallback3d");
  if (!message) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("div");
    el.className = "fallback3d";
    document.querySelector(".topbar").after(el);
  }
  el.textContent = message;
}
function render() {
  renderId++;
  draftReady = false;
  draft = { answer: "" };
  setBusy(false);
  document.body.dataset.scene =
    state.phase === "briefing" || !world ? "art" : "3d";
  document.body.dataset.phase = state.phase;
  document.body.dataset.region = ["verdant", "frostline", "ember"][
    Math.floor(state.mission / 4)
  ];
  audio.battle = state.phase === "battle";
  app.innerHTML =
    state.phase === "briefing"
      ? briefing()
      : state.phase === "training"
        ? training()
        : state.phase === "forge"
          ? forge()
          : state.phase === "battle"
            ? battle()
            : outcome();
  world?.sync(state, state.phase === "forge" ? kit : state.kit);
  if (world && state.phase !== "briefing" && state.phase !== "battle")
    bindViewer();
  status(`Campaign synced · ${profile.name}`);
  if (state.phase === "training") loadDraft(renderId);
  $("#notice").hidden = true;
}
function briefing() {
  const m = state.missionInfo;
  return `<section class="hero"><div class="hero-copy"><p class="eyebrow">BRIGHT QUEST ORIGINAL · EXPEDITION ${state.expedition}</p><h1>${state.mission === 0 ? "The sky needs<br>a guardian." : esc(m.title) + "."}</h1><p class="description">${state.mission === 0 ? "A broken world. Twelve lost relays. One guardian powered by your thinking. Forge your titan and take command of the skies." : `The ${esc(m.enemy.toLowerCase())} is holding this relay. Solve three power codes, choose your upgrades, then outsmart it in the arena.`}</p><div class="mission-tag"><b>OPERATION ${String(state.mission + 1).padStart(2, "0")}</b><span>${esc(m.region)} · ${m.digitsA}-digit × ${m.digitsB}-digit</span></div><div><button class="primary" data-action="start">${state.mission === 0 ? "Begin the expedition" : "Prepare this operation"} <span>→</span></button></div><p class="hero-footnote">Three power codes per mission. Progress saves automatically.</p></div><div class="campaign-strip" aria-label="Twelve operation campaign">${state.missions.map((m, i) => `<div class="mission-step ${i < state.mission ? "done" : i === state.mission ? "current" : ""}"><strong>${i < state.mission ? "✓" : String(i + 1).padStart(2, "0")}</strong><span>${i % 4 === 0 ? esc(m.region) : m.enemy === "Colossus" ? "BOSS" : "RELAY"}</span></div>`).join("")}</div></section>`;
}
function stageHeader(label, title, right) {
  return `<div class="stage-heading"><div><p class="eyebrow">${esc(label)}</p><h2>${esc(title)}</h2></div><span class="stage-count">${esc(right)}</span></div>`;
}
function bindViewer() {
  const viewer = document.createElement("div");
  viewer.className = "viewport inspect";
  viewer.innerHTML =
    '<button type="button" aria-label="Rotate guardian" class="rotate">⟲ &nbsp; Rotate</button>';
  app.append(viewer);
  let lastX;
  viewer.onpointerdown = (e) => {
    if (e.target !== viewer) return;
    lastX = e.clientX;
    viewer.setPointerCapture(e.pointerId);
  };
  viewer.onpointermove = (e) => {
    if (viewer.hasPointerCapture(e.pointerId)) {
      world.rotate((e.clientX - lastX) * 0.014);
      lastX = e.clientX;
    }
  };
  viewer.querySelector("button").onclick = () => world.rotate(Math.PI / 3);
  world.frameView(viewer);
}
function training() {
  const q = state.currentQuestion;
  return `<section class="work-card" aria-label="Multiplication challenge">
 ${stageHeader("Operation " + String(state.mission + 1).padStart(2, "0") + "  /  " + state.missionInfo.region, "Power up Aegis", `Power code ${state.questionIndex + 1} / 3`)}
 <div class="training-progress" aria-label="${state.questionIndex} of 3 power codes solved">${[0, 1, 2].map((i) => `<span class="${i < state.questionIndex ? "filled" : ""}"></span>`).join("")}</div>
 <div class="equation" aria-label="${q.a} multiplied by ${q.b}">${fmt(q.a)} <span>×</span> ${fmt(q.b)}</div>
 <form id="answerForm"><label class="answer-label" for="answer">Your answer</label>
 <div class="answer-row"><input id="answer" disabled name="answer" type="text" inputmode="numeric" autocomplete="off" maxlength="24" placeholder="Enter answer" aria-describedby="answerFeedback"><button class="primary" type="submit" disabled>Check →</button></div></form>
 <p id="answerFeedback" class="feedback" role="status"></p>
 <button class="hint-button" data-action="hint" ${q.hintUsed ? "disabled" : ""}>${q.hintUsed ? "Place-value hint" : "Need a place-value hint?"}</button>
 ${state.coaching ? `<aside class="coach"><ol>${state.coaching.rows.map((r) => `<li>${esc(r.label)} = ?</li>`).join("")}</ol><p>${esc(state.coaching.tip)}</p></aside>` : ""}
 <p class="wingmate" role="status"><b>PIP</b> ${["Each correct code earns one core. Collect three to equip your guardian.", "First core online! Two more to power your guardian.", "One more core to go. Then you can customise your guardian."][state.questionIndex]}</p>
 </section>`;
}
function forge() {
  const used = kit.cannon + kit.armour + kit.reactor;
  return `<section class="forge-card">
 ${stageHeader("Loadout  /  Aegis MK " + (Math.floor(state.mission / 4) + 1), "Equip your titan", "3 codes solved")}
 <p>Move cores between systems to change your gear.</p><div class="cores">${3 - used} / 3 cores left to assign</div>${[
   ["cannon", "Pulse cannon", "More damage with Strike and Breaker."],
   ["armour", "Aegis armour", "More hull and less incoming damage."],
   ["reactor", "Arc reactor", "More starting charge and stronger repairs."],
 ]
   .map(
     ([id, name, copy]) =>
       `<div class="kit-row"><div class="kit-row-head"><h3>${name}</h3><div class="kit-control"><button data-kit="${id}" data-delta="-1" aria-label="Remove ${name} core" ${!kit[id] ? "disabled" : ""}>−</button><strong>${kit[id]}</strong><button data-kit="${id}" data-delta="1" aria-label="Add ${name} core" ${used >= 3 ? "disabled" : ""}>+</button></div></div><p>${copy}</p></div>`,
   )
   .join(
     "",
   )}<button class="primary" data-action="deploy" ${used !== 3 ? "disabled" : ""}>Deploy guardian →</button><p class="form-note">Enemy: ${esc(state.missionInfo.enemy)}. Watch its next move. A charged blast can overwhelm even heavy armour.</p></section>`;
}
const intents = {
  strike: ["Incoming pulse", "Strike for charge or repair a damaged hull."],
  shield: ["Shield raised", "Use Breaker to pierce the shield."],
  charge: ["Heavy blast charging", "Use Brace to block most of the blast."],
};
function symbol(id) {
  const path = {
    strike: "M2 16 19 3l-2 6 5 1L5 22l3-7z",
    brace: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6z M12 6v12",
    breaker: "M14 2 5 14h6l-1 8 9-13h-6z",
    repair: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  }[id];
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.9"><path d="${path}"/></svg>`;
}
function battle() {
  const b = state.battle,
    [warning, tip] = intents[state.intent];
  return `<section class="arena" aria-label="Tactical battle"><div class="battle-head"><div class="hull-panel"><p class="eyebrow">${esc(profile.name)} · GUARDIAN</p><h3>AEGIS / MARK ${Math.floor(state.mission / 4) + 1}</h3><div class="hull-row"><span class="hull-bar"><i style="width:${(b.hull / b.maxHull) * 100}%"></i></span><span>${b.hull}/${b.maxHull}</span></div></div><div class="battle-title"><h2>${esc(state.missionInfo.title)}</h2><p>OPERATION ${state.mission + 1} / 12 · TURN ${b.turn + 1} · CHARGE ${b.charge}/${b.maxCharge}</p></div><div class="hull-panel enemy"><p class="eyebrow">ROGUE MACHINE</p><h3>${esc(state.missionInfo.enemy.toUpperCase())}</h3><div class="hull-row"><span class="hull-bar"><i style="width:${(b.enemyHull / b.maxEnemy) * 100}%"></i></span><span>${b.enemyHull}/${b.maxEnemy}</span></div></div></div><div class="viewport battle-view"></div><div class="battle-bottom"><div class="intent-banner" role="status"><strong>${warning}</strong><small>${tip}</small></div><div class="command-deck">${[
    ["strike", "Pulse strike", "Attack and gain charge.", "+2 CHARGE", false],
    [
      "brace",
      "Brace",
      "Block most of the hit.",
      "+1 CHARGE",
      state.intent === "charge",
    ],
    [
      "breaker",
      "Shield breaker",
      "Pierce enemy shields.",
      "3 CHARGE",
      state.intent === "shield",
    ],
    [
      "repair",
      "Field repair",
      "Heal before they fire.",
      "2 CHARGE",
      b.hull < b.maxHull * 0.45,
    ],
  ]
    .map(
      ([id, title, copy, cost, rec]) =>
        `<button class="command ${rec ? "recommended" : ""}" data-move="${id}" ${(id === "breaker" && b.charge < 3) || (id === "repair" && (b.charge < 2 || b.hull === b.maxHull)) ? "disabled" : ""}>${symbol(id)}<strong>${title}</strong><small>${copy}</small><span class="cost">${cost}</span></button>`,
    )
    .join(
      "",
    )}</div><p class="battle-log" id="battleLog" role="status">${state.lastEvent?.type === "combat" ? combatText(state.lastEvent) : "Your move, Commander. The enemy acts after you."}</p></div></section>`;
}
function combatText(e) {
  return `${e.damage ? `${e.damage} enemy hull hit. ` : ""}${e.healing ? `${e.healing} hull restored. ` : ""}${e.incoming ? `${e.incoming} damage received.` : "Enemy disabled."}`;
}
function outcome() {
  const won = state.phase !== "lost",
    final = state.phase === "complete";
  return `<section class="outcome"><p class="eyebrow">${final ? "ALL TWELVE RELAYS RESTORED" : won ? "OPERATION COMPLETE" : "REGROUP · YOUR TRAINING IS SAFE"}</p><h1>${final ? "You brought<br>back the dawn." : won ? "Another light<br>in the sky." : "A setback.<br>A new strategy."}</h1><p>${final ? "Twelve relays. Three worlds. A guardian forged by your own thinking. Your power codes are in your journal." : won ? `${esc(state.missionInfo.region)} is one step closer to safety. Your guardian is ready for the next operation.` : "The rogue machine got through your defences. Watch for its heavy blast, Brace at the right moment, and use Breaker when its shield rises."}</p><div class="reward" aria-label="Mission results"><div><strong>${state.questionIndex}/3</strong><small>POWER CODES SOLVED</small></div><div><strong>${state.battle.turn}</strong><small>TACTICAL TURNS</small></div><div><strong>${state.mission + (won ? 1 : 0)}/12</strong><small>RELAYS RESTORED</small></div></div>${won ? `<button class="primary" data-action="${final ? "expedition" : "next"}">${final ? "Start a new expedition" : "Next operation"} →</button>` : `<button class="primary" data-action="retry">Try this battle again →</button><button data-action="refit">Change loadout</button>`}<p class="form-note">${final ? "New power codes. Your previous expeditions and answers stay in the journal." : won ? "Progress saved to your Bright Quest account." : "No need to repeat the maths. Your earned cores are still yours."}</p></section>`;
}
async function loadDraft(epoch) {
  try {
    const key = `${owner}:${state.currentQuestion.id}`;
    const loaded = (await storage.get("drafts", key)) || { answer: "" };
    if (epoch !== renderId) return;
    draft = loaded;
    $("#answer").value = draft.answer || "";
    draftReady = true;
    if (!busy && !pending) {
      app
        .querySelectorAll("#answer,#answerForm button")
        .forEach((el) => (el.disabled = false));
      if (state.lastEvent?.type === "answer" && !state.lastEvent.correct) {
        $("#answer").focus();
        $("#answer").select();
      }
    }
  } catch (e) {
    notify(e.message);
    setBusy(true);
  }
}
async function persistDraft() {
  if (!owner || !state.currentQuestion) return;
  await storage.put("drafts", `${owner}:${state.currentQuestion.id}`, draft);
}
async function send(action, { retry = false } = {}) {
  if (busy || reviewId) return;
  startAudio();
  setBusy(true);
  status("Saving your move…");
  let body;
  try {
    body = retry
      ? pending
      : { version: state.version, operationId: crypto.randomUUID(), action };
    if (!body) throw new Error("No action to retry.");
    if (!retry) {
      await storage.put("pending", owner, body);
      pending = body;
    }
    const data = await api("POST", body);
    await storage.remove("pending", owner);
    pending = null;
    const next = data.state;
    if (next.lastEvent?.type === "combat") {
      if ($("#battleLog")) $("#battleLog").textContent = "Command sent…";
      await world?.action(next.lastEvent, (name) => audio.fx(name));
    }
    state = next;
    if (state.phase === "forge") kit = { cannon: 1, armour: 1, reactor: 1 };
    render();
    if (state.lastEvent?.type === "answer") {
      if (state.lastEvent.correct) {
        audio.fx("correct");
        status(
          state.phase === "forge"
            ? "Campaign synced · All three cores earned!"
            : "Campaign synced · Core earned!",
        );
      } else {
        audio.fx("wrong");
        $("#answerFeedback").textContent =
          "Not quite yet. Check each partial product and your carrying, then try again.";
      }
    }
    if (["won", "complete"].includes(state.phase)) audio.fx("victory");
  } catch (e) {
    setBusy(false);
    status("Save not confirmed — progress retained");
    if (
      e.status === 401 ||
      e.code === "CHILD_CHANGED" ||
      e.code === "CHILD_REQUIRED"
    ) {
      authenticated = false;
      app.innerHTML = `<section class="loading"><h2>Return to your profile.</h2><p>${esc(e.message)}</p><a class="primary" href="../#child/play">Open Bright Quest</a></section>`;
      dialog.close();
    } else if (pending) {
      showPending(e.message, e.status === 409 || e.status === 400);
    } else notify(e.message);
  }
}
function showPending(message, canReload = false) {
  setBusy(true);
  const old = $(".retry-box");
  old?.remove();
  const el = document.createElement("section");
  el.className = "retry-box";
  el.innerHTML = `<strong>Uplink needs attention</strong><p>${esc(message)}</p><button id="retrySave">Retry saved action</button>${canReload ? '<button id="reloadSave">Load latest campaign</button>' : ""}<p class="form-note">Your draft is saved on this device.</p>`;
  app.prepend(el);
  $("#retrySave").onclick = () => {
    setBusy(false);
    send(null, { retry: true });
  };
  if ($("#reloadSave"))
    $("#reloadSave").onclick = async () => {
      try {
        const data = await api();
        if (data.owner !== owner || data.profile.id !== profile.id) {
          authenticated = false;
          app.innerHTML =
            '<section class="loading"><h2>Your profile changed.</h2><a class="primary" href="../#child/play">Return to Bright Quest</a></section>';
          dialog.close();
          return;
        }
        await storage.remove("pending", owner);
        pending = null;
        state = data.state;
        render();
      } catch (e) {
        notify(e.message);
      }
    };
}
app.addEventListener("click", (e) => {
  const action = e.target.closest("[data-action]")?.dataset.action,
    move = e.target.closest("[data-move]")?.dataset.move,
    k = e.target.closest("[data-kit]");
  if (busy || !authenticated) return;
  if (k) {
    kit[k.dataset.kit] += Number(k.dataset.delta);
    audio.fx("click");
    render();
    return;
  }
  if (move) {
    send({ type: "move", move });
    return;
  }
  if (action)
    send(action === "deploy" ? { type: action, kit } : { type: action });
});
app.addEventListener("input", async (e) => {
  if (e.target.id === "answer") {
    draft.answer = e.target.value;
    try {
      await persistDraft();
    } catch (error) {
      notify(error.message);
    }
  }
});
app.addEventListener("submit", async (e) => {
  if (e.target.id !== "answerForm") return;
  e.preventDefault();
  if (busy || !draftReady) return;
  const answer = $("#answer").value.trim();
  if (!/^\d[\d ,]*$/.test(answer)) {
    $("#answerFeedback").textContent = "Enter a whole number, using digits.";
    return;
  }
  try {
    draft.answer = answer;
    await persistDraft();
    await send({
      type: "answer",
      questionId: state.currentQuestion.id,
      answer,
      attemptId: crypto.randomUUID(),
    });
  } catch (error) {
    notify(error.message);
  }
});
function showDialog(html) {
  $("#dialogBody").innerHTML = html;
  dialog.showModal();
}
$(".dialog-close").onclick = () => dialog.close();
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
});
$("#helpButton").onclick = () =>
  showDialog(
    `<p class="eyebrow">COMMANDER’S FIELD GUIDE</p><h2>Think. Forge. Command.</h2><ol><li><strong>Power up.</strong> Type your answer to each of three multiplication questions to earn cores. No timer. Hints break the problem into place values.</li><li><strong>Build your guardian.</strong> Allocate three cores to cannon, armour or reactor. Each choice changes the equipment and battle stats.</li><li><strong>Read the enemy.</strong> Strike gains charge. Breaker pierces a raised shield. Brace against a heavy blast. Repair when you have charge and damaged hull.</li><li><strong>Restore the skies.</strong> Win to unlock the next relay. If you lose, retry or change equipment; your maths stays complete.</li></ol><p>Questions progress from 2-digit × 2-digit to 4-digit × 3-digit. Your answers and progress sync to Bright Quest.</p>`,
  );
function applySettings() {
  audio.sound = settings.sound;
  audio.music = settings.music;
  if (world) world.reduced = settings.reduced;
  try {
    localStorage.setItem("bqSkyforgeSettingsV1", JSON.stringify(settings));
  } catch {}
  $("#soundButton").textContent = settings.sound ? "Sound on" : "Sound off";
  $("#soundButton").setAttribute("aria-pressed", String(settings.sound));
}
$("#soundButton").onclick = () => {
  if (!audio.ctx) {
    settings.sound = true;
    settings.music = true;
  } else {
    settings.sound = !settings.sound;
    settings.music = settings.sound;
  }
  applySettings();
  startAudio();
};
$("#settingsButton").onclick = () => {
  showDialog(
    `<p class="eyebrow">YOUR FLIGHT DECK</p><h2>Sound & motion</h2>${[
      ["sound", "Battle sound effects"],
      ["music", "Original music"],
      ["reduced", "Reduce motion"],
    ]
      .map(
        ([key, label]) =>
          `<label class="setting">${label}<input type="checkbox" data-setting="${key}" ${settings[key] ? "checked" : ""}></label>`,
      )
      .join(
        "",
      )}<p>Audio begins after you press a game control. Music and effects can be switched off separately. Reduced motion keeps tactical cues visible.</p>`,
  );
  dialog.querySelectorAll("[data-setting]").forEach(
    (input) =>
      (input.onchange = () => {
        settings[input.dataset.setting] = input.checked;
        applySettings();
        startAudio();
      }),
  );
};
function journalHTML() {
  return `<p class="eyebrow">${esc(profile.name)} · TRAINING LOG</p><h2>Your power-code journal.</h2><p>${state.attempts.filter((a) => a.correct).length} correct power codes · ${state.victories.length} relays restored. All attempts, corrections and hint use are retained.</p>${
    state.attempts.length
      ? state.attempts
          .slice()
          .reverse()
          .map(
            (a) =>
              `<article class="journal-item"><strong>${fmt(a.a)} × ${fmt(a.b)} = ${fmt(a.answer)} ${a.correct ? "✓" : "· Try again"}</strong><span>Expedition ${a.expedition} · Operation ${a.mission + 1} · ${a.hintUsed ? "Place-value hint used" : "No hint used"}</span>${a.photo?.hash ? `<br><button data-photo="${esc(a.photo.hash)}">View saved working</button>` : ""}</article>`,
          )
          .join("")
      : "<p>Your first power code will appear here.</p>"
  }`;
}
async function ensureOwner() {
  try {
    const data = await api();
    if (data.owner !== owner || data.profile.id !== profile.id) {
      const e = new Error("Your profile changed. Return to Bright Quest.");
      e.status = 403;
      throw e;
    }
    return true;
  } catch (e) {
    if ([401, 403, 409].includes(e.status)) {
      authenticated = false;
      dialog.close();
      app.innerHTML =
        '<section class="loading"><h2>Return to your profile.</h2><a class="primary" href="../#child/play">Open Bright Quest</a></section>';
    }
    notify(e.message);
    return false;
  }
}
function wirePhotos(root) {
  root.querySelectorAll("[data-photo]").forEach(
    (button) =>
      (button.onclick = async () => {
        if (!(await ensureOwner())) return;
        try {
          const blob = await storage.get(
            "photos",
            `${owner}:${button.dataset.photo}`,
          );
          if (!blob) {
            notify(
              "This photo is not on this browser. Open the journal on the device where it was taken.",
            );
            return;
          }
          const url = URL.createObjectURL(blob);
          showDialog(
            `<p class="eyebrow">PAPER WORKING · NOT AUTOMATICALLY MARKED</p><h2>Your recorded working.</h2><img class="photo-full" src="${url}" alt="Photo of paper multiplication working"><p>Saved on this device. The typed answer was checked separately.</p>`,
          );
          dialog.addEventListener("close", () => URL.revokeObjectURL(url), {
            once: true,
          });
        } catch (e) {
          notify(e.message);
        }
      }),
  );
}
$("#journalButton").onclick = async () => {
  if (!authenticated || !state) {
    notify("Select your Bright Quest profile first.");
    return;
  }
  if (!(await ensureOwner())) return;
  showDialog(journalHTML());
  wirePhotos(dialog);
};
function renderReview() {
  document.body.dataset.scene = "art";
  $(".exit").href = "../#parent/evidence";
  app.innerHTML = `<section class="review-wrap">${journalHTML()}<a class="primary" href="../#parent/evidence">Return to parent dashboard</a></section>`;
  wirePhotos(app);
  status(`Parent review · ${profile.name}`);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) audio.suspend();
  else {
    audio.resume();
    if (authenticated && dialog.open) ensureOwner();
  }
});
window.addEventListener("pagehide", () => audio.suspend());
boot();
