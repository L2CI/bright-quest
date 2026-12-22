# Beast Chess verification

The public entry point is [/beast-chess/](https://bright-quest.pages.dev/beast-chess/). It uses its own browser save and no learner APIs. Test with a fresh browser profile. Sharing sends only the game URL.

## Pre-release checks

- `node tools/test-beast-chess.mjs` passed 9 tests covering board orientation, move generation, special moves, end states, computer play, winner messages, saved history and capture counts carried through promotion.
- `node tools/test-pages-private-routes.mjs` passed 145 path checks and 141 checks against the compiled Pages runtime.
- `node tools/qa-beast-chess.mjs` passed 68 checks in Chrome with software WebGL. The 16 viewport sizes include portrait and landscape phones, tablets and desktop. Checks cover moving, capturing, undo during the computer turn, hints, changing sides, special moves, checkmate, sound controls, full screen, share URL, exit destination and a playable illustrated fallback. Other stored data survived. No browser errors or learner writes were recorded.
- Reviewed screenshots and the recorded sound mix. Fixed the result title when playing Black and removed a renderer error in browsers without WebGL before the passing run.

## Capture update

Inspected contact, growth, walk and landing frames in the original 3D scene. Moved the portrait exit path between controls and lowered back-rank jumps. Tested restored games, the full bench and Undo during a walk. Also checked the illustrated mode and reduced motion. A recorded capture in Chrome peaked at about −9 dBFS.

## Creature upgrades

The expanded suite passed 11 unit tests and 82 local browser checks, including all six species and both teams. Checked the new colours and geometry at each capture, growth on a single piece without changing its neighbours, and the 48 portraits. Verified the gallery does not alter a match. Saved games, Undo, the promotion choices, captured creatures and the illustrated board use the same capture history. The private route suite passed all 286 assertions.

## Level jumps and Champions

Passed 14 game tests, 97 local browser checks and 286 private route assertions. Verified the following legal positions with move history from the starting board.

- After `e4 d5 exd5 Qxd5 Nc3 Qa5 b4 Qxb4 a3 Qxa3`, play `Rxa3`. The rook jumps directly to three stars and gains a jewel collar. Undo returns the three-star tiger and the starting rook.
- After `a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=Q gxh1=Q Qxb8 Qxg1 Qb6 Qg6`, play `Qxg6`. Only the winning tiger earns gold wings. The reward stays visible before the computer responds. Undo restores both three-star tigers.
- After the same clash, `fxg6` sends the Champion to the bench with its wings. The pawn gains three stars. The alternative continuation `d6` leaves the Champion on the board with its trophy after reload.
- Checked the reverse clash for Black, the reduced-motion and illustrated modes, the gallery for both teams and 60 distinct creature portraits. The test profiles made no requests to learner APIs.

## Two players and victory dance

1. Run `node tools/test-beast-chess.mjs` and `node tools/test-pages-private-routes.mjs`. The latter compiles the current Pages worker for the next steps.
2. Run `node tools/test-beast-chess-rooms.mjs` against ephemeral Miniflare D1. Verify single-use invites, separate seats, legal moves, stale updates, turn enforcement, finished games, repetition, cancellation and expiry.
3. Run `node tools/qa-beast-chess.mjs` and `node tools/qa-beast-chess-players.mjs`. Use isolated browser profiles and check the screenshots and recorded victory mix. Verify shared-screen save isolation, flip, single-move Undo, checkmate, replay, both views of an online match and reload into the same seat.
4. After successful deployment rerun both browser suites with `--live`. The players suite creates one anonymous room and plays four moves from two isolated browsers. Its only allowed API is `/api/beast-chess`. Room actions and screenshots are stored locally without publishing any invitation. The game expires after 24 hours without a move. Do not use real family accounts.

## Live verification

Run `node tools/qa-beast-chess.mjs --live` after Cloudflare reports success. This repeats the browser run and compares the game files on the public site with this checkout. The test intercepts the native share action and exit destination. It never sends a message or signs into a family account. Device sizes are emulated, with no physical phone coverage.

Reports, stills and recorded sound are written to `outputs/beast-chess/local/` and `outputs/beast-chess/live/`. Retain the release receipt with the evidence outside the deployed files.
