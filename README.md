# Ripmonke

A gory VR ape sandbox that runs in the Quest browser. Swing your arms to move, spawn apes, take them apart, and bring friends in with a 5 letter code.

## Amethyst edition

Amethyst is the default **APE** for players and NPCs. The **FLESHY** player model and the hunter in **Be the Monster** use Amethyst’s body with crimson fur, banded horns, sharp claws, fangs and a blinking golden eye. **ROBOT** has the same animated face and a graphite coat. Its red lens shutters when the natural eye blinks. The mechanical right arm and both claw hands keep their own joints, sparks and cables.

The rig uses the game's original joints, collision shapes, skeleton, removable organs and damage system. Its new coat, chest and face fit around that anatomy.

1. [Play Ripmonke](https://keyoboy.github.io/ripmonke-v2/) on Quest or in a WebGL 2 browser. Press **F** to spawn an NPC on desktop.
2. Everyone in a room needs this version. Network protocol 33 lets everyone replay individual rib fractures, jaw damage and torn organ attachments. Reload the page before joining friends after an update.
3. Join or host a room. Press **T** or click the right stick, turn on **MY MIC** and grant microphone access. Use the in-game camera (**C**, then **X** to flip) to check your face. A headset or another device accessing the game over the network needs HTTPS for voice and WebXR.
4. Amethyst, Fleshy and Robot blink independently. The jaw follows local and incoming voice volume. Muting a player stops their voice animation for you. The game uses the existing voice stream and sends no face tracking data. NPCs retain their pain reactions.

The game uses prebuilt assets. To rebuild them, place the original model at `source/Amethyst.blend` locally. The Blender source is excluded from Git. Run these commands from the project root with Blender 4.3, NumPy and Pillow available to Blender.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/build_amethyst.py
python3 tools/build_fleshy.py  # requires NumPy
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/build_robot.py
npm test
```

Keep `assets/amethyst.json`, `assets/amethyst.bin`, `assets/amethyst.webp`, `assets/fleshy.json` and `assets/fleshy.bin` together with the original `ape` assets. The original assets supply the shared anatomy and the base for other forms. Robot also needs `assets/robot.json` and `assets/robot.bin`. Run `python3 tools/robot_eye.py` to rebuild just the lens and hinge from the existing Robot export.

## Play it

The files are plain web pages: no build, no installs. VR needs an `https://` address.

[Open the game](https://keyoboy.github.io/ripmonke-v2/) in the Quest browser and press **Enter VR**.

**After an update** everybody gets the new version as soon as they open the game again. GitHub Pages lets browsers use every file for ten minutes without asking; `sw.js` makes them ask each time, and only what changed is downloaded (`test/e2e/update.cjs` checks it against a server that answers the same way).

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
| Point | Grip, index finger off the trigger, thumb down | hold 1 |
| Thumbs up | Grip with your finger on the trigger, thumb off the buttons | hold 2 |
| Fist | Grip with your finger on the trigger, thumb on a button or the stick | hold 3 |
| Finger gun | Grip, index finger and thumb both up | |
| Roll over in the air | Right stick, once you are off the ground | Arrow keys |
| Voice chat | Press the right stick in | T |
| Camera | Press the left stick in | C (V changes the view, X flips it, B records) |
| Take what hangs on your arm | Squeeze it with the other hand | G |
| Fire the toy gun, squeak a plush or the duck, flashlight on/off, hold to talk on the walkie talkie | Trigger | Click |
| COOLSKI MENU | Y or X on the left hand | M |

- **Dislocate** by twisting a limb, or hold the body with one hand and pull with the other. **Keep pulling** to rip it off.
- **Chest** — Pull the grey belly away. Grip a rib on either side and pull to free it, or grab the sternum in the middle to remove the remaining cage. A hard blow can fracture one of the seven pairs under the skin. Removing rib 2, 3 or 4 from the top opens access to the lung on that side. The heart is behind the left ribs.
- **Organs** — Watch the chest to see the heart contract and the lungs inflate. A removed heart beats more faintly and stops over five seconds. Thin tissue resists a pull, stretches and snaps. The vessels move with each organ and broken bones expose the marrow.
- **Jaw and joints** — A hard chin hit loosens the jaw. Head motion and gravity swing it while the mouth still follows speech. Dislocated joints give under load and pull back when released.
- **Handprints** — Blood on your palms transfers to static floors and walls. Touch a fresh puddle to pick up more. Nearby puddles flow together and darken as they dry. These surface effects are drawn locally.
- **Head:** ripping it off pulls the spine out with it, and the spine dangles and swings.
- **Pain:** apes whimper, yelp and scream when you hurt them, then sit down and cry for a while.
- **Colours:** every ape you spawn gets a random fur colour that no other ape has yet. Players start purple and can change colour at the mall wardrobe.
- **Cheese mode** — Use the button on the title screen or press **T** on desktop or the **right stick** on Quest to open **Voice & Settings**. The desktop pause screen also has a toggle. This device remembers your choice. Loose pieces and organs become cheese wedges. Wounds, spray, handprints and puddles turn to melted cheese, and pops and squeaks replace injury sounds. The switch works during healing and leaves game physics, voice chat and other players’ views alone.
- **Gore:** punches split the skin and it keeps bleeding. Joints tear into strands, hanging skin and a bone end; blades leave a clean cut through skin, fat, muscle and marrow. Blood bursts out in heavy drops, pumps out of every stump for half a minute, splashes over the floor and the walls, soaks the fur around a wound, leaves a trail behind whatever is dragged along, and gathers in big puddles that dry slowly. Whoever did it gets bloody too: first the hands, then the arms, the chest and the face, until they heal. Blades stay bloody until you put them away.
- **Hard impacts** can break heads, torsos, arms and hands. Grab an ape by its side or a limb and swing it into the floor, a wall, another ape or a player. A hard throw still counts after release. A gentle set-down is safe. Ordinary grips work without a menu. The SLAM power also boosts throws and makes lower-speed impacts lethal.
- **Anatomy** stays with the part that contained it. A burst scatters raw tissue, loose bones and any organs still inside that section. A heart that has already been pulled out stays where you left it. Body damage is shared with everyone in the room. Other players keep their existing damage protections.
- **Flesh:** keep pulling a dislocated limb and the skin and sinew stretch, then snap string by string.
- **HEAD SMASH FIST** (mod menu, OTHER): one punch can burst the part you hit. A head impact releases the skull fragments, brain, eyes and jaw. In Floor is acid and Hexagon fall it works on players too, and knocks them out.
- **Yourself:** your own body bruises, opens up and comes apart the same way. Hit it, grab it with grip, or hold the trigger while swinging a blade. A torn-off arm stops working until you heal. Friends can't damage your body, only moderators can (below).
- **Healing** — Press **H** on desktop or **A or B** on the right Quest controller. Control returns immediately. Watch a lost arm grow from shoulder to fingertips over about three seconds. Bone forms first, followed by muscle and tissue, then skin and your original coat. Missing organs regrow inside the chest. Friends and the mirror show the same sequence. A fresh injury interrupts healing on the affected part.
- **Without a head** (torn off, cut off, cut in half or smashed) you go limp: you drop like a dead ape and look out from the ground, and your hands, buttons and feet do nothing until you press heal. Friends see you lying there, can drag you around, and can put the head back on, which gets you up as well. In Be the Monster and in rounds with HEAD SMASH FIST you lie there for about two seconds, then you are whole again and out of the round. The rule is `headless()` in `js/ape.js`, and every game works it out by itself from the body, so nothing extra is sent.
- **Face:** pull it off for the skull. Eyes, jaw, tongue and skullcap come out; the brain is under the skullcap.
- **SPEAR** (mod menu, BECOME MONSTER): steel spikes out of both fists instead of blades. Thrust them into an ape and it sticks; lift it, stack up to three, and pull back fast to drop them (mouse: hold the button to keep it on the spike). A hard thrust into another player takes the limb along.
- **HURT PLAYERS** (same page): grab, rip, slice and smash other players like apes, organs included. The host only allows it for moderators; the player heals as usual.
- **Menu tabs for moderators:** TELEPORT moves you, one player or everybody to any map without starting a round. It is also the only way into the **moderator den**, a hidden room with a board of who is where, and the **secret school**: a school at night with a corridor through all of it, from the maths room at one end to the gym at the other. It has a waiting room, a classroom, a science lab, a computer room, a maths room, an art room, a band room, a presentation hall with a stage, the principal's office, toilets, a library, a gym and a canteen, with the light of every lamp painted on. There are no apes in it and no pieces of any, apart from the ones moderators spawn there. `js/schoolplan.js` holds the floor plan and works out which rooms can be seen through the open doors, so only those get drawn. `js/schoolkit.js` is the toolbox everything is built with, `js/school.js`, `js/schoolwest.js` and `js/schoolarts.js` furnish the rooms, and `js/schoolart.js` draws the pictures of the old rooms. It is built in the background while the menu is open. A portal leads back to the forest. APES spawns an ape in the colour you pick right where you are, on every map, and switches ape AI on or off for the whole room. Apes stop at edges, die in the acid and are gone once they fall out of a map; you only see the ones on your own map. COINS gives anybody in the room, or yourself, an amount or infinite coins. In somebody else's room the host checks the moderator's signed card (`net.js`, `admin`), and whoever gets coins checks it again.
- **EFFORTLESS PICK UP** (mod menu, OTHER): nothing weighs anything in your hands. An ape keeps up with every swing, stays in one piece in one hand and flies far when you throw it. Two hands still rip it apart. The host only allows it for moderators.
- **PICK UP PLAYERS** (same page): squeeze the grip on another player and they go wherever that hand goes until you let go, or fly off when you throw them. They can look around and use their hands, but not walk away. The host only allows it for moderators, and the game of whoever gets picked up checks that as well. The rules are in `js/carry.js`.
- **Your body follows your head**: the torso leans when you look up or down or tilt your head, and swings along when you move. Everybody sees it. Numbers in `js/lean.js`.
- **FLY** (mod menu, OTHER): nothing pulls you down, and without steering you hover right where you are. Left stick flies where you look, either trigger rises, either grip sinks (not while that hand holds something, and a gun or the right-hand scanner in Blackout keeps its trigger). The right stick rolls you over like in any jump, and you stay the way you rolled until you roll back or land (mouse: WASD, Space, Z, arrow keys, Shift for fast). PLATFORMS do nothing while you fly. SPEED BOOST makes it faster. Every map has a ceiling (`TOP` in `js/areas.js`), because the next map is above it. Numbers in `SOAR` in `js/locomotion.js`.
- **SLAM** (mod menu, BECOME MONSTER): grab an ape or another player (they weigh nothing), then throw them or smash them down. Hard collisions with a wall, the floor or another player knock them out. Players can heal or are out if a round is on. Numbers in `js/slam.js`.
- **Desert Eagle** (mod menu, SPAWNS): one for each hand. Pull the trigger to shoot (mouse: click). A bullet bores a hole you can see through and goes on through up to four body parts. A headshot kills, and three holes take a limb off or burst a head. Players are only hit with HURT PLAYERS on. What a bullet does is in `js/gun.js`, what you see in `js/eagle.js`. The host only listens to moderators.
- **Badge**: the first time you open the menu it asks who you are: MODERATOR, ADMIN, OWNER or COMMUNITY MANAGER. Everybody sees that badge on the top left of your chest. All four open the same menu, the choice is remembered on this device, and BADGE at the bottom changes it. Only moderators can wear one. The models are in `source/badges`, `tools/build_badges.py` makes them small.
- **SOUNDBOARD** (mod menu): recordings that everybody on the same map hears, coming from the moderator who plays them. Muting that player in the voice panel mutes these too. To add one, put the .mp3 in `assets/sounds` and a line in `js/soundboard.js`.
- **MOD CENSOR BAR** (mod menu, OTHER): a black bar over your eyes that says MOD. Everybody sees it, and so do your videos, but it never blocks your own view. The host only allows it for moderators.
- **PLAYER MODELS** (mod menu): turn into **FLESHY**, the monster from Be the Monster, or the **ROBOT** (`source/Robot.blend`, converted by `tools/build_robot.py`). Everybody sees it, and both come apart like apes. Metal parts have cables and sparks instead of blood. The model stays on until you pick APE or lose the menu.
- **GIGAMONK** (`source/GigaChad.blend`, converted by `tools/build_giga.py`): only moderators can hand it out, on the moderator website under **Gigamonk**. It has the same insides as an ape, bent to fit, and keeps the player's own fur colour. It stays until a moderator changes the player back.
- **THRAGG** (`source/EmberPixel-Regal.blend`, converted by `tools/build_thragg.py`): handed out on the moderator website under **Thragg**, like Gigamonk. He has an ape's bones and organs inside, comes apart like one and wears a cloak that moves. Nobody has two of these bodies at once.
- **HELLO HELLO** (`source/hello/picture.webp`, cut out by `tools/build_hello.py`): handed out on the moderator website under **Hello Hello**. A red figure in black smoke whose music never stops. Nothing hurts him. Whoever he touches with a hand: their game stands still, whispers for 27 seconds and then crashes. It is only pretend: the page switches the game off and shows a button to start again. Whoever runs the room checks that it is really him. The code is in `js/hello.js`, and `test/e2e/hello.cjs` and `hellovr.cjs` try it out.
- **INVINCIBLE MODE**: also only on the moderator website. Nothing in the game hurts that player, and the hand of whoever hits them explodes.
- **OP MENU**: a second menu that moderators can give to any player, on the moderator website under **OP menu**. It opens with the same button, next to the mod menu, or alone for players who don't have that one.
  - **STOP AND PULL**: point at a player and hold the trigger (mouse: look at them and hold click). They stop where they are, fly over and hang in front of your hand until you let go. It works across the whole map, but not through walls and not on invincible players. The code is in `js/pull.js` and `js/carry.js`.
  - **FREEZE TOUCH**: whoever your hands touch freezes, like with **Freeze** on the website, and thaws when you touch them again. The server decides. Moderators can't be frozen, and what a moderator froze on the website only thaws there.
  - **FREEZE YOURSELF**: the same for you. The OP menu still opens then, so that you can thaw. `test/e2e/frosttouch.cjs` tries out both.
  - **BAN HAMMER**: spawns in the hand you choose. Whoever its head touches is banned until a moderator lifts it on the website. The server decides, so a changed game can't ban anyone. Moderators can't be banned, and an invincible player makes the hand that holds it explode. On apes it is just a very heavy hammer. The code is in `js/hammer.js`.
- **COMMUNITY MANAGER MENU**: another menu that moderators can give to any player, on the moderator website under **Community manager**. It opens with the same button, next to the other menus or alone. The code is in `js/manager.js`, its letters are Caprasimo; `test/e2e/manager.cjs` and, for headsets, `managervr.cjs` try it out.
  - **KICK**: throws a player out of the room, also without hosting. Kicking the host closes the room, so that takes two presses.
  - **BAN**: from the whole game, for 1 day, 1 week, 5 weeks, 1, 2, 3 or 5 months, or permanently. The server decides. Moderators can't be banned, and the website shows every ban with a button to lift it.
  - **ANNOUNCE**: a typed message at the top of the screen of everybody in the room, or of one player.
  - **ENTITIES**: become **HELLO HELLO**, and change back. Whoever a moderator turned into him on the website only changes back there.
- **The menu** is behind the door in the hollow tree at the clearing. Hold your hand on the scanner beside it (or click it). The door opens for Meta names listed under `MODERATORS` in `wrangler.toml`; the name comes from Meta through the Store app, so typing it doesn't help. For everybody else the scan asks the moderators: the scanner shows a code, and on the moderator website they allow or deny it under **Authorizer**. After a yes the door opens by itself. Shutting it locks it again.

## PC VR

Open the page in Chrome or Edge on a Windows computer with a headset connected, and press **Enter VR**. Firefox cannot do VR.

1. Start what connects the headset: Quest Link, Air Link, Steam Link or Virtual Desktop for a Quest, SteamVR for an Index, a Vive, a Pico and most others. The page notices a headset that turns up later.
2. If the button never changes to Enter VR, Windows uses another program for VR. SteamVR: Settings, OpenXR, "Set SteamVR as OpenXR runtime". Meta Horizon Link: Settings, General, "Set Meta Horizon Link as active". Then close every browser window and open the page again.

The hints and the HOW TO PLAY board name the buttons of the controllers in your hands. Touch controllers (Quest, Rift, Pico, Reverb G2, Cosmos, Focus) work as in the table above. The others:

| | Valve Index | HTC Vive wands | Windows Mixed Reality |
|---|---|---|---|
| Turn, roll over in the air | Right stick | Press the right pad on its left or right half; in the air anywhere but the middle | Right stick |
| Grab | Squeeze, beyond just holding it | Grip buttons | Grip |
| COOLSKI MENU | A on the left | Middle of the left pad | Left touchpad |
| Heal yourself | A on the right | Middle of the right pad | Right touchpad |
| Camera | Left stick in | Bottom of the left pad | Left stick in |
| Voice chat | Right stick in | Bottom of the right pad | Right stick in |
| Fly, swim and swing | Left stick | Rest your thumb on the left pad | Left stick |

A browser on Windows can need a second for every shader. `js/patience.js` leaves out whatever is not ready yet instead of waiting for it, because dozens of them in a row froze the page until Edge said that it isn't responding. The title page says how far it is, and a map you go to stays dark until its picture is complete. Headsets do the same, and they also get everything that only turns up later (torn flesh, clothes, messages) ready while loading. `js/meanwhile.js` keeps one of each of those for good, because a shader goes with the last thing that uses it: every arm that came off used to need a new one in the games of everybody in the room at once. Checked by `test/e2e/smooth.cjs`. Laptops with two graphics cards move to the card of the headset before anything is drawn, and `js/keep.js` has copies of everything painted, because such a move and a crash wipe it.

The window on the computer shows what the player sees, about 30 times a second. When that costs the headset frames, it draws less often or stops. Esc in that window leaves VR. `js/pads.js` reads the controllers, `js/mirror.js` draws the window, and `js/headset.js` says what is wrong when no headset turns up or VR does not start. Checked by `test/e2e/pcvr.cjs` with emulated controllers.

## The forest

A circle 92 metres across, inside a wall of sharpened logs that nobody gets past, however high they climb.

- **The giant tree** stands in the middle, and everybody starts inside it. The HOW TO PLAY, HOST A ROOM and REPORT A PLAYER boards hang on its wall, next to the computer for public lobbies and the GAME MODES portal. The hole in its floor leads to the caves (below). Pegs lead up to a knothole, and shelf mushrooms outside to a balcony and a crow's nest.
- **The clearing** south of it has the red button that spawns apes, the hollow tree with the moderators' door, the treehouse and the marble stairs to Amethyst Mall.
- **Further out** paths lead to a waterfall, a camp fire, standing stones, giant mushrooms, old bones, a hollow log to crawl through and a walkway high up in the trees.

`js/land.js` holds the ground, the paths and the edge, `js/bigtree.js` the giant tree, `js/wilds.js` the wall and the places to find. The forest is cut into squares, and `forest.look()` leaves out what is too far away to matter or hidden behind the walls of the giant tree.

## The caves

Jump into the hole in the floor of the giant tree. Bars cover it for the first few seconds, until the caves have loaded. Moderators also get there with TELEPORT in the mod menu (CAVES, LAB, LEVEL 3 OF THE MINE, CRASHED SAUCER or NERITE RIFT). Setting `OPEN` in `js/caveplan.js` to `false` nails the hole shut again, under a sign that says SOON™.

- **The drop:** a hundred metres straight down, about five seconds, into a deep pool.
- **Swimming:** pull the water back with your hands, or steer with the left stick (mouse: WASD where you look, Space up, Z down, Shift faster). Strokes and the stick together are the fastest. Deep in the water your hands slide along the rock, unless you are slow or pull on it. You float when you do nothing, and never run out of air.
- **Chains to swing on:** 34 of them hang around the pool, over the canyon with the broken bridge, in the flooded cave and over the lava. Grab one and you hang from it. Headset: push the left stick to swing yourself on, pull yourself up hand over hand, let go to fly off. Mouse: hold Q or E while you look at one, WASD swings, Space and Z climb up and down. Friends see the chain move with you.
- **The mine train:** get in a cart and it leaves after four seconds, jumps a broken bridge and stops deep down. The bell at each end calls it, or sends it off at once. An empty train goes back up by itself. Apes in a cart ride along.
- **Two keycards:** the blue one lies in a tunnel at the bottom of the flooded cave (the lights on the rope lead there from the jetty), the red one floats on the lava in a miner's hat. Take one and it hangs on your chest, where everybody sees it. Leave the room or the caves and it goes back to its place. Lava puts you back on the last safe ground.
- **The blast door** opens for everybody once both cards are in their readers. Behind it is **Lab 13**: the flesh monster and the failed ones in their tanks, one of them burst open; the robot workshop, and an empty cell with its glass smashed. A portal in the cold store leads back to the forest. When everybody has left, the door shuts and the cards go back.
- **The key and the gate:** a key lies in the burst tank of the lab. It opens the padlock on the iron gate at the last station of the mine train, for everybody.

### Level three of the mine

Behind the gate the tunnel goes on down to halls of lava falls, an underground lake, glowing mushrooms and a sea of lava. A portal at the camp leads back to the forest.

- **Chains:** 39 more hang from the roof, across the canyon and between the ledges.
- **The pickaxe:** take one out of the old cart at the camp. It hangs on your back; grab it over your shoulder (mouse: G takes it in your hand, click swings it).
- **Gems:** four blows break a crystal, and after three minutes one grows somewhere else. Where they grow is drawn anew for every room, and again once everybody has left the caves. Every player gets their own gems. The machine at the camp buys them: amethyst 10 coins, topaz 15, emerald 20, sapphire 25, ruby 35, diamond 60. Your bag is kept on your device, like your coins.
- **The flying saucer:** it crashed into the far hall. Pull the lever next to the door and the ramp comes down. Inside are a bridge, a lab, sleeping pods, the core, a hold with what they took along, and a room full of eggs.
- **The boulder and the pit:** in the dark corner behind the saucer, next to the tunnel to the crystal garden, a boulder lies on a big pit. There are two pairs of hand prints on it, a blue one and an orange one. Two players put both hands on a pair each and push (mouse: click a pair), and after a moment it rolls away and drops into a hollow. Under it a pit with a path that winds up its wall leads into the tunnel to the Nerite Rift. When everybody has left the caves, the boulder lies on it again.
- **The Nerite Rift:** twenty-five flooded rooms, down to 270 metres under the lake in the first one. Swim down through the tunnels between them (strokes, or the left stick; mouse: WASD, Space and Z). Nobody runs out of air. Waterfalls come down into the lake, four air pockets let you breathe, light falls in through the cracks, and volcanoes, lava and black smokers wait at the bottom. About 1,500 fish of eleven kinds live there in schools and get out of the way of your hands. Lava puts you back on the last safe spot, and so does ending up inside the rock. The portal on the shore leads back to the forest.
- **Ores of the Rift:** the normal gems grow down there too, and five more. The outer caves have black blood crystal (common, 20 coins), blood crystal (uncommon, 40) and opal (rare, 70), the volcanoes volcano crystal (very rare, 109), and the deep faults stardust (extremely rare, 250). A second machine at the shore buys all of them.
- **Sea scooters:** four hang in two racks in the shallow water near the shore. In a headset, close both hands around the grips: it pulls you where you point it. Pull the left stick back to brake, let go with one hand to stop. Either trigger folds a drill arm out on each side, and those mine ores under water. With a mouse: click one to take it, W drives where you look, S brakes, hold the left button for the drills, G lets go. One that was left somewhere hangs in its rack again after 75 seconds.

The rules are in `js/caverules.js`, the train in `js/train.js`, and `js/caves.js` ties them to the game. Level three has its own: `js/minerules.js`, `js/mines.js`, `js/pick.js` and `js/boulder.js`. The ores of both levels are in `js/ores.js`, `js/oreplan.js` says how often each kind grows where, and `js/orespots.js` lists the 220 places on the rock, found by `tools/caves/ores.mjs`. For the sea scooters `js/scooterplan.js` has the measures, `js/riftrules.js` who holds which one, and `js/scooters.js` the riding and drilling. `tools/caves/regear.mjs` makes only the scooters, tools and ores in the level files anew, without the rock. `tools/caves/relight.mjs` takes dark patches out of their rock: corners inside of other rock get the light of the ones in the open. Everything you see of the caves is one file, `assets/caves.bin`, with its light already worked out, so the caves are lighter to draw than the forest. `tools/caves/build.mjs` makes it from code: `field.mjs` is the shape of the rock, `fill.mjs` and `deep.mjs` what stands in it, `ropes.mjs` where the chains hang (they move, so `js/chains.js` draws them), `lab.mjs` the lab. It is downloaded in the background right after the game starts (8 MB), and its shaders are prepared one a frame, so that nobody feels it. The Nerite Rift is a third file, `assets/rift.bin` (11 MB), made from a map built in Blender: `tools/caves/rift_export.py` reads the map, `riftrock.mjs` turns it into a level, `passage.mjs` digs the tunnel, and `shoals.mjs` finds the ways for the fish. `js/riftplan.js` says where everything in it is, `js/rift.js` ties it to the game, and `js/fish.js` draws the fish, all of them on the graphics card. It is only downloaded once the boulder is gone or somebody gets near. Level three is a second file, `assets/abyss.bin` (6 MB), made by `abyss.mjs`, `abyssfill.mjs`, `gateway.mjs`, `saucer.mjs`, `pit.mjs` and `boulder.mjs` (`way.mjs` then measures how the boulder rolls over the new rock); it is downloaded once you are in the caves.

## Game modes

The portal in the giant tree leads to a room with more. Walking in starts a 10 second countdown; friends can join until it ends. The last one left wins. Alone you play for time. Y (or M) opens the admin menu there too, with a button to leave the round; players who have not unlocked it press Y twice to leave. Mods work in rounds: Super Punch shoves harder and Blades reach further, and both take more health.

- **Go Karting** has three circuits, free driving and races with friends. Look for the yellow and red portal on the right.
- **Parkour:** no rounds, just three levels of crates, logs, ledges and beams over a void. Falling puts you back at the last flag; your best times are kept on your device. `LEVELS` in `parkour.js` lists every stop, and a test walks and jumps through all of them.
- **Floor is acid mode:** a desert canyon where the acid never stops rising. Run up the spiral paths, cross the bridges, and punch the others: punches shove and take health.
- **Blackout:** a pitch-black facility, 129 m across. Hold the right trigger (or left click) to paint dots with your lidar. A or B (or right click) does a big scan, which the hound can hear. It also sees you, and gets faster.
- **Hexagon fall:** four floors of tiles that drop half a second after you touch them. Punches shove.

The rules are in `js/rounds.js`. `tools/build_hound.py` makes the hound from `source/Hound.blend`, which is not in the repository.

## Go Karting

Go through **GAME MODES** in the giant tree, then **GO KARTING** on the right. Choose **Sunbay Circuit** (easy), **Copper Canyon** (medium) or **Neon Heights** (hard) on the garage board.

- **Free Drive** puts you in a kart immediately. You can also walk up to a kart and press **E** or squeeze a grip. Practise for a best lap, or press **Enter** or the right controller's **A** button to join the grid.
- **Race with friends** by joining the same room with a friend code first. Pick **Enter Grid** on the same circuit. Friends will see **Join Race** and the number waiting. Once everyone is seated, any driver can start the four-second countdown. Up to six drivers can race for three laps. A single driver can race the clock.
- **Drift** by steering at speed and holding the drift control. Release when the gauge says **RELEASE!** for a boost. The turquoise arrows on the road give you a boost too. The minimap marks your kart in yellow.
- Drivers who miss the start can free drive or race another circuit. When the leader finishes, the other drivers have up to 45 seconds to finish. The results show finishing order and times, then everyone returns to the garage.

| Action | Desktop | Quest |
| --- | --- | --- |
| Accelerate | W or up arrow | Right trigger |
| Brake and reverse | S or down arrow | Left trigger |
| Steer | A / D or left / right arrows | Left stick |
| Drift | Hold Space | Hold either grip |
| Join grid or start | Enter | A or B |
| Reset kart | R | Push right stick up |
| Change view | V toggles chase and cockpit | Seated view with head tracking |
| Return to garage | X | Y |

## Friends

Walk to the board on the wall of the giant tree. **Host a room** shows a code; your friend picks **Join a friend** and types it. Up to 6 players. The host's headset runs the apes, so the room closes when the host leaves.

## Be the Monster

Go through **GAME MODES**, then **BE THE MONSTER**. You wait in a closed room in the backrooms.

- **Heads:** the monster smashes the head of whoever it catches. A swung fist reaches further than a touch and works at once. A touch takes about a third of a second.
- **Picking up:** the monster squeezes the grip on a player and carries them off, as light as a feather. Whoever hangs in its hand only dies from its other fist or its teeth, and it can also throw them. Nobody has to switch anything on for this.
- **Computer:** there is one here and one in the giant tree, next to the portal. It joins a public lobby with up to 20 players. Anyone can be in there, and players' devices connect to each other directly, so they can see each other's internet address. You can also play with friends in a normal room.
- **Red button:** picks a random monster after 5 seconds. The others get a 12 second head start, then have to survive 4 minutes. The monster catches by touching. Alone, you get a practice round as the monster.

## Coins and cosmetics

Winning Be the Monster pays 150 coins. The other modes pay 10 coins for every 10 seconds you last. Coins and purchases are saved in your browser.

Follow the COSMETICS signs to the clearing and take the marble stairs down to **Amethyst Mall**. Hats are on the left. Face and body items and accessories to hold are on the right. Click the **BUY** button under the item or press it with a fingertip in VR. The purchase equips immediately.

Walk around the amethyst to the **Fitting Room** at the far end. The mirror shows your own movements and outfit. Use the wardrobe on the left to put on or take off owned items and the colour swatches on the right to change your fur for free. Take the same stairs back to the forest.

- **Hats:** party hat 80, headband 90, top hat 120, bunny ears 250, durag 300, miner's helmet 500, crown 700, Gigamonk helmet 1200, golden ape skull 3000.
- **Face and body:** sunglasses 50, tie 100, bandana 110, ski mask 350, gold cape 1500.
- **To hold:** fork 60, rose 75, wrench 150, toy gun 400, mini monk plush 600, mini Gigamonk plush 900. They hang on your forearm (fork, wrench and toy gun on the left, the others on the right). Squeeze one with your other hand to take it, let go to put it back; on a computer G goes through what you have. The trigger or a click makes a BANG! flag jump out of the toy gun, and a plush squeaks.
- **New arrivals** (a bay of their own): squeaky duck 130, propeller hat 160 (spins faster the faster you go), flashlight 200, walkie talkie 450, mini Fleshy 1400. The flashlight goes on and off with the trigger and everybody sees its light, except in the blackout, where it stays dark.
- **Mini Fleshy** rides on your left shoulder, blinks, dances and waves to nearby players. Squeeze either grip next to him to lift him. Open your palm to carry him and turn it over to let him swing from your finger. Lower your open hand to the floor to let him follow you. Grip him again to pick him up, then bring him back to your shoulder with your hand open. On desktop, **P** picks him up or puts him down, holding **R** tips your palm and **Shift + P** returns him to your shoulder.
- **Walkie talkie:** hold it and keep the trigger (or the mouse button) down to talk to everybody in the room who wears one, on any map. **MY MIC** has to be on. Muting a player mutes their radio too. Nothing goes out on the radio while the button is up.

**The secret vault:** the right side of the Fitting Room mirror is no glass. Walk through it. What stands in there is earned, not bought: the **dismembered arm** is for ripping your own arm off 100 times (the sign counts along). Three more places are free: give an item in `ITEMS` (`js/wallet.js`) a `feat`, call `wallet.did(id)` when it happens, and it gets the next pedestal by itself. Items from `LATE` on travel between players in a second number.

You can wear one thing on your head, eyes, face, neck and back, and one on each arm. What there is and what it costs is in `js/wallet.js`, how it looks in `js/closet.js`, and how it is held in `js/props.js`.

## Sewing things back on

Grip a torn-off piece, hold it where it came from, and it goes back on. Works for limbs, heads, slices, faces, bellies and organs, on apes and on yourself. A piece only fits its own body, and a dead ape stays dead.

Codes go through the free public PeerJS service, and players then connect to each other directly, which means players' devices can see each other's internet address. Only play with people you trust. Some strict school or work networks block this.

**KICK** and **BAN** in the mod menu work for the host and for every moderator in the room. When a moderator isn't the host, the host's game checks with the server's signature that they are one, and then does it. They can kick the host too (press twice), which closes the room, but not ban the host, and moderators can't throw each other out. A ban counts for the rooms of that host. It sticks to that friend's browser for 1-5 days, so clearing browser data gets round it.

## The look

Every menu, sign and label is drawn by `js/theme.js`: colours, fonts, dirty slabs, dripping letters. Change a colour in `C` there and the whole game follows. The fonts are Rubik Wet Paint and Oswald, in `assets/fonts` with their licences (SIL Open Font License). The gore is in `js/meat.js` (shapes of torn and cut flesh), `js/gore.js` (how it looks) and `js/blood.js` (blood on the ground, mist, scraps and guts). How much blood comes out of what is in `event` in `js/fx.js`; `test/blood.test.js` keeps it plentiful and quick to draw.

## Voice chat

Press the right stick in (or T) for the voice panel: **MY MIC**, **HEAR OTHERS** and a mute button for every player. The microphone is off until you switch it on, and your choice is remembered. Players within about 26 metres in the same place hear you, and voices come from the speaker's head. A name turns green while its player talks. Voices go directly between players (WebRTC, up to 9 at once) and stay out of recorded videos. Nobody hears you while the Quest menu is open or the headset is off.

## Camera

Press the left stick in to hold the camera. Pick **first person**, **shoulder**, **in my hand** or **stays put**, press **RECORD**, and put the camera away with the stick if you like: a small red light shows it is still recording. Videos are 1280×720 with the game's sound, up to 5 minutes each, and never leave the device by themselves.

**In my hand** puts the camera on a stick in your left hand (the right one when the left is gone). Pull the trigger of that hand, or press FLIP, and it turns around to film you: it finds your face, keeps the picture level, and its screen always faces you. That hand still walks, but doesn't grab or punch. Friends see the camera too, where it looks, and its red light while you record.

**Stays put** leaves the camera floating wherever you want. It appears in front of you, filming you. Grab it with the grip of either hand (or stand close and hold Q or E), carry it, and let go: it stays exactly there while you walk off, with the panel closed too. The trigger of the hand that holds it (or FLIP, or X) turns it around, and BRING IT HERE fetches it. It comes along when you go to another map. Friends see it standing there. The code is in `js/camera.js` and, for friends, `js/tripod.js`.

Browsers record MP4 as a chain of one-second clips, and many galleries only play the first one. `js/whole.js` turns every recording into one ordinary video with its real length, without touching picture or sound, and also repairs videos that were made before.

**SAVE** puts a video in the Downloads folder. Every video is also listed on the title screen, with Save, Share (where the browser can) and Delete. They are MP4 where the browser can make one, otherwise WebM. The code is in `js/film.js`, `js/camera.js` and `js/vlog.js`.

## Changing things

- `js/interact.js` `TUNE`: how hard it is to punch, dislocate and rip
- `js/locomotion.js`: jump strength, arm length
- `js/land.js`: the shape of the forest, where everything in it is, and the edge nobody gets past; `js/forest.js`: what grows there
- `tools/build_school.cjs`: the pictures of the school's west wing. `tools/school_pictures.js` draws them; rebuilds `assets/school2.webp` and `js/schoolart2.js`
- `tools/caves/build.mjs`: the caves and the lab. Needs `meshoptimizer` and a few minutes; rebuilds `assets/caves.bin`, or with `LEVEL=3` in front the third level, `assets/abyss.bin`, or with `LEVEL=4 RIFT=folder` the Nerite Rift, `assets/rift.bin` (the folder comes from `rift_export.py`). In those two levels the rock is solid exactly the way it is drawn, and stones that would hang in the air are put back against the wall (`settle.mjs`). `test/terrain.test.js` checks the finished files: your hands stop where you see the rock, nothing invisible is solid, nothing floats, and there is no hole where you arrive
- `js/abyssplan.js`: what the gems and ores are worth, and where the lava, the lake and the saucer are; `js/oreplan.js`: how rare each one is and where it grows; `js/minerules.js`: how many blows a crystal takes and how soon another one grows; `DRIVE` in `js/scooters.js`: how fast the sea scooters go
- `tools/build_assets.py`: the skeleton and organs. Needs `pip install bpy`; rebuilds `assets/` from `source/`

## Tests

`npm test` runs the rules and physics. `test/e2e/` drives the real game: `vr.cjs` in an emulated Quest 3 (needs `iwer`), `pcvr.cjs` with emulated PC headsets, in parts (`start`, `wand`, `index`, `motion`, `screen`), `pockets.cjs` for what you wear and hold, `gadgets.cjs` for the flashlight, the walkie talkie and the vault (three players, needs `peerjs`), `friends.cjs` with two browsers (needs a local `peerjs` server, like `smooth.cjs` (nothing makes everybody's game stand still at once, in three parts: `shaders`, `boards`, `headset`), `party.cjs`, `modes.cjs`, `monster.cjs` and `voice.cjs`; give those last two their own server, because both use the public lobby), `models.cjs` (the player models), `apes.cjs` (apes on every map), `limp.cjs` (players without a head, also alone and in the emulated headset), `fly.cjs` (flying), `invincible.cjs` (invincible players and the website's tab for them), `op.cjs` (Thragg, the OP menu, pulling and the ban hammer, with the website; `opvr.cjs` is the same menu in the emulated headset), `stays.cjs` (the camera that stays put, and repairing old videos), `gun.cjs` (the Desert Eagle and SLAM, same servers), `carry.cjs` (players in somebody's hand and the soundboard, also in the emulated headset) and `vlog.cjs` (the camera in a hand and the MOD bar) with three, `forest.cjs`, which starts in the giant tree, uses everything in there, walks out of it and throws itself at the wall in every direction, `school.cjs`, which walks into every corner of the school and checks that nobody gets out, that it is never too much to draw and that no room is missing from a view, `camera.cjs`, which records and saves real videos, `caves.cjs`, which falls down the hole, swims, rides the train, finds the cards and opens the door, in parts (`desk`, `cards`, `life`, `ride`, `bells`, `scoop`, `room`, `friends`, `hole`, `swing`, `hang`, `pair`, `vr`), `deep.cjs`, which unlocks the gate, mines and sells gems and opens the saucer (`key`, `gems`, `ship`, `far`, `room`, `pit`, `hole`, `roll`, `push`, `vr`), `rift.cjs`, which walks down to the Nerite Rift and swims through it (`way`, `back`, `swim`, `rooms`, `room`, `vr`), `scooters.cjs`, which rides the sea scooters and drills for ores (`desk`, `ores`, `room`, `vr`), and `mouse.cjs`. `account.cjs`, `authorizer.cjs`, `giga.cjs` and `smite.cjs` also need the server from `server/`, started fresh for each of them.

## Reports and bans

The **REPORT A PLAYER** board in the giant tree lists everyone you played with in the last hour. A report bans that player from playing online for a day and shows up on the moderator website. Moderators can't be banned this way.

The ban hammer from the OP menu bans a player until a moderator lifts it. Community managers ban for a day up to for good.

On the moderator website, under **Smite**, a moderator can look up any player by name and hit them with a giant lightning bolt. Everybody on the same map sees it. The player's game freezes and they are banned for a day, until a moderator presses **Lift ban**. The code is in `js/storm.js`.

Under **Freeze** a moderator can freeze any player: frost covers them, icicles grow from their chin, arms and hands, and they can't move until somebody presses **Thaw**. They can still look around and talk, and nobody can move or hurt them. It is no ban. The code is in `js/frost.js`; `test/e2e/frost.cjs` and, for headsets, `test/e2e/frostvr.cjs` try it out.

Names from Meta, the scanner, reports and bans need the server in `server/` (see its README) and its address in `js/config.js`. Without it the game and friend codes still work, but the scanner lets nobody in.

## Store app

`android/` is the app for the Meta Horizon Store. `app.webmanifest` and `icons/` belong to it.

## When the graphics card gives up

`js/power.js`: if the browser takes the graphics card away in the middle of the game, the picture comes back by itself, and on a computer the game stays lighter from then on (a button on the title page undoes that). The second time within ten minutes it goes straight to the lightest graphics there are, because browsers only allow this a few times. Slow computers also get a coarser picture while playing. Whoever was made lighter by the shaders that Windows refused (see below) got full graphics back once.

`js/refusal.js` knows what Chrome and Edge do next, and the title page or the black page in the game says what helps:

- Lost twice within two minutes: the whole website may not draw until they are over. The game counts down and goes on by itself. Only the reload button of the browser (F5) is quicker, a button in the page can't do it.
- Lost three times: 3D is off everywhere until the browser itself starts again. Closing its windows often isn't enough, `edge://restart` or `chrome://restart` is.
- **Copy details** has what the browser said, the graphics card and what the player was doing each time. It stays on that computer unless the player sends it.

### Shaders that Windows refuses

Browsers on Windows hand every shader to Microsoft's compiler, and that one refuses some which every other system takes. The browser calls it a success all the same, but then tries again at every single draw. That takes about 20 ms each time, draws nothing, and keeps the graphics of the whole browser busy. It happened to the skin of the apes, because of a `discard` inside a loop.

- `test/shaders.test.js` fails when a shader has a `discard` inside a loop.
- On a computer `js/patience.js` reads what the browser wrote about each shader the first time it is used. One that was refused is never drawn with: whatever needs it keeps its plain look from `js/meanwhile.js`.
- `js/stage.js` asks for everything three.js may want from the browser before the first shader, because browser version 159 can crash when that comes while it is still busy with one.

Checked by `test/e2e/graphics.cjs` with its parts `skin`, `refused`, `lost`, `crash` and `off`. The last two really crash the graphics of the browser.
