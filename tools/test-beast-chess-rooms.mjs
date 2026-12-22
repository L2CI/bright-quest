import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

// Run after test-pages-private-routes to use the compiled Pages worker.
const mf = new Miniflare({
  modules: true,
  compatibilityDate: "2026-05-14",
  script: await readFile(
    new URL("../outputs/private-routes-qa/worker/index.js", import.meta.url),
    "utf8",
  ),
  d1Databases: ["DB"],
  d1Persist: false,
});
const origin = "http://localhost";
let checks = 0;
const call = async (data, status = 200, source = origin) => {
  const r = await mf.dispatchFetch(origin + "/api/beast-chess", {
    method: "POST",
    headers: { "content-type": "application/json", origin: source },
    body: JSON.stringify(data),
  });
  const body = await r.json();
  assert.equal(r.status, status, JSON.stringify(body));
  assert.equal(r.headers.get("cache-control"), "no-store");
  checks++;
  return body;
};
const fresh = () => ({
  id: randomUUID(),
  invite: randomUUID(),
  seat: randomUUID(),
});
try {
  const white = fresh(),
    black = { ...white, seat: randomUUID() };
  await call({ ...white, action: "create" }, 403, "https://elsewhere.invalid");
  await call({ ...white, action: "create", id: "abc" }, 400);
  await call({ ...white, action: "create" });
  await call({ ...white, action: "move", ply: 0, move: "e2e4" }, 409);
  await call({ ...black, action: "sync" }, 404);
  await call({ ...black, action: "join", invite: randomUUID() }, 404);
  assert.equal((await call({ ...black, action: "join" })).side, "b");
  await call({ ...black, seat: randomUUID(), action: "join" }, 404);
  await call({ ...white, action: "cancel" }, 400);
  const synced = await call({ ...white, action: "sync" });
  assert.deepEqual(synced, { side: "w", joined: true, moves: [] });
  await call({ ...black, action: "move", move: "e7e5", ply: 0 }, 403);
  await call({ ...white, action: "move", move: "e2e5", ply: 0 }, 422);
  await call({ ...white, action: "move", move: "f2f3", ply: 0 });
  await call({ ...white, action: "move", move: "f2f3", ply: 0 }, 409);
  await call({ ...black, action: "move", move: "e7e5", ply: 1 });
  await call({ ...white, action: "move", move: "g2g4", ply: 2 });
  const mate = await call({ ...black, action: "move", move: "d8h4", ply: 3 });
  assert.deepEqual(mate.moves, ["f2f3", "e7e5", "g2g4", "d8h4"]);
  await call({ ...white, action: "move", move: "a2a3", ply: 4 }, 409);
  const pair = fresh(),
    other = { ...pair, seat: randomUUID() };
  await call({ ...pair, action: "create" });
  await call({ ...other, action: "join" });
  let ply = 0;
  for (const move of "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8".split(" "))
    await call({
      ...(ply % 2 ? other : pair),
      action: "move",
      move,
      ply: ply++,
    });
  await call({ ...pair, action: "move", move: "e2e4", ply }, 409);
  const db = await mf.getD1Database("DB");
  await db
    .prepare("UPDATE beast_chess_rooms SET expires=1 WHERE id=?")
    .bind(white.id)
    .run();
  await call({ ...white, action: "sync" }, 404);
  const cancelled = fresh();
  await call({ ...cancelled, action: "create" });
  await call({ ...cancelled, action: "cancel" });
  await call({ ...cancelled, action: "sync" }, 404);
  assert.equal(
    (await db.prepare("SELECT count(*) AS n FROM beast_chess_rooms").first()).n,
    1,
  );
  console.log(checks + " room requests passed on isolated D1.");
} finally {
  await mf.dispose();
}
