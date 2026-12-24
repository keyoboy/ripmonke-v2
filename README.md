# Ripmonke V2

A gory VR ape sandbox that runs in the Quest browser. Swing your arms to move, spawn apes, take them apart, and bring friends in with a 5 letter code.

## Play it

The files are plain web pages: no build, no installs. VR needs an `https://` address.

**Online:** https://keyoboy.github.io/ripmonke-v2/ (works once GitHub Pages is on: Settings > Pages > Deploy from a branch > `main` > `/ (root)` > Save). Open it in the Quest browser and press **Enter VR**.

**On this computer (mouse play):** `npm start`, then open http://localhost:8080

## Controls

| | Headset | Mouse |
|---|---|---|
| Move | Push off the ground, trees and rocks | WASD, Space, Shift |
| Turn | Right stick | Mouse |
| Punch | Swing | Click / right click |
| Grab | Grip | Hold Q / E |
| Pull, twist | Move or turn your hand | Wheel, R |
| Spawn ape | Red button on the stump | F, or click the button |
| Heal yourself | A or B on the right hand | H |
| COOLSKI MENU | Y or X on the left hand | M |

- **Dislocate** by twisting a limb, or hold the body with one hand and pull with the other. **Keep pulling** to rip it off.
- **Chest:** pull the grey belly off, then the ribs, then the heart and lungs. Guts, liver and stomach come out once the belly is off.
- **Head:** ripping it off pulls the spine out with it, and the spine dangles and swings.
- **Pain:** apes whimper, yelp and scream when you hurt them, then sit down and cry for a while.
- **Colours:** every ape you spawn gets a random fur colour that no other ape has yet. Players stay purple.
- **Flesh:** keep pulling a dislocated limb and the skin and sinew stretch, then snap string by string.
- **Yourself:** your own body bruises, opens up and comes apart the same way. Hit it, grab it with grip, or hold the trigger while swinging a blade. A torn-off arm stops working until you heal. Friends can't damage your body.
- **Face:** pull it off for the skull. Eyes, jaw, tongue and skullcap come out; the brain is under the skullcap.
- **The menu** is behind the door in the big tree. The door only opens when you type the right code on the keypad beside it, and shutting it locks it again. The code is `CODE` in `js/keypad.js`.

## Friends

Walk to the board. **Host a room** shows a code; your friend picks **Join a friend** and types it. Up to 6 players. The host's headset runs the apes, so the room closes when the host leaves.

Codes go through the free public PeerJS service, and players then connect to each other directly, which means players' devices can see each other's internet address. Only play with people you trust. Some strict school or work networks block this.

Kick and Ban only work for the host. A ban sticks to that friend's browser for 1-5 days, so clearing browser data gets round it.

## Changing things

- `js/interact.js` `TUNE`: how hard it is to punch, dislocate and rip
- `js/locomotion.js`: jump strength, arm length
- `js/forest.js`: the map
- `tools/build_assets.py`: the skeleton and organs. Needs `pip install bpy`; rebuilds `assets/` from `source/`

## Tests

`npm test` runs the rules and physics. `test/e2e/` drives the real game: `vr.cjs` in an emulated Quest 3 (needs `iwer`), `friends.cjs` with two browsers (needs a local `peerjs` server), and `mouse.cjs`.
