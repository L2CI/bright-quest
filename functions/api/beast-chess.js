import { Chess } from "../../beast-chess/assets/chess.js";

// Only anonymous game state lives here. A shared, single-use invitation is
// exchanged for Black's own seat. A reload authenticates with the seat alone.
const schema = `CREATE TABLE IF NOT EXISTS beast_chess_rooms (
  id TEXT PRIMARY KEY, white TEXT NOT NULL, black TEXT, invitation TEXT,
  moves TEXT NOT NULL, fen TEXT NOT NULL, positions TEXT NOT NULL,
  ply INTEGER NOT NULL, finished INTEGER NOT NULL, expires INTEGER NOT NULL
)`;
const uuid = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
    value,
  );
const digest = async (value) => {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
};
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
const error = (status, message) => reply({ error: message }, status);
const unavailable = () =>
  error(404, "This invite has expired or is already in use.");
const stale = () => error(409, "The board changed. Updating your game…");
const position = (game) => game.fen().split(" ").slice(0, 4).join(" ");
const lifetime = 24 * 60 * 60 * 1000;

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return error(405, "Use POST.");
  if (
    request.headers.get("Origin") !== new URL(request.url).origin ||
    request.headers.get("Content-Type")?.split(";")[0] !== "application/json"
  )
    return error(403, "Open this game on Bright Quest.");
  if (Number(request.headers.get("Content-Length")) > 768)
    return error(413, "Invalid request.");
  let data;
  try {
    let text = "";
    const decoder = new TextDecoder();
    for await (const chunk of request.body) {
      text += decoder.decode(chunk, { stream: true });
      if (text.length > 768) return error(413, "Invalid request.");
    }
    data = JSON.parse(text + decoder.decode());
  } catch {
    return error(400, "Invalid room.");
  }
  if (!uuid(data?.seat) || !uuid(data.id)) return error(400, "Invalid room.");
  const { action, id, invite, ply, move } = data;
  const db = env.DB,
    now = Date.now(),
    seat = await digest(data.seat);
  try {
    if (action === "create") {
      if (!uuid(invite) || invite === data.seat)
        return error(400, "Invalid invite.");
      const game = new Chess();
      // Idempotent, additive setup only on creation. Expired games are
      // inaccessible at the deadline and purged on the next creation.
      await db.prepare(schema).run();
      const [, created] = await db.batch([
        db
          .prepare("DELETE FROM beast_chess_rooms WHERE expires <= ?")
          .bind(now),
        db
          .prepare(
            `INSERT OR IGNORE INTO beast_chess_rooms
          (id,white,invitation,moves,fen,positions,ply,finished,expires)
          SELECT ?,?,?,'[]',?,?,0,0,? WHERE (SELECT count(*) FROM beast_chess_rooms) < 2000`,
          )
          .bind(
            id,
            seat,
            await digest(invite),
            game.fen(),
            JSON.stringify([position(game)]),
            now + lifetime,
          ),
      ]);
      if (!created.meta.changes)
        return error(429, "Rooms are busy. Please try again later.");
      return reply({ side: "w", joined: false, moves: [] });
    }
    if (action === "join" && uuid(invite)) {
      await db
        .prepare(
          `UPDATE beast_chess_rooms SET black=?, invitation=NULL
        WHERE id=? AND invitation=? AND black IS NULL AND white<>? AND expires>?`,
        )
        .bind(seat, id, await digest(invite), seat, now)
        .run();
    }
    const room = await db
      .prepare(
        `SELECT * FROM beast_chess_rooms WHERE id=? AND expires>? AND (white=? OR black=?)`,
      )
      .bind(id, now, seat, seat)
      .first();
    if (!room) return unavailable();
    const side = room.white === seat ? "w" : "b";
    const moves = JSON.parse(room.moves);
    if (action === "sync" || action === "join")
      return reply({ side, joined: !!room.black, moves });
    if (action === "cancel" && side === "w" && !room.black) {
      const deleted = await db
        .prepare(
          "DELETE FROM beast_chess_rooms WHERE id=? AND white=? AND black IS NULL",
        )
        .bind(id, seat)
        .run();
      return deleted.meta.changes ? reply({ cancelled: true }) : stale();
    }
    if (
      action !== "move" ||
      typeof move !== "string" ||
      !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)
    )
      return error(400, "Invalid move.");
    if (!room.black || room.finished || room.ply !== ply) return stale();
    const game = new Chess(room.fen);
    if (game.turn() !== side) return error(403, "Wait for your turn.");
    const legal = game
      .moves({ verbose: true, square: move.slice(0, 2) })
      .find((m) => m.lan === move);
    if (!legal) return error(422, "Choose a legal move.");
    game.move(legal);
    moves.push(move);
    const positions =
      legal.piece === "p" || legal.captured ? [] : JSON.parse(room.positions);
    const current = position(game);
    positions.push(current);
    const finished =
      game.isGameOver() || positions.filter((p) => p === current).length >= 3;
    const updated = await db
      .prepare(
        `UPDATE beast_chess_rooms SET moves=?,fen=?,positions=?,ply=ply+1,finished=?,expires=?
      WHERE id=? AND ply=? AND finished=0 AND expires>?`,
      )
      .bind(
        JSON.stringify(moves),
        game.fen(),
        JSON.stringify(positions),
        Number(finished),
        now + lifetime,
        id,
        ply,
        now,
      )
      .run();
    if (!updated.meta.changes) return stale();
    return reply({ side, joined: true, moves });
  } catch (e) {
    if (String(e).includes("no such table: beast_chess_rooms"))
      return unavailable();
    return error(503, "Couldn’t reach the board. Please retry.");
  }
}
