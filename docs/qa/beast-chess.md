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

## Live verification

Run `node tools/qa-beast-chess.mjs --live` after Cloudflare reports success. This repeats the browser run and compares the game files on the public site with this checkout. The test intercepts the native share action and exit destination. It never sends a message or signs into a family account. Device sizes are emulated, with no physical phone coverage.

Reports, stills and recorded sound are written to `outputs/beast-chess/local/` and `outputs/beast-chess/live/`. Retain the release receipt with the evidence outside the deployed files.
