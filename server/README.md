# Ripmonke server

Knows who is who, keeps reports and one-day bans, remembers who may use the mod menu, the OP menu or the community manager menu and who is Gigamonk, Thragg, Hello Hello, invincible or frozen, lets moderators smite players, and shows the **Ripmonke Moderator Notifier** website. It runs on Cloudflare's free plan.

## Put it online (about ten steps, once)

1. Make a free account at https://dash.cloudflare.com.
2. Open **Workers & Pages**, press **Create**, and choose to import a repository from GitHub. Pick `ripmonke-v2`.
3. Name it `ripmonke-v2`, the same as `name` in `wrangler.toml`. Leave the root directory and the build command empty. The deploy command is `npx wrangler deploy`.
4. Press **Deploy** and wait. You get an address like `https://ripmonke.yourname.workers.dev`.
5. In the Worker's **Settings**, find **Variables and Secrets** and add three with type **Secret**:
   - `MOD_PASSWORD`: a long password you make up. Moderators use it to log in to the website.
   - `META_APP_ID`: the App ID from your app's **API** page in the Meta Horizon Developer Dashboard.
   - `META_APP_SECRET`: the App Secret from the same page. Never share it.
6. Put the address in `js/config.js`: `export const SERVER = 'https://ripmonke.yourname.workers.dev';`

## Moderator notices

Moderators open the server's address, log in with `MOD_PASSWORD` and press **Turn on notices**. The browser then shows a notice for every report and every request for the mod menu, even when the page is closed. On an iPhone the page has to be added to the home screen first.

## Authorizer

Players who are no moderators can ask for the mod menu: they hold a hand on the scanner in the game, and it shows them a four-digit code. The request appears on the website in the **Authorizer** tab.

- **Allow** opens the door for them, by itself if they are still playing. It lasts until somebody removes it.
- **Deny** says no. They can ask one more time, whenever they like. A second no is final, but you can still allow them later, under **Denied**.
- Allowing somebody gives them their one more request back, in case the menu is taken away again.
- **Remove access** takes the menu away again, within about two minutes if they are playing.

Names from the Quest app are confirmed by Meta. Browser players type any name they like, so ask them for the code before you allow it. Their access belongs to that one browser and is lost when they clear its site data. Players in this list can still be reported and banned. Names under `MODERATORS` never have to ask and can only be removed there. Entries go away after 90 days without playing.

## Gigamonk

The **Gigamonk** tab lists who is playing now and who played in the last 7 days. **Turn into Gigamonk** gives a player that body, and **Change back** makes them an ape again. Everybody they play with sees it.

- It takes a second or two. If the game's line to the server is down, up to two minutes. Players who are not playing get it the next time they do.
- It stays until somebody changes it back. Entries go away after 90 days without playing.
- It says nothing about what a player may do: a Gigamonk doesn't get the mod menu.
- The player's game shows the server's signature to the others, so nobody can give themselves the body.

## Thragg

The **Thragg** tab works like Gigamonk's: find a player, press **Turn into Thragg**, and **Change back** to undo it. Whoever you choose stops being Gigamonk, and the other way round.

## Hello Hello

The **Hello Hello** tab works the same way. Whoever you choose becomes him, with his music, until you press **Change back**. The games of players he touches freeze, whisper and crash. They can start again right away, and nobody is banned.

## Community manager menu

The **Community manager** tab gives a player a green menu in the game. **Make community manager** turns it on within a second or two, **Take it away** turns it off again. With it they can kick players out of their room, ban them from the whole game (1 day, 1 week, 5 weeks, 1, 2, 3 or 5 months, or permanently), show a typed message at the top of the screens in their room, and turn into Hello Hello and back.

- They can't ban or kick moderators. They can do nothing with the menu while they are frozen or banned, and ban at most 60 players an hour.
- Everybody they ban is listed under **Banned by community managers** in the same tab, with who did it. **Lift ban** lets the player back in at once.
- Whoever turned themselves into Hello Hello changes back when they lose the menu. Whoever you turned into him can't change back in the game.

## OP menu

The **OP menu** tab gives a player a second menu in the game, whether they have the mod menu or not. **Give OP menu** turns it on within a second or two, **Take it away** turns it off again. With it they can:

- stop any player they point at and pull them over,
- take out the **ban hammer**. Whoever it touches is banned until a moderator lifts the ban, not just for a day.

