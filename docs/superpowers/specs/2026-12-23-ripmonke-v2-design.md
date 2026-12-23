# Ripmonke V2 design

**Intent.** A gory VR ape sandbox for the owner and friends: Gorilla Tag arm movement, apes that come apart down to the organs, friend codes, hidden admin menu.

**Constraints.** Runs in the Quest browser (WebXR) from static HTTPS hosting, no build step. Uses the supplied EmberPixel ape for every player and ape. Cannot be tested on a real headset here.

**Approaches.** (1) WebXR + three.js: open a link and play, testable here. PICKED by the owner. (2) Unity project: installable, but cannot be built or tested here.

**Forest lobby.** Climbable trees and branches, stumps, rocks, ferns, mushrooms, stream, fog, light beams.
**Movement.** Hands push off ground, walls and trees. No joystick walking.
**Apes.** Spawned from a stump button; stagger and ragdoll.
**Gore.** Punches bruise and bleed. Twisting a joint dislocates it; pulling harder rips it off, leaving bone and a stump. Chest tears open to ribs, heart, lungs, liver, stomach, guts, each grabbable. Skull under the face.
**Multiplayer.** Host gets a short code; friends enter it. Same apes and gore for everyone.
**COOLSKI MENU.** Opening the tree door unlocks it on the hand; black and neon blue.
- Kick / Ban: target, reason, pop-up keyboard, 1-5 days for bans. Host only. Ban is per device and evadable.
- Other: Platforms, Speed Boost, Long Arms, Super Punch.
- Become Monster: Become Blades grows hand blades that slice apes at the swing plane.

**Builder's calls.** three.js; PeerJS public broker for codes, host-authoritative; custom Verlet/rigid physics; desktop mode for testing without a headset.
**Non-goals.** Store release, accounts, dedicated servers.
