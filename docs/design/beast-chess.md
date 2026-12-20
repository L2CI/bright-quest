# Beast Chess

A public, standalone Bright Quest game for an eight-year-old and a computer opponent. A shared link opens the playable position. No family identity, parent access, tracking or lessons. Default to White, Easy and no timer. Allow undo of a complete turn, optional hints, team choice, restart and independent music and effects. Only this game's browser storage can change.

## Direction

A sunlit jungle valley frames an oversized, gilded 3D board. A player should immediately spot the crowned mammoth king, tiger queen and smaller T. rex pawns. Dragon knights fly over occupied squares. Brachiosaurus rooks and emperor penguin bishops complete the team. Ivory and midnight plinths, coloured trim and chess symbols separate the sides and roles. At the hero moment a T. rex plants a foot on the second sandstone square, still showing both armies. A selected square, legal destinations, previous move and king in check must be distinct.

1. Implement standard chess in a separate rules layer and a local computer opponent at three strengths. Include promotion, castling, en passant and draws. Isolate the game's resume data.
2. Build six articulated models, textured terrain and contact shadows. Choreograph anticipation, steps or flight, playful capture flourish, opponent tumble, landing, and a distinct checkmate celebration. Keep the camera steady. Provide short reduced motion and a fallback using renders of the same models.
3. Compose a gentle instrumental loop with Web Audio and sync short effects to selection, footfalls, clashes, promotions and the finish. Pause when hidden.
4. Make the complete board playable with touch, mouse and keyboard. Keep controls away from the squares. Cover phone, landscape, desktop and tablet layouts. Add fullscreen, sound, undo, hint, menu and an exit.
5. Test rules and play against the computer, inspect real frames and listen to sound. Verify public access, no learner writes and the live share link after GitHub and Cloudflare deployment.

The existing 3D Chess game on Funbrain was a reference for expressive pieces. Artwork, characters, animation and soundtrack here are original. The avatar choices for rook, knight and bishop are design decisions.

## Captures and growth

The main moment for a young player is seeing the victorious creature stretch up with a burst of stars as its opponent steps off its pedestal and walks away. Keep both readable, even with two crowded rows between the capture and the bench.

- Over 2.25 seconds the attacker winds up, makes contact, then grows. The defeated piece turns with a short hop, walks towards the edge and lands on the bench. Chimes accompany the growth, with footsteps and a soft landing sound.
- Each win adds one star or jumps the winner to the other creature’s level, whichever is higher. Levels stop at three. A brand new rook that takes a three-star tiger immediately gets three stars and a jewel collar. The star counter can keep rising after level three. Growth approaches 35% at higher counts. The base and the clickable squares stay fixed. The awards have no effect on legal moves or computer evaluation.
- When both creatures already have at least three stars, the winner becomes a Champion. Gold wings unfurl, a short chime plays and the star badge turns into a gold trophy. White Champions turn gold and Black Champions turn sapphire blue. The wings stay with that creature, including after promotion and on the bench. A lower-level beast can match a Champion’s level without inheriting the wings.
- The bench shows the latest arrival on the right. In portrait layouts it sits above the right side of the board. Open the bench to see all captured creatures in team order.
- Replaying existing moves reconstructs the roster and stars, including en passant, promotion, reload and undo. There is no new storage key. Reduced motion goes straight to the result, and illustrated mode provides an animated alternative when WebGL is unavailable.

## Creature upgrades

During the winner’s stretch the coat changes colour and new details emerge from the head, body and wing joints. Each piece can reach three regular levels and earn Champion wings. The base, chess symbol and team orientation stay the same. Open **Menu → Meet the beasts** to preview both teams at any stage without changing a game.

| Creature | Level one | Level two | Level three |
| --- | --- | --- | --- |
| T. rex | Flame crest | Ice horns | Jewel spikes |
| Brachiosaurus | Neck spikes | Ice plates | Jewel collar |
| Dragon | Sun horns | Ice wings | Crystal crown |
| Emperor penguin | Golden plumes | Ice armour | Crystal crest |
| Tiger | Spiked mane | Ice fangs | Jewel tiara |
| Mammoth | Gold guards | Ice tusks | Royal gems |
