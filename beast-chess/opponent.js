import { Chess } from "./assets/chess.js";

const values = { p: 100, n: 315, b: 330, r: 500, q: 900, k: 0 };
const coord = (i) => "abcdefgh"[i & 7] + (8 - (i >> 4));
const moveOf = (m) => ({
  from: coord(m.from),
  to: coord(m.to),
  promotion: m.promotion,
});
const priority = (m) =>
  (m.promotion ? values[m.promotion] : 0) +
  (m.captured ? values[m.captured] * 10 - values[m.piece] : 0);
function evaluate(game) {
  let score = 0;
  // The vendored chess.js 1.4 board uses 0x88 indices. Avoid allocating move descriptions in the search.
  for (let i = 0; i < 120; i++) {
    if (i & 8) {
      i += 7;
      continue;
    }
    const piece = game._board[i];
    if (!piece) continue;
    const sign = piece.color === "w" ? 1 : -1;
    const x = i & 7,
      y = sign === 1 ? 7 - (i >> 4) : i >> 4;
    const center = 7 - Math.abs(x - 3.5) - Math.abs(y - 3.5);
    let bonus = 0;
    switch (piece.type) {
      case "p":
        bonus = y * y * 2 + center * 3 + (x === 3 || x === 4 ? 6 * y : 0);
        break;
      case "n":
      case "b":
        bonus = center * 7 + (y > 0 ? 9 : 0);
        break;
      case "r":
        bonus = y === 6 ? 20 : 0;
        break;
      case "q":
        bonus = center * 2;
        break;
      case "k":
        bonus = y === 0 && (x === 6 || x === 2) ? 36 : -y * 9;
        break;
    }
    score += sign * (values[piece.type] + bonus);
  }
  return score * (game.turn() === "w" ? 1 : -1);
}
export function pick(fen, level, random = Math.random) {
  const game = new Chess(fen);
  if (game.isGameOver()) return null;
  const legal = game._moves();
  if (level === 0 && random() < 0.68) {
    const sensible = legal.filter((m) => !m.promotion || m.promotion === "q");
    return moveOf(sensible[Math.floor(random() * sensible.length)]);
  }
  let nodes = 0,
    timeout = false;
  const end = performance.now() + [160, 400, 1050][level];
  function search(depth, alpha, beta, ply) {
    if ((++nodes & 127) === 0 && performance.now() > end) timeout = true;
    if (timeout) return 0;
    if (depth <= 0) return evaluate(game);
    const moves = game._moves();
    if (!moves.length) return game.isCheck() ? -100000 + ply : 0;
    if (game.isInsufficientMaterial() || game.isDrawByFiftyMoves()) return 0;
    moves.sort((a, b) => priority(b) - priority(a));
    for (const m of moves) {
      game._makeMove(m);
      const score = -search(depth - 1, -beta, -alpha, ply + 1);
      game._undoMove();
      if (timeout) return 0;
      if (score >= beta) return beta;
      alpha = Math.max(alpha, score);
    }
    return alpha;
  }
  let best = legal[0];
  const order = legal.map((move) => ({ move, score: priority(move) }));
  for (let depth = 1; depth <= [1, 2, 4][level]; depth++) {
    let champion = -Infinity,
      pick = best;
    order.sort((a, b) => b.score - a.score);
    for (const item of order) {
      const m = item.move;
      game._makeMove(m);
      const score = game.isCheckmate()
        ? 99999
        : game.isStalemate() || game.isInsufficientMaterial()
          ? 0
          : -search(depth - 1, -Infinity, Infinity, 1);
      game._undoMove();
      if (timeout) break;
      item.score = score + random() * [80, 28, 9][level];
      if (item.score > champion) {
        champion = item.score;
        pick = m;
      }
    }
    if (timeout) break;
    best = pick;
    if (champion >= 99000) break;
  }
  return moveOf(best);
}
if (typeof self !== "undefined" && typeof document === "undefined") {
  self.onmessage = ({ data: { fen, level } }) =>
    self.postMessage(pick(fen, level));
}
