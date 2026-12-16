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
export function result(game, side) {
  if (game.isCheckmate())
    return {
      title: game.turn() === side ? "Computer wins" : "You win!",
      text: "Checkmate",
      winner: game.turn() === "w" ? "b" : "w",
    };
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
export function restore() {
  const fresh = {
    side: "w",
    level: 0,
    music: true,
    effects: true,
    moves: [],
    game: new Chess(),
  };
  try {
    const data = JSON.parse(localStorage.getItem(key));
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
      side: data.side,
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
export function save({ side, level, music, effects, moves }) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ side, level, music, effects, moves }),
    );
    return true;
  } catch {
    return false;
  }
}
export function rewind(match) {
  if (match.moves.length <= (match.side === "b" ? 1 : 0)) return;
  do {
    match.game.undo();
    match.moves.pop();
  } while (match.game.turn() !== match.side && match.moves.length);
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
