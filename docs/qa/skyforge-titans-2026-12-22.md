# Skyforge, 22 December 2026

The three multiplication codes still earn three cores. Entering a whole number is sufficient. There is no new camera or upload control. Older queued submissions can contain an optional validated reference to a local image. Journal entries with such a reference still offer the original device-scoped viewer. No schema migration or changes to authentication.

## Regression checks

- `node --test tools/test-skyforge-domain.mjs` passed 6 tests including all legal loadouts across 12 operations.
- `node tools/test-skyforge-api.mjs` passed 83 checks with two synthetic families in an ephemeral D1 database.
- `node tools/test-pages-private-routes.mjs` passed 145 path and 141 compiled runtime checks.
- `node tools/qa-skyforge.mjs` passed 27 browser assertions. The browser plays the first operation, retries a deliberately interrupted save, completes the other 11 via the local API and opens parent and child views. The offline POST is the one expected network error.
- `node tools/qa-skyforge-graphics.mjs` checks projected model vertices, rendering budgets and reflections for six missions on desktop and phone, plus a Web Audio signal check.
- `node tools/qa-skyforge-scenes.mjs` passed 28 checks in Chrome with software WebGL. It covers high-digit maths, an older photo next to typed entries, equipment, 320px and 390px portrait, phone landscape, desktop and four animated battle commands. The test intercepts every game API request.

## Release verification

Before a release, run `node tools/verify-skyforge-live.mjs --baseline` to save the public authentication configuration. After Cloudflare Pages finishes, run the same command without the flag for content and access checks. Run `node tools/verify-skyforge-live-browser.mjs` for the unauthenticated entry and return routes, then `node tools/qa-skyforge-scenes.mjs --live` to check the deployed interface with synthetic responses. Generated screenshots and JSON are in `outputs/skyforge/`. No production learner writes are needed.
