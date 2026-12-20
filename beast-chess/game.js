import { Chess } from "./assets/chess.js";
import {
  square,
  index,
  roles,
  names,
  icons,
  result,
  restore,
  save,
  rewind,
  takeTurn,
  levels,
  captureSquare,
  castleRook,
  captureRecord,
  powerAfter,
  energy,
  growth,
  portraitPath as img,
  form,
} from "./match.js";
const $ = (id) => document.getElementById(id);
let match = restore(),
  stage,
  chosen = null,
  options = [],
  hint = null,
  busy = false,
  drag = null,
  worker = null,
  timer,
  turn = 0;
let last = match.game.history({ verbose: true }).at(-1),
  record,
  outcome = result(match.game, match.side);
const board = $("board"),
  panel = $("panel"),
  details = $("details"),
  media = matchMedia("(prefers-reduced-motion: reduce)");
const audio = (await import("./score.js")).score(match),
  cells = [];
const enemy = () => (match.side === "w" ? "b" : "w");
const team = (side) => (side === "w" ? "White" : "Black");
const isOurs = () => match.side === match.game.turn();
const traits = {
  p: ["Flame crest", "Ice horns", "Jewel spikes"],
  n: ["Sun horns", "Ice wings", "Crystal crown"],
  r: ["Neck spikes", "Ice plates", "Jewel collar"],
  b: ["Golden plumes", "Ice armour", "Crystal crest"],
  q: ["Spiked mane", "Ice fangs", "Jewel tiara"],
  k: ["Gold guards", "Ice tusks", "Royal gems"],
};
const trait = (type, wins, champion) =>
  champion ? "Champion · Gold wings" : traits[type][form(wins) - 1];
function pieceImage(color, type, square) {
  return img(
    color,
    type,
    record.power.get(square),
    record.champions.has(square),
  );
}
function kingPortrait(color) {
  const king = match.game
    .board()
    .flat()
    .find((p) => p?.type === "k" && p.color === color);
  return pieceImage(color, "k", king?.square);
}
const say = (message) => {
  $("announce").textContent = message;
};
let toastTimer;
function toast(message, ms = 2600) {
  clearTimeout(toastTimer);
  $("message").textContent = message;
  $("message").hidden = false;
  toastTimer = setTimeout(() => ($("message").hidden = true), ms);
}
function pickCell(s) {
  return cells[index(s, match.side)];
}
function pieceAt(i) {
  return match.game.get(square(i, match.side));
}
function current(s) {
  return match.game.get(s);
}
function icon(button, name, label) {
  button.querySelector("use").setAttribute("href", "#i-" + name);
  button.title = label;
  button.setAttribute("aria-label", label);
}
function soundState() {
  const enabled = match.effects || match.music;
  icon(
    $("sound"),
    enabled ? "sound" : "mute",
    enabled ? "Mute sound" : "Turn sound on",
  );
  audio.sync();
}
function fullState() {
  $("full").hidden = !document.fullscreenEnabled;
  if ($("full").hidden) $("full").style.display = "none";
  icon(
    $("full"),
    "full",
    document.fullscreenElement ? "Leave full screen" : "Full screen",
  );
}
document.addEventListener("fullscreenchange", fullState);
fullState();
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("Full screen is unavailable here.");
  }
};
document.addEventListener("pointerdown", audio.wake, { passive: true });
document.addEventListener("keydown", audio.wake);
$("sound").onclick = () => {
  match.music = match.effects = !(match.music || match.effects);
  soundState();
  audio.sound("change");
  save(match);
};
soundState();
for (let i = 0; i < 64; i++) {
  const cell = document.createElement("button");
  cell.className = "cell";
  cell.dataset.i = i;
  cell.tabIndex = i === 52 ? 0 : -1;
  cell.onclick = (ev) => {
    if (ev.detail === 0) tap(cell.dataset.square);
  };
  cell.onkeydown = (ev) => {
    const offset = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[
      ev.key
    ];
    if (!offset) return;
    ev.preventDefault();
    let n = i + offset;
    if (n < 0 || n >= 64 || Math.abs((n % 8) - (i % 8)) > 1) return;
    focus(n);
    cells[n].focus({ preventScroll: true });
  };
  board.append(cell);
  cells.push(cell);
}
function focus(i) {
  cells.forEach((cell, n) => (cell.tabIndex = i === n ? 0 : -1));
}
const bench = $("bench"),
  rest = $("rest");
