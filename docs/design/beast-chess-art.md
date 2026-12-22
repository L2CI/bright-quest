# Beast Chess artwork and sound

The creatures are original, jointed Three.js models defined in [creatures.js](../../beast-chess/creatures.js) and animated in [stage.js](../../beast-chess/stage.js). The 60 portraits in the game assets folder are renders of the same models, covering six species on each team in their starting form, at one, two and three stars and with Champion wings. Render the 12 Champion portraits with `portrait(type, color, renderer, 3, true)`. The [link preview](../../beast-chess/assets/share.jpg) combines the original logo and landscape with four game renders. [Canopy Waltz and the sound effects](../../beast-chess/score.js) are original music and synthesis using the browser Web Audio API.

## Victory performance

The original eight-bar D-major fanfare uses a 144 BPM pulse. Web Audio schedules the bass, melody, percussion and bells. The 3D troupe follows the same audio clock, with a small delay between rows, a spin towards the end of every second bar and a final group pose. Without music the animation uses the browser clock. The stage reuses the board's WebGL context and the winner's actual creature forms.

## Artwork prompts

Created with built-in OpenAI image generation. All three images were converted to WebP for delivery.

### [Valley background](../../beast-chess/assets/valley.webp)

A beautiful original high-budget fantasy 3D animated adventure movie environment matte painting. Wide cinematic 16:9 landscape background for a children's AAA strategy game. View across a dreamy deep jade tropical ravine at golden hour, huge lush leafy jungles on sheer vertical rocks on left and right, overgrown carved ancient Inca temple ruins at the very edges, spectacular very thin cascading waterfalls dropping many stories on both sides into glowing turquoise pools, clouds of mist in the distant valley and layers of blue teal mountain cliffs receding in atmospheric haze. Curving branches, ferns and a few coral heliconia flowers in the immediate dark foreground corners. A few tiny warm golden motes like fireflies. Directional honey sunbeams from the top left illuminate the crowns of some trees. Rich nuanced light, beautiful detail, lush hand crafted stylized 3D game scenery, cinematic depth of field, harmonious teal and deep pine-green shadows against touches of warm sunshine, intriguing yet peaceful. The game will fill the center 65 percent so all the interesting scenery especially waterfalls and ancient ruins and lovely details must be at BOTH far outer edges. Middle should just have receding mountain mist. Full bleed, no border, NO lettering, NO animals, NO people, NO chessboard, NO HUD, no text, no watermark.

### [Terrain atlas](../../beast-chess/assets/terrain.webp)

Make a game texture atlas, a single wide 2:1 image split exactly 50/50 vertically down the center into TWO equal square raw surface textures meeting directly without borders for a premium 3D jungle temple board game. Perfectly overhead, flat albedo, no perspective, no edges, no frames, no directional shadows. Left square entirely pale creamy warm honey sandstone paving rock, a single solid smooth weathered surface with subtle natural striations, a few tiny hairline cracks, charming soft painterly surface details, low contrast and especially clean uniform in middle. Right square entirely a single dark rich jade teal mossy slate rock paving surface with wisps of velvety deep green jungle moss along edges, tiny sparse plants growing at corners, a couple of tiny hairline cracks, uniformly dark and clean in the middle, subtle natural painterly brushwork, small-scale detail. Same scale. Beautiful stylised hand-painted fantasy adventure game quality, feels like a lush ancient hidden jungle temple. These are TEXTURE SWATCHES. Left half uniformly light beige, right uniformly dark peacock teal. No tiles within tiles, no stacks, no grids, no objects, no directional lighting, no 3D bevels, no text.

### [Transparent logo](../../beast-chess/assets/logo.webp)

An original illustrated video game logo on transparent background, a single die cut sticker with an ornate strong compact silhouette. Aspect ratio 1:1. For a polished children's AAA 3D jungle fantasy chess game. A small lively majestic shaggy woolly mammoth king with a tiny gold pointed crown, expressive eyebrows, fluffy caramel fur forelock and curled ivory tusks next to a brave happy orange tiger queen with a gold tiara and dark stripes, showing JUST their expressive heads leaning over a bold dimensional custom hand-lettered wordmark. Two centered rows of extremely readable large 3D bold capital adventure lettering, slightly arched baseline, exactly "BEAST" on the first line in warm cream ivory stone, then "CHESS" on the second line in sunny golden yellow. Both lines huge chunky, very tight crisp type, dimensional bronze-gold bevel rims, deep dark emerald shadow and thin gold outline. A few lush jungle leaves poke from behind, one small faceted teal gemstone beneath CHESS. Strong contrast, legible even at tiny size. Friendly bold and enchanting, a hand illustrated premium stylised game icon with rich textures and luxurious colour. Make the lettering occupy most of the image. NO other text, no background, no chessboard, no border panel. Do not crop the design.

## Third-party dependencies

- [chess.js 1.4.0](https://github.com/jhlywa/chess.js) provides legal chess moves, history and game results. Its ESM distribution and BSD licence are stored together in the game assets. The local opponent uses the pinned library's internal board during search. Review that interface and run the game tests before changing versions.
- The renderer uses Bright Quest’s existing Three.js r165 and BufferGeometryUtils (MIT).
- Lilita One and Nunito Latin WOFF2 files are from Fontsource 5.2.5. The SIL Open Font Licence files are stored beside them.
- [Funbrain 3D Chess](https://www.funbrain.com/games/3d-chess) was a reference for the type of game. All artwork and animation are independent.
