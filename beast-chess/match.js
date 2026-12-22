import { Chess } from "./assets/chess.js";

export const names = {
  p: "T. rex",
  r: "Brachiosaurus",
  n: "Dragon",
  b: "Emperor penguin",
  q: "Tiger",
  k: "Mammoth",
};
export const roles = {
  p: "pawn",
  r: "rook",
  n: "knight",
  b: "bishop",
  q: "queen",
  k: "king",
};
export const icons = { p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚" };
export const levels = ["Easy", "Medium", "Hard"];
export const square = (i, side = "w") => {
  const n = side === "w" ? i : 63 - i;
  return "abcdefgh"[n % 8] + (8 - Math.floor(n / 8));
};
export function index(s, side = "w") {
  const n = (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
  return side === "w" ? n : 63 - n;
}
export const team = (side) => (side === "w" ? "White" : "Black");
export function result(game, side, mode = "solo") {
  if (game.isCheckmate()) {
    const winner = game.turn() === "w" ? "b" : "w";
    return {
      title:
        mode !== "solo"
          ? team(winner) + " wins!"
          : winner === side
            ? "You win!"
            : "Computer wins",
      text: "Checkmate",
      winner,
    };
  }
  const draw = game.isStalemate()
    ? "Stalemate"
    : game.isInsufficientMaterial()
      ? "Too few pieces left to checkmate"
      : game.isThreefoldRepetition()
        ? "Same position three times"
        : game.isDrawByFiftyMoves()
          ? "Fifty-move rule"
          : null;
  return draw ? { title: "It’s a draw!", text: draw } : null;
}
const key = "brightquest.beast-chess.v1";
const slot = (mode) => (mode === "duo" ? key + ".duo" : key);
function activeMode() {
  try {
    return localStorage.getItem(key + ".mode") === "duo" ? "duo" : "solo";
  } catch {
    return "solo";
  }
}
export function restore(mode = activeMode()) {
  const fresh = {
    mode,
    flip: false,
    side: "w",
    level: 0,
    music: true,
    effects: true,
    moves: [],
    game: new Chess(),
  };
  try {
    const data = JSON.parse(localStorage.getItem(slot(mode)));
    if (
      !data ||
      !["w", "b"].includes(data.side) ||
      !levels[data.level] ||
      !Array.isArray(data.moves) ||
      data.moves.length > 3000
    )
      return fresh;
    const game = new Chess();
    for (const move of data.moves) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move) || game.isGameOver())
        return fresh;
      game.move({
        from: move.slice(0, 2),
        to: move.slice(2, 4),
        promotion: move[4],
      });
    }
    return {
      mode,
      flip: mode === "duo" && data.flip === true,
      side: mode === "duo" ? "w" : data.side,
      level: Number(data.level),
      music: data.music !== false,
      effects: data.effects !== false,
      moves: data.moves,
      game,
    };
  } catch {
    return fresh;
  }
}
export function save({ mode, flip, side, level, music, effects, moves }) {
  if (mode === "online") return false;
  try {
    const data = { side, level, music, effects, moves };
    if (mode === "duo") data.flip = flip;
    localStorage.setItem(slot(mode), JSON.stringify(data));
    if (mode === "duo") localStorage.setItem(key + ".mode", "duo");
    else if (activeMode() === "duo") localStorage.removeItem(key + ".mode");
    return true;
  } catch {
    return false;
  }
}
export const canUndo = (match) =>
  match.mode !== "online" &&
  match.moves.length > (match.mode !== "duo" && match.side === "b" ? 1 : 0);
export const boardSide = (match) =>
  match.mode === "duo" && match.flip ? match.game.turn() : match.side;
export function rewind(match) {
  if (!canUndo(match)) return;
  do {
    match.game.undo();
    match.moves.pop();
  } while (
    match.mode !== "duo" &&
    match.game.turn() !== match.side &&
    match.moves.length
  );
}
export function takeTurn(match, move) {
  const actual = match.game.move(move);
  match.moves.push(actual.lan);
  return actual;
}
export function captureSquare(m) {
  if (m.flags.includes("e")) return m.to[0] + m.from[1];
  return m.captured ? m.to : null;
}
export function castleRook(m) {
  if (m.flags.includes("k")) return ["h" + m.from[1], "f" + m.from[1]];
  if (m.flags.includes("q")) return ["a" + m.from[1], "d" + m.from[1]];
}

// A star count may keep rising, but there are only three ordinary levels.
// Both creatures must already be at the top level before the clash.
export const form = (stars = 0) => Math.min(3, Math.max(0, stars));
export function powerAfter({ power, champions }, move) {
  const stars = power.get(move.from) || 0;
  const taken = captureSquare(move);
  const rivalLevel = form(power.get(taken));
  return {
    power: taken ? Math.max(stars + 1, rivalLevel) : stars,
    champion:
      champions.has(move.from) || (form(stars) === 3 && rivalLevel === 3),
  };
}

// Rebuild both awards from moves so older saves, promotion and Undo agree.
export function captureRecord(history) {
  const power = new Map(),
    champions = new Set(),
    bench = [];
  const record = { power, champions, bench };
  for (const move of history) {
    const next = powerAfter(record, move);
    power.delete(move.from);
    champions.delete(move.from);
    const taken = captureSquare(move);
    if (taken) {
      bench.push({
        color: move.color === "w" ? "b" : "w",
        type: move.captured,
        power: power.get(taken) || 0,
        champion: champions.has(taken),
      });
      power.delete(taken);
      champions.delete(taken);
    }
    if (next.power) power.set(move.to, next.power);
    if (next.champion) champions.add(move.to);
    const rook = castleRook(move);
    if (rook && power.has(rook[0])) {
      power.set(rook[1], power.get(rook[0]));
      power.delete(rook[0]);
      if (champions.delete(rook[0])) champions.add(rook[1]);
    }
  }
  return record;
}

// The first win has the largest effect. Even a very successful queen must
// leave the pieces in neighbouring squares readable.
export const growth = (wins) => 1 + 0.35 * (1 - Math.exp(-0.72 * wins));
export const energy = (wins, champion = false) =>
  champion === true
    ? "#ffe565"
    : wins < 2
      ? "#ffbd2c"
      : wins === 2
        ? "#45faff"
        : "#d88aff";
export function portraitPath(color, type, wins = 0, champion = false) {
  return (
    "assets/" +
    color +
    type +
    (champion ? "-champ" : form(wins) || "") +
    ".webp"
  );
}
