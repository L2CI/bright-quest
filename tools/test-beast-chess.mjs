import { test } from "node:test";
import assert from "node:assert/strict";
import { Chess } from "../beast-chess/assets/chess.js";
import {
  square,
  index,
  restore,
  save,
  takeTurn,
  rewind,
  boardSide,
  canUndo,
  result,
  castleRook,
  captureSquare,
  captureRecord,
  powerAfter,
  growth,
  energy,
  portraitPath,
} from "../beast-chess/match.js";
import { createBeast, evolve } from "../beast-chess/creatures.js";
import { readFileSync } from "node:fs";
import { pick } from "../beast-chess/opponent.js";
test("all six species on both teams change colour and sprout new features independently", () => {
  for (const side of ["w", "b"])
    for (const type of "pnrbqk") {
      const hero = createBeast(type, side),
        sibling = createBeast(type, side);
      const original = sibling.dyed[0].material.color.getHex();
      const colours = new Set([original]);
      let unlocked = 0;
      for (let stars = 1; stars <= 3; stars++) {
        evolve(hero, stars - 0.5);
        const sprouting = hero.additions.filter(
          (g) => g.userData.unlock === stars,
        );
        assert.ok(
          sprouting.length &&
            sprouting.every((g) => g.visible && g.scale.x > 0 && g.scale.x < 1),
        );
        evolve(hero, stars);
        const features = hero.additions.filter((g) => g.visible).length;
        assert.ok(features > unlocked);
        unlocked = features;
        colours.add(hero.dyed[0].material.color.getHex());
        assert.equal(sibling.dyed[0].material.color.getHex(), original);
        assert.ok(!sibling.additions.some((g) => g.visible));
      }
      assert.equal(colours.size, 4);
      evolve(hero, 15);
      assert.equal(hero.form, 3);
      evolve(hero, 3, 0.5);
      assert.ok(hero.j.plume1.visible && hero.j.plume1.scale.x < 1);
      evolve(hero, 4, true);
      assert.equal(hero.form, 4);
      assert.ok(hero.j.plume1.visible && hero.j["plume-1"].visible);
      assert.ok(!sibling.j.plume1.visible);
      assert.ok(!colours.has(hero.dyed[0].material.color.getHex()));
      assert.ok(hero.dyed.every((mesh) => mesh.userData.palette.length === 5));
      evolve(hero, 0);
      assert.equal(hero.dyed[0].material.color.getHex(), original);
      assert.ok(hero.additions.every((g) => !g.visible));
    }
});
test("every evolved form has distinct, local WebP art with the same upper limit as the model", () => {
  const art = new Set();
  for (const side of ["w", "b"])
    for (const type of "pnrbqk") {
      for (let level = 0; level <= 4; level++) {
        const bytes = readFileSync(
          new URL(
            "../beast-chess/" + portraitPath(side, type, level, level === 4),
            import.meta.url,
          ),
        );
        assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
        art.add(bytes.toString("base64"));
      }
      assert.equal(portraitPath(side, type, 15), portraitPath(side, type, 3));
    }
  assert.equal(art.size, 60);
});
test("playing either colour maps all 64 squares to the correct side of the board", () => {
  for (const side of ["w", "b"])
    for (let i = 0; i < 64; i++) assert.equal(index(square(i, side), side), i);
  assert.equal(square(0, "w"), "a8");
  assert.equal(square(0, "b"), "h1");
});
test("standard chess opening, pawn steps and legal move generation", () => {
  const g = new Chess();
  assert.equal(g.perft(3), 8902);
  assert.deepEqual(g.moves({ square: "e2" }).sort(), ["e3", "e4"]);
  g.move("e4");
  g.move("d5");
  assert.deepEqual(g.moves({ square: "e4" }).sort(), ["e5", "exd5"]);
});
test("ordinary captures add one star without adding the rival's whole score", () => {
  const game = new Chess();
  const history = ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qa5", "b4", "Qxb4"].map(
    (m) => game.move(m),
  );
  const { power, bench } = captureRecord(history);
  assert.deepEqual([...power], [["b4", 2]]);
  assert.deepEqual(bench, [
    { color: "b", type: "p", power: 0, champion: false },
    { color: "w", type: "p", power: 1, champion: false },
    { color: "w", type: "p", power: 0, champion: false },
  ]);
  assert.deepEqual(
    captureRecord(history.slice(0, -2)).power,
    new Map([["a5", 1]]),
  );
  assert.deepEqual(captureRecord(history.slice(0, 2)), {
    power: new Map(),
    champions: new Set(),
    bench: [],
  });
  assert.ok(growth(1) > 1.15 && growth(2) > growth(1) && growth(15) <= 1.35);
  assert.equal(new Set([1, 2, 3].map(energy)).size, 3);
});
test("jump to the defeated level, grant wings only when both started at level three", () => {
  const move = { from: "a1", to: "a3", captured: "q", flags: "c" };
  const expected = [
    [1, 1, 2, 3, 3],
    [2, 2, 2, 3, 3],
    [3, 3, 3, 3, 3],
    [4, 4, 4, 4, 4],
    [5, 5, 5, 5, 5],
  ];
  for (const [attacker, row] of expected.entries())
    for (const [target, stars] of row.entries()) {
      const record = {
        power: new Map([
          ["a1", attacker],
          ["a3", target],
        ]),
        champions: new Set(),
      };
      assert.deepEqual(powerAfter(record, move), {
        power: stars,
        champion: attacker >= 3 && target >= 3,
      });
    }
  assert.notEqual(energy(4, true), energy(4));
});
test("a fresh rook jumps straight to three stars and Undo restores both pieces", () => {
  const game = new Chess();
  for (const m of "e4 d5 exd5 Qxd5 Nc3 Qa5 b4 Qxb4 a3 Qxa3 Rxa3".split(" "))
    game.move(m);
  const replay = () => captureRecord(game.history({ verbose: true }));
  const gained = replay();
  assert.deepEqual([...gained.power], [["a3", 3]]);
  assert.equal(gained.champions.size, 0);
  assert.deepEqual(gained.bench.at(-1), {
    color: "b",
    type: "q",
    power: 3,
    champion: false,
  });
  game.undo();
  assert.equal(replay().power.has("a1"), false);
  assert.equal(replay().power.get("a3"), 3);
  assert.equal(game.get("a3").type, "q");
});
test("both teams can earn wings after promotion, keep them on the move and on the bench", () => {
  const game = new Chess();
  const play = (line) => {
    for (const m of line.split(" ")) game.move(m);
    return captureRecord(game.history({ verbose: true }));
  };
  const start = play(
    "a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=Q gxh1=Q Qxb8 Qxg1 Qb6 Qg6",
  );
  assert.deepEqual(
    [...start.power],
    [
      ["b6", 3],
      ["g6", 3],
    ],
  );
  assert.equal(start.champions.size, 0);
  const win = play("Qxg6");
  assert.deepEqual([...win.champions], ["g6"]);
  assert.equal(win.power.get("g6"), 4);
  assert.equal(win.bench.at(-1).champion, false);
  assert.deepEqual([...play("d6 Qg5").champions], ["g5"]);
  game.undo();
  game.undo();
  const loss = play("fxg6");
  assert.equal(loss.champions.size, 0);
  assert.equal(loss.power.get("g6"), 3);
  assert.deepEqual(loss.bench.at(-1), {
    color: "w",
    type: "q",
    power: 4,
    champion: true,
  });
  game.undo();
  game.undo();
  assert.deepEqual(captureRecord(game.history({ verbose: true })), start);
  game.undo();
  assert.deepEqual([...play("Qg5 Qb5 Qxb5").champions], ["b5"]);
});
test("promotion carries both captures into a dragon, en passant grows the right pawn", () => {
  const game = new Chess();
  const line = [
    "a4",
    "h5",
    "a5",
    "h4",
    "a6",
    "h3",
    "axb7",
    "hxg2",
    "bxa8=N",
  ].map((m) => game.move(m));
  const record = captureRecord(line);
  assert.equal(record.power.get("a8"), 2);
  assert.equal(record.power.get("g2"), 1);
  assert.equal(record.bench.at(-1).type, "r");
  const ep = new Chess();
  const record2 = captureRecord(
    ["e4", "a5", "e5", "d5", "exd6"].map((m) => ep.move(m)),
  );
  assert.deepEqual([...record2.power], [["d6", 1]]);
  assert.deepEqual(record2.bench, [
    { color: "b", type: "p", power: 0, champion: false },
  ]);
});
test("captures and both castling animations respect real squares and king safety", () => {
  const g = new Chess();
  for (const move of ["e4", "a5", "e5", "d5"]) g.move(move);
  assert.equal(captureSquare(g.move("exd6")), "d5");
  assert.equal(g.get("d5"), undefined);
  const castle = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  assert.deepEqual(castleRook(castle.move("O-O")), ["h1", "f1"]);
  assert.deepEqual(castleRook(castle.move("O-O-O")), ["a8", "d8"]);
  const attacked = new Chess("4kr2/8/8/8/8/8/8/4K2R w K - 0 1");
  assert.ok(!attacked.moves().includes("O-O"));
});
test("underpromotion and automatic end states", () => {
  for (const promotion of "qrbn") {
    const g = new Chess("8/P7/6k1/8/8/8/8/6K1 w - - 0 1");
    g.move({ from: "a7", to: "a8", promotion });
    assert.equal(g.get("a8").type, promotion);
  }
  assert.equal(
    result(new Chess("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1"), "w").text,
    "Stalemate",
  );
  assert.equal(
    result(new Chess("7k/5K2/8/8/8/8/8/8 b - - 0 1"), "w").title,
    "It’s a draw!",
  );
  assert.equal(
    result(new Chess("7k/5K2/8/8/8/8/8/4R3 b - - 100 65"), "w").text,
    "Fifty-move rule",
  );
});
test("computer chooses legal moves as either side at each level and can find checkmate", () => {
  for (const l of [0, 1, 2]) {
    const g = new Chess();
    for (let i = 0; i < 4; i++) g.move(pick(g.fen(), l, () => 0.22));
    const mate = new Chess();
    for (const m of ["f3", "e5", "g4"]) mate.move(m);
    mate.move(pick(mate.fen(), l, () => 0.83));
    assert.equal(result(mate, "w")?.winner, "b");
    assert.equal(pick(mate.fen(), l), null);
  }
});
test("the same winner and title are shown from either seat", () => {
  for (const [moves, winner] of [
    [["f3", "e5", "g4", "Qh4#"], "b"],
    [["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"], "w"],
  ]) {
    const g = new Chess();
    moves.forEach((m) => g.move(m));
    for (const seat of ["w", "b"]) {
      const end = result(g, seat);
      assert.equal(end.winner, winner);
      assert.equal(end.title, seat === winner ? "You win!" : "Computer wins");
      for (const mode of ["duo", "online"])
        assert.equal(
          result(g, seat, mode).title,
          winner === "w" ? "White wins!" : "Black wins!",
        );
    }
  }
});
test("pass and play uses a separate history and a one-move Undo", () => {
  const storage = new Map();
  global.localStorage = {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  };
  const solo = restore();
  takeTurn(solo, "e4");
  takeTurn(solo, "e5");
  save(solo);
  const duo = restore("duo");
  assert.equal(canUndo(duo), false);
  takeTurn(duo, "f3");
  assert.equal(boardSide(duo), "w");
  duo.flip = true;
  assert.equal(boardSide(duo), "b");
  save(duo);
  const loaded = restore();
  assert.equal(loaded.mode, "duo");
  assert.equal(loaded.flip, true);
  assert.equal(canUndo(loaded), true);
  takeTurn(loaded, "e5");
  rewind(loaded);
  assert.deepEqual(loaded.moves, ["f2f3"]);
  assert.equal(boardSide(loaded), "b");
  assert.deepEqual(restore("solo").moves, solo.moves);
  assert.equal(canUndo({ ...duo, mode: "online" }), false);
  assert.equal(save({ ...duo, mode: "online" }), false);
  save(solo);
  assert.deepEqual(restore().moves, solo.moves);
  assert.deepEqual(restore("duo").moves, duo.moves);
  delete global.localStorage;
});
test("game-only resume preserves history, repetition and undo as White or Black", () => {
  const data = new Map([["other", "unrelated"]]);
  global.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  const m = restore();
  for (const move of ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"])
    takeTurn(m, move);
  save(m);
  const restored = restore();
  assert.equal(result(restored.game, "w").text, "Same position three times");
  rewind(restored);
  assert.equal(restored.moves.length, 6);
  assert.equal(restored.game.turn(), "w");
  restored.side = "b";
  rewind(restored);
  assert.equal(restored.moves.length, 5);
  rewind(restored);
  assert.equal(restored.moves.length, 3);
  assert.equal(data.get("other"), "unrelated");
  assert.equal(data.size, 2);
  global.localStorage = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  };
  assert.deepEqual(restore().moves, []);
  assert.equal(save(m), false);
});
