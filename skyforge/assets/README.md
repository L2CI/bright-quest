# Skyforge assets and provenance

- `key-art.webp`: original cinematic artwork generated with the built-in ImageGen tool on 1 October 2026, then encoded to WebP for the game. Source prompt in `prompts.json`. No external game franchise or identifiable child is depicted.
- The in-game guardian, four rogue variants and Pip are original articulated Three.js meshes in `../titans.js`. `../world.js` builds the flight deck, lighting, particle systems and combat sequences. The material batches use the repository's MIT-licensed Three.js `BufferGeometryUtils.js` under `sparkbound/assets/mechs/vendor/`.
- The three distant environments are original built-in ImageGen artwork encoded to WebP on 22 December 2026. See [the complete landscape prompts](landscape-prompts.json).
- Three.js r165 is reused from the repository's existing `cave-river-quest/vendor/three.module.js`, retaining its MIT notice. No new CDN runtime dependency.
- `../audio.js` contains an original 32-step layered musical sequence and synthesised shot, shield, repair, confirmation and victory effects. Audio begins on a gesture and pauses in background tabs. No downloaded music or audio-provider dependency.
- Typed answers are sufficient. Previously recorded photos stay in the original owner-scoped browser store and can still be viewed from their journal entries.