function portrait(piece) {
  const node = document.createElement("img");
  node.src = img(piece.color, piece.type, piece.power, piece.champion);
  node.alt =
    team(piece.color) +
    " " +
    names[piece.type] +
    (piece.power ? ", " + trait(piece.type, piece.power, piece.champion) : "");
  node.draggable = false;
  return node;
}
function renderBench(arriving = false, landed = false) {
  const count = record.bench.length,
    latest = record.bench.at(-1);
  bench.hidden = !count && !arriving;
  bench.disabled = arriving;
  bench.classList.toggle("arriving", arriving);
  bench.classList.toggle("landed", landed);
  $("total").textContent = count || "";
  bench.setAttribute("aria-label", "See all captured creatures, " + count);
  if (arriving || !count) rest.replaceChildren();
  else rest.replaceChildren(portrait(latest));
}
bench.onclick = () => {
  if (busy || !record.bench.length) return;
  dialog("On the bench", "");
  for (const color of [enemy(), match.side]) {
    const teamPieces = record.bench.filter((p) => p.color === color);
    if (!teamPieces.length) continue;
    const label = document.createElement("h2");
    label.textContent = team(color) + " · " + teamPieces.length;
    const lineup = document.createElement("div");
    lineup.className = "lineup";
    lineup.append(...teamPieces.map(portrait));
    details.append(label, lineup);
  }
  details.insertAdjacentHTML(
    "beforeend",
    button("board", "Back to board", "primary"),
  );
};
function renderBoard(landed = false) {
  const game = match.game;
  record = captureRecord(game.history({ verbose: true }));
  renderBench(false, landed);
  if (stage) stage.set(game, match.side, record);
  $("files").innerHTML = Array.from(
    { length: 8 },
    (_, i) => "<span>" + square(i, match.side)[0] + "</span>",
  ).join("");
  $("ranks").innerHTML = Array.from(
    { length: 8 },
    (_, i) => "<span>" + square(i * 8, match.side)[1] + "</span>",
  ).join("");
  for (let i = 0; i < 64; i++) {
    const cell = cells[i],
      sq = square(i, match.side),
      p = game.get(sq);
    cell.dataset.square = sq;
    const wins = record.power.get(sq) || 0;
    const champion = record.champions.has(sq);
    if (wins) {
      cell.dataset.power = wins;
      cell.style.setProperty("--scale", growth(wins));
      cell.style.setProperty("--energy", energy(wins, champion));
    } else {
      delete cell.dataset.power;
      cell.style.removeProperty("--scale");
      cell.style.removeProperty("--energy");
    }
    cell.className =
      "cell" +
      (((i % 8) + Math.floor(i / 8)) % 2 ? " dark" : "") +
      (p?.color === "b" ? " black" : "") +
      (champion ? " champion" : "");
    cell.innerHTML = p
      ? (!stage
          ? '<img src="' +
            img(p.color, p.type, wins, champion) +
            '" alt="" draggable="false">'
          : "") +
        '<span class="badge" aria-hidden="true">' +
        icons[p.type] +
        "</span>" +
        (wins
          ? '<span class="power" aria-hidden="true">' + wins + "</span>"
          : "")
      : "";
    const description = p
      ? team(p.color) + " " + names[p.type] + " · " + roles[p.type]
      : "Empty";
    cell.dataset.desc =
      description +
      " " +
      sq +
      (wins ? ", power " + wins + ", " + trait(p.type, wins, champion) : "");
  }
  for (const [id, c] of [
    ["human", match.side],
    ["rival", enemy()],
  ]) {
    $(id).querySelector("img").src = kingPortrait(c);
  }
  update();
}
function update() {
  const marks = {},
    game = match.game,
    check = game.isCheck(),
    player = isOurs();
  function mark(s, cls, color, opacity) {
    pickCell(s).classList.add(cls);
    marks[s] = [color, opacity];
  }
  for (const cell of cells) {
    cell.classList.remove(
      "target",
      "capture",
      "last",
      "check",
      "picked",
      "suggest",
    );
    cell.setAttribute("aria-label", cell.dataset.desc);
    cell.setAttribute("aria-pressed", "false");
  }
  if (last && !chosen)
    for (const s of [last.from, last.to]) mark(s, "last", "#6efffa", 0.26);
  if (chosen) {
    mark(chosen, "picked", "#ffe303", 0.52);
    pickCell(chosen).setAttribute("aria-pressed", "true");
    for (const move of options) {
      mark(
        move.to,
        move.captured ? "capture" : "target",
        move.captured ? "#ff6e42" : "#93ff63",
        0.28,
      );
      const cell = pickCell(move.to);
      cell.setAttribute(
        "aria-label",
        (move.captured ? "Capture " : "Move to ") + cell.dataset.desc,
      );
    }
  }
  if (hint) mark(hint.to, "suggest", "#ffdc20", 0.53);
  if (check) {
    const king = game
      .board()
      .flat()
      .find((p) => p?.type === "k" && p.color === game.turn());
    mark(king.square, "check", "#ff3a4b", 0.68);
  }
  stage?.highlight(marks, chosen, outcome?.winner, media.matches);
  for (const [id, active] of [
    ["human", player],
    ["rival", !player],
  ]) {
    const el = $(id),
      mine = id === "human";
    el.classList.toggle(
      "turn",
      outcome ? outcome.winner === (mine ? match.side : enemy()) : active,
    );
    el.classList.toggle("danger", active && check);
    el.querySelector("small").textContent = outcome
      ? outcome.winner
        ? el.classList.contains("turn")
          ? "Winner"
          : "Checkmate"
        : "Draw"
      : active && check
        ? "Check!"
        : mine
          ? active
            ? "Your turn"
            : team(match.side)
          : active
            ? "Thinking…"
            : levels[match.level];
  }
  $("undo").disabled = match.moves.length <= (match.side === "w" ? 0 : 1);
  $("hint").disabled = busy || !player || !!outcome || !!worker;
}
function resetChoice() {
  chosen = null;
  options = [];
  hint = null;
  $("message").hidden = true;
}
function select(s, explain = true) {
  resetChoice();
  chosen = s;
  options = match.game.moves({ square: s, verbose: true });
  const piece = current(s);
  if (explain) {
    audio.sound("pick");
    const wins = record.power.get(s);
    const label =
      names[piece.type] +
      " · " +
      roles[piece.type] +
      (wins ? " · ★" + wins : "") +
      (record.champions.has(s) ? " Champion" : "");
    if (!options.length)
      toast(
        match.game.isCheck()
          ? "Protect your king!"
          : "No moves for this " + roles[piece.type] + ".",
      );
    else toast(label, 1600);
  }
  say(
    names[piece.type] +
      ", " +
      roles[piece.type] +
      ". " +
      [...new Set(options.map((m) => m.to))].join(", "),
  );
  update();
}
function tap(s) {
  if (busy || worker || outcome || !isOurs() || panel.open) return;
  if (s === chosen) {
    resetChoice();
    update();
    return;
  }
  if (current(s)?.color === match.side) {
    select(s);
    return;
  }
  const legal = options.filter((m) => m.to === s);
  if (legal.length > 1) return promote(legal);
  if (legal.length) return play(legal[0]);
  if (chosen) toast("Choose a highlighted square.");
  else toast("Pick a " + team(match.side).toLowerCase() + " piece.");
}
board.addEventListener("pointerdown", (ev) => {
  if (
    ev.button !== 0 ||
    busy ||
    worker ||
    !isOurs() ||
    outcome ||
    panel.open ||
    drag
  )
    return;
  const cell = ev.target.closest(".cell");
  if (!cell) return;
  focus(Number(cell.dataset.i));
  drag = {
    id: ev.pointerId,
    from: cell.dataset.square,
    x: ev.clientX,
    y: ev.clientY,
    valid: current(cell.dataset.square)?.color === match.side,
  };
  board.setPointerCapture(ev.pointerId);
});
board.addEventListener("pointermove", (ev) => {
  if (!drag?.valid || drag.id !== ev.pointerId) return;
  if (!drag.ghost && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 7) {
    select(drag.from, false);
    const p = current(chosen),
      ghost = document.createElement("img");
    ghost.className = "ghost";
    ghost.src = pieceImage(p.color, p.type, chosen);
    ghost.alt = "";
    ghost.width = cells[0].clientWidth * 1.2;
    document.body.append(ghost);
    drag.ghost = ghost;
  }
  if (drag.ghost) {
    drag.ghost.style.left = ev.clientX + "px";
    drag.ghost.style.top = ev.clientY + "px";
  }
});
function endDrag() {
  drag?.ghost?.remove();
  drag = null;
}
board.addEventListener("pointerup", (ev) => {
  if (!drag || drag.id !== ev.pointerId) return;
  const end = document
    .elementFromPoint(ev.clientX, ev.clientY)
    ?.closest(".cell")?.dataset.square;
  const start = drag;
  endDrag();
  if (!end || (start.ghost && end === start.from)) return;
  tap(end);
});
board.onpointercancel = endDrag;
board.onlostpointercapture = endDrag;
window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !panel.open) {
    endDrag();
    resetChoice();
    update();
  }
});
function invalidate() {
  audio.cancelMove();
  turn++;
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
  busy = false;
  endDrag();
  resetChoice();
}
function play(move) {
  if (busy || outcome) return;
  const m = takeTurn(match, move);
  save(match);
  busy = true;
  const next = powerAfter(record, m);
  const wins = next.power;
  const crowned = next.champion && !record.champions.has(m.from);
  const jumped = wins > (record.power.get(m.from) || 0) + 1;
  if (m.captured) renderBench(true);
  resetChoice();
  last = m;
  const length = media.matches
    ? 90
    : m.captured
      ? 2250
      : m.piece === "n"
        ? 760
        : m.flags.includes("b")
          ? 680
          : 515;
  for (const cell of cells)
    cell.classList.remove(
      "picked",
      "last",
      "suggest",
      "target",
      "capture",
      "check",
    );
  stage?.highlight({}, null, null, media.matches);
  stage?.play(m, length, rest, next);
  const hidden = [
    m.from,
    m.to,
    captureSquare(m),
    ...(castleRook(m) || []),
  ].filter(Boolean);
  for (const s of hidden) {
    for (const el of pickCell(s).querySelectorAll(".badge, .power"))
      el.hidden = true;
  }
  if (!stage) animateFallback(m, length, next);
  audio.sound("move", m, length, crowned);
  $("undo").disabled = match.moves.length <= (match.side === "w" ? 0 : 1);
  $("hint").disabled = true;
  const message =
    names[m.piece] +
    (m.captured
      ? " takes " + names[m.captured] + " · ★" + wins
      : " to " + m.to);
  say(message);
  timer = setTimeout(() => {
    outcome = result(match.game, match.side);
    busy = false;
    renderBoard(!!m.captured);
    const award = crowned
      ? "Champion! Gold wings!"
      : jumped
        ? "Straight to ★" + wins + "!"
        : m.captured && wins <= 3
          ? "★" + wins + " " + trait(m.promotion || m.piece, wins) + "!"
          : "";
    if (award) say(message + ". " + award);
    if (m.captured) toast(award || message, 1900);
    if (outcome) {
      audio.sound(outcome.winner === match.side ? "win" : "finish");
      toast(crowned || jumped ? award : outcome.title, 1250);
      timer = setTimeout(
        () => {
          if (!panel.open && outcome) finish();
        },
        media.matches ? 0 : 1050,
      );
      return;
    }
    if (match.game.isCheck()) {
      audio.sound("check");
      toast(
        crowned || jumped
          ? award + " Check!"
          : isOurs()
            ? "Check! Protect your king."
            : "Check!",
        2200,
      );
    }
    // Give the child time to see a rare reward before the reply clears it.
    if (!isOurs() && !panel.open)
      computer(false, crowned || jumped ? 1800 : 610);
  }, length);
}
function animateFallback(m, time, next) {
  if (media.matches) return;
  if (m.captured) {
    const origin = pickCell(m.from),
      victim = pickCell(captureSquare(m));
    const a = origin.getBoundingClientRect(),
      b = pickCell(m.to).getBoundingClientRect();
    const at = victim.querySelector("img").getBoundingClientRect();
    const target = rest.getBoundingClientRect();
    const x = b.left - a.left,
      y = b.top - a.top;
    const dx = target.left + target.width / 2 - at.left - at.width / 2;
    const dy = target.top + target.height / 2 - at.top - at.height / 2;
    const size = target.width / at.width;
    const tools = $("tools").getBoundingClientRect();
    const above =
      tools.left > window.innerWidth / 2 && target.bottom < tools.top;
    const viaX = above
      ? tools.left - at.width * 0.75 - at.left - at.width * 0.5
      : dx * 0.81;
    const viaY = above
      ? tools.top - at.height * 0.35 - at.top - at.height * 0.5
      : dy * 0.78;
    const pose = (offset, x, y, scale, degrees = 0) => ({
      offset,
      transform: `translate(${x}px,${y}px) rotate(${degrees}deg) scale(${scale})`,
    });
    origin.classList.add("moving");
    victim.classList.add("departing");
    const boost = growth(next.power) / growth(record.power.get(m.from) || 0);
    // Keep the old art until contact, then grow the new form in place.
    // Both images leave the DOM together on undo, restart or move completion.
    const oldForm = origin.querySelector("img");
    const newForm = oldForm.cloneNode();
    newForm.src = img(m.color, m.piece, next.power, next.champion);
    newForm.style.filter =
      "drop-shadow(0 0 0.45cqw " + energy(next.power, next.champion) + ")";
    origin.append(newForm);
    const strike = [
      pose(0, 0, 0, 1),
      pose(0.08, -0.05 * x, -0.05 * y, 0.91, -12),
      pose(0.19, 0.58 * x, 0.58 * y - a.height * 0.32, 1.19, 11),
      pose(0.29, x, y, 1.06),
      pose(0.42, x, y, 1),
      pose(0.55, x, y - a.height * 0.26, boost * 1.24, -6),
      pose(0.69, x, y, boost),
      pose(1, x, y, boost),
    ];
    for (const sprite of [oldForm, newForm])
      sprite.animate(strike, { duration: time, fill: "forwards" });
    const reveal = [
      { opacity: 0, offset: 0.34 },
      { opacity: 1, offset: 0.51 },
    ];
    newForm.animate(reveal, { duration: time, fill: "both" });
    oldForm.animate(
      reveal.map((f) => ({ ...f, opacity: 1 - f.opacity })),
      { duration: time, fill: "both" },
    );
    const walk = [
      pose(0, 0, 0, 1),
      pose(0.23, 0, 0, 1),
      pose(0.31, a.width * 0.4, -a.height * 0.38, 1, -20),
    ];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10,
        hop = i % 2;
      walk.push(
        pose(
          0.38 + 0.41 * u,
          a.width * 0.44 * (1 - u) + viaX * u,
          viaY * u - hop * a.height * 0.18,
          1 + (size - 1) * u * 0.55,
          hop ? 10 : -9,
        ),
      );
    }
    walk.push(
      pose(
        0.87,
        viaX * 0.4 + dx * 0.6,
        viaY * 0.4 + dy * 0.6 - a.height * 0.24,
        size,
        -9,
      ),
      pose(0.96, dx, dy, size),
      pose(1, dx, dy, size),
    );
    victim
      .querySelector("img")
      .animate(walk, { duration: time, fill: "forwards" });
    return;
  }
  const paths = [[m.from, m.to], castleRook(m)].filter(Boolean);
  for (const [from, to] of paths) {
    const a = pickCell(from),
      b = pickCell(to),
      r = a.getBoundingClientRect(),
      d = b.getBoundingClientRect();
    a.querySelector("img")?.animate(
      [
        { transform: "none" },
        {
          transform:
            "translate(" +
            (d.left - r.left) * 0.5 +
            "px," +
            ((d.top - r.top) * 0.5 - r.height * 0.32) +
            "px)",
        },
        {
          transform:
            "translate(" + (d.left - r.left) + "px," + (d.top - r.top) + "px)",
        },
      ],
      { duration: time, easing: "ease-in-out" },
    );
  }
}
function computer(isHint = false, replyDelay = 610) {
  if (outcome || worker || busy || isHint !== isOurs() || panel.open) return;
  const rev = turn,
    fen = match.game.fen(),
    start = performance.now();
  let settled = false;
  function respond(move) {
    if (settled || rev !== turn) return;
    settled = true;
    clearTimeout(timer);
    const legal = match.game.moves({ verbose: true });
    const m =
      legal.find(
        (v) =>
          v.from === move?.from &&
          v.to === move?.to &&
          v.promotion === move?.promotion,
      ) || legal[0];
    timer = setTimeout(
      () => {
        if (rev !== turn) return;
        worker?.terminate();
        worker = null;
        if (panel.open) return;
        if (isHint) {
          select(m.from, false);
          hint = m;
          update();
          toast(names[m.piece] + " to " + m.to, 3500);
          audio.sound("hint");
        } else play(m);
      },
      Math.max(0, (isHint ? 0 : replyDelay) - (performance.now() - start)),
    );
  }
  try {
    worker = new Worker(new URL("./opponent.js", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e) => respond(e.data);
    worker.onerror = (ev) => {
      ev.preventDefault();
      respond(null);
    };
    worker.postMessage({ fen, level: isHint ? 2 : match.level });
    timer = setTimeout(() => respond(null), 4500);
  } catch {
    respond(null);
  }
  update();
}
$("hint").onclick = () => {
  resetChoice();
  computer(true);
};
$("undo").onclick = () => {
  if ($("undo").disabled) return;
  invalidate();
  rewind(match);
  save(match);
  outcome = null;
  last = match.game.history({ verbose: true }).at(-1);
  renderBoard();
  audio.sound("undo");
  toast("Move undone", 1000);
};

function dialog(title, html) {
  $("title").textContent = title;
  details.innerHTML = html;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  $("close").focus();
}
function button(id, label, cls = "") {
  return (
    '<button class="' + cls + '" data-cmd="' + id + '">' + label + "</button>"
  );
}
function group(title, id, labels, idx) {
  return (
    "<h2>" +
    title +
    '</h2><div class="options">' +
    labels
      .map(
        (t, i) =>
          '<button data-cmd="' +
          id +
          i +
          '" aria-pressed="' +
          (idx === i) +
          '">' +
          t +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function menu() {
  dialog(
    "Game menu",
    button("resume", outcome ? "See result" : "Keep playing", "primary") +
      group("Computer level", "level", levels, match.level) +
      '<div class="options">' +
      button("music", "Music " + (match.music ? "on" : "off")) +
      button("effects", "Sounds " + (match.effects ? "on" : "off")) +
      "</div>" +
      button("team", "Meet the beasts") +
      button("new", "New game") +
      '<div class="options">' +
      button("share", "Share game", "plain") +
      button("exit", "Exit game", "plain") +
      "</div>",
  );
}
function teamList(color = match.side, preview = 0) {
  const champion = preview === 4;
  const stars = form(preview);
  dialog(
    "Meet the beasts",
    "<p>Each capture earns a star. Beat a stronger beast to jump to its level. When both have 3 or more stars, the winner grows gold wings!</p>" +
      '<div class="options forms" role="group" aria-label="Preview upgrades">' +
      ["Start", "★1", "★2", "★3", "Champ"]
        .map(
          (label, n) =>
            '<button data-cmd="look' +
            color +
            n +
            '" aria-pressed="' +
            (n === preview) +
            '">' +
            label +
            "</button>",
        )
        .join("") +
      "</div>" +
      Object.keys(names)
        .map(
          (t) =>
            '<div class="pair"><img src="' +
            img(color, t, stars, champion) +
            '" alt=""><div><b>' +
            icons[t] +
            " " +
            names[t] +
            "</b><p>" +
            roles[t] +
            (champion ? " · Champion" : stars ? " · " + trait(t, stars) : "") +
            "</p></div></div>",
        )
        .join("") +
      '<div class="options">' +
      button("menu", "Back to menu") +
      button(
        "look" + (color === "w" ? "b" : "w") + preview,
        "See " + team(color === "w" ? "b" : "w"),
      ) +
      "</div>",
  );
}
function promote(moves) {
  const next = powerAfter(record, moves[0]);
  dialog(
    "Pick your new piece",
    '<div class="gallery">' +
      moves
        .map((m) =>
          button(
            "promote" + m.promotion,
            '<img alt="" src="' +
              img(match.side, m.promotion, next.power, next.champion) +
              '">' +
              names[m.promotion] +
              " · " +
              roles[m.promotion],
          ),
        )
        .join("") +
      "</div>",
  );
}
function finish() {
  $("message").hidden = true;
  const pic = outcome.winner || match.side;
  dialog(
    outcome.title,
    '<img class="winner" alt="" src="' +
      kingPortrait(pic) +
      '"><p>' +
      outcome.text +
      "</p>" +
      button("new", "Play again", "primary") +
      button("board", "See board"),
  );
}
function start(side) {
  invalidate();
  match.side = side;
  match.game = new Chess();
  match.moves = [];
  last = null;
  outcome = null;
  save(match);
  renderBoard();
  focus(52);
  panel.close();
  audio.sound("change");
}
function newGame() {
  dialog(
    "New game",
    (match.moves.length && !outcome
      ? "<p>This will replace your current match.</p>"
      : "") +
      group("Computer level", "newlevel", levels, match.level) +
      '<h2>Choose your team</h2><div class="gallery">' +
      ["w", "b"]
        .map((c) =>
          button(
            "start" + c,
            '<img alt="" src="' + img(c, "k") + '">Play ' + team(c),
          ),
        )
        .join("") +
      "</div>" +
      button("menu", "Back", "plain"),
  );
}
details.onclick = async (ev) => {
  const cmd = ev.target.closest("button")?.dataset.cmd;
  if (!cmd) return;
  if (cmd === "resume") return outcome ? finish() : panel.close();
  if (cmd === "board") return panel.close();
  if (cmd === "new") return newGame();
  if (cmd.startsWith("start")) return start(cmd.at(-1));
  if (cmd.startsWith("promote")) {
    const m = options.find((m) => m.promotion === cmd.at(-1));
    panel.close();
    if (m) play(m);
    return;
  }
  if (cmd === "team") return teamList();
  if (cmd.startsWith("look")) {
    teamList(cmd.at(-2), Number(cmd.at(-1)));
    details
      .querySelector('[data-cmd="' + cmd + '"]')
      ?.focus({ preventScroll: true });
    return;
  }
  if (cmd === "menu") return menu();
  if (cmd === "share") {
    const url = new URL("./", location.href).href;
    try {
      if (navigator.share) await navigator.share({ title: "Beast Chess", url });
      else {
        await navigator.clipboard.writeText(url);
        ev.target.textContent = "Link copied!";
      }
    } catch (e) {
      if (e.name !== "AbortError") {
        const link = document.createElement("a");
        link.href = url;
        link.textContent = "Copy this game link";
        ev.target.replaceWith(link);
      }
    }
    return;
  }
  if (cmd === "exit") {
    if (document.fullscreenElement)
      await document.exitFullscreen().catch(() => {});
    location.assign("../");
    return;
  }
  if (cmd === "music" || cmd === "effects") {
    match[cmd] = !match[cmd];
    soundState();
    audio.sound("change");
  }
  if (cmd.includes("level")) match.level = Number(cmd.at(-1));
  save(match);
  update();
  cmd.startsWith("newlevel") ? newGame() : menu();
  details
    .querySelector('[data-cmd="' + cmd + '"]')
    ?.focus({ preventScroll: true });
};
$("menu").onclick = () => {
  if (worker) {
    worker.terminate();
    worker = null;
    clearTimeout(timer);
    turn++;
  }
  if (outcome) clearTimeout(timer);
  endDrag();
  menu();
};
$("close").onclick = () => panel.close();
panel.addEventListener("close", () => {
  if (busy) return;
  update();
  if (!isOurs() && !outcome) computer();
});
media.addEventListener("change", () => {
  if (!busy) update();
});
function fallback() {
  stage?.stop();
  stage = null;
  $("table").classList.add("flat");
  $("stage").hidden = true;
  renderBoard();
}
try {
  const { makeStage } = await import("./stage.js");
  stage = makeStage($("stage"), fallback);
  renderBoard();
} catch (e) {
  console.warn("Using the illustrated board.", e);
  fallback();
}
$("loading").hidden = true;
if (outcome) finish();
else if (!isOurs()) computer();