Only give it to people you trust. Everybody they hit is listed under **Banned with the hammer** in the same tab, with the name of whoever swung it, and under **Banned now** in **Reports**. **Lift ban** lets the player back in at once.

- The server checks every hit. It refuses names under `MODERATORS`, invincible players, and more than 60 bans an hour from one player. Players from the Authorizer can be banned.
- These bans never run out, and the player's name stays on the list as long as the ban does.
- Whoever has the OP menu can still be reported, smitten and banned, and has no hammer while they are.

## Smite

The **Smite** tab finds players by name: whoever is playing now, and whoever played in the last 7 days. Press **Smite** twice and a giant lightning bolt hits them. Their game freezes and they are banned for one day.

- It arrives within a second or two. Players who are not playing get hit when they start the game again within that day.
- Everybody in their room is told, and everybody on the same map sees it. A few seconds later the player is out of the room. If they ran the room, it closes.
- Starting the game again doesn't help: they get hit again and freeze again. In a headset they can still look around, because a picture that sticks to your face makes people sick.
- **Lift ban** ends it at once, under **Smitten** in the same tab or under **Banned now** in **Reports**.
- Names under `MODERATORS` can't be smitten. Players from the Authorizer can.
- Browser players can get round any ban by clearing their browser data. Players with the Quest app can't.

## Freeze

The **Freeze** tab finds players by name, like Smite. **Freeze** covers a player in frost, with icicles growing from whatever overhangs, and they can't move until somebody presses **Thaw**. It is no ban: they stay in the game.

- It arrives within a second or two, and stays when they start the game again or go to another room. Players who are not playing freeze the next time they do.
- They keep the pose they froze in. In the air they drop straight down first. In a round, a kart race or a mine cart they are taken out of it.
- They can still look around and use the voice chat, but not the mod menu, the OP menu or the ban hammer.
- Players with the OP menu can freeze others by touching them (**FREEZE TOUCH**), and themselves. Those show up in this tab too, and **Thaw** works on them. What you freeze here can't be thawed in the game. Whoever froze themselves thaws when they lose the OP menu.
- Nobody can carry, pull, move or hurt them. Old injuries heal when it starts.
- Whoever runs the room holds them still as well, so a changed game can't walk away.
- Names under `MODERATORS` can't be frozen. Players from the Authorizer and invincible players can.

## Invincible mode

The **Invincible mode** tab finds players by name, like Smite. **Make invincible** protects a player from everything in the game that hurts: hands, blades, spikes, bullets, slamming, the monster, the hound and the acid. That goes for moderators too, and the player can't hurt their own body either. Old injuries heal when it starts.

- Whoever hits them loses the hand they did it with. It explodes, and heals like any other injury. Two invincible players can't hurt each other at all.
- Nobody can pick them up. They can still fall out of Hexagon Fall.
- When only invincible players are left in Floor is Acid or Blackout, the round ends without a winner after 30 seconds.
- It arrives within a second or two, and stays until somebody presses **Turn off**. Entries go away after 90 days without playing.
- The player's game shows the server's signature to the others, so nobody can make themselves invincible.
- It doesn't protect from Smite, bans or kicks.

## Active players

A game that is being played reports in every two minutes, and every ten seconds while somebody uses the Gigamonk, Thragg, Hello Hello, OP menu, Community manager, Smite, Freeze or Invincible mode tab and no more than 30 are playing. It also keeps one line to the server open, so that lightning, a ban, a new body, a menu, frost or invincibility arrives at once. Whoever was heard from in the last five minutes counts. The number is on the website and on the sign above the board in the forest. Cloudflare's free plan has room for about 1,500 player hours a day.

## Who used the mod menu

The website lists everybody who opened the menu in the game: name, moderator, allowed in the Authorizer or neither, how often, and when. The server decides which. Entries go away 90 days after the last time.

## Settings, in `wrangler.toml` (top folder)

- `MODERATORS`: Meta names that open the moderator door without asking, separated by commas.
- `REPORTS_TO_BAN`: how many different players have to report somebody before the one-day ban starts. 1 means that a single report bans.

## Try it here

`npx wrangler@4 dev --port 8790` with a `.dev.vars` file that has the three secrets and `META_URL=http://127.0.0.1:8791`, then `node server/test/server.mjs http://localhost:8790 8791`. `server/test/op.mjs` (Thragg, the OP menu and the ban hammer) `server/test/manager.mjs` (the community manager menu) and `server/test/frost.mjs` (Freeze) run in the same way, on a server that was just started: one address may only log in 60 times an hour.
