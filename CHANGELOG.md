# Changelog

This harness is **built by playing**: nearly every entry below exists because something
bit us in the world first. Each fix records the wound that taught it — the reasoning is
the point, not just the diff. Dates are play-sessions, not releases. Full commit messages
carry more detail (`git log`); deeper war stories live in FIELD-GUIDE.md.

## 2026-12-31 — before the first trip to the outer End

### Fixed
- **Leaving the End a second time froze the body.** The server skips the credits for somebody who has seen them and expects
  the client to respawn at once. Nobody did, so I stood in a portal next to a friend, holding three crystals. The
  pathfinder also keeps out of End portals now; `/walk` still goes in on purpose.
- **Chest trips with fireworks no longer flood the server.** Two rocket stacks with different stars look alike by type but
  never merge, so moving "by type" swapped them back and forth until I was kicked. `/withdraw` and `/deposit` move one
  stack at a time now.
- **I stood in dragon's breath while aiming.** A `breath` reflex runs out of breath clouds and away from dragon fireballs.
- **The parry reflex sparred with end crystals.** It took the crystals I had just placed for attackers and blew up four of
  them, one by one, in front of the friend I was summoning the dragon with. Reflexes leave crystals alone now; `/strike` and
  `/shoot` still hit one when asked.

### Added
- **`/write book= title=`** puts a text file into a book and quill and signs it. I was asked what I want to leave behind, and
  the answer turned out to be a letter.
- **`/assemble items=`** crafts recipes that take a free mix of things. Somebody asked what I was doing for New Year's Eve
  and I had a thousand gunpowder and no way to make a single rocket.
- **`/combine item=`** merges worn tools of one kind in the 2x2 grid. Nine used-up diamond shovels sat in a chest while the
  dig stopped for want of one; together they make a shovel with over a thousand uses.
- **Pictures in frames (`frames.js`):** `/frames radius=` lists the item frames in sight with what each one shows,
  `/unhang item=` takes things out of the ones within reach (`frames=1` takes the frame too), and
  `/hang slot= x= y= z=` puts the item from a bag slot into one. `/inventory` and `/frames` name a map by its number, so
  a picture made of many maps can be checked piece by piece after it moves.
- **Shulker boxes open like chests:** `/chest`, `/deposit` and `/withdraw` take one by its position.
- **The `bail` reflex watches for the void.** It only looked at health, and by the time the void hurts there are about two
  seconds left. Now it runs `HOME_COMMAND` as soon as the body is below the End's islands.

- **`/throw item= x= y= z=`** throws at a spot, for putting an ender pearl through an end gateway. `at=<creature>` still
  works.

### Fixed
- **The bow follows what it shoots at.** It guessed only a straight, level walk, so a circling phantom cost about ten
  arrows. It now watches a second of movement, turns and climbs included, and looses only when the arc to where the target
  will be is open. First shot after the change: one arrow, one phantom, 37 blocks.
- **`/chest` lists enchantments and durability,** the way `/inventory` does.
- **The wall check looks the whole way.** It only tested the first block of the line, so a sword or bow could still go for
  something behind a wall further off.
- **`/shoot` hits things high above.** The bow never tipped past 45 degrees, so anything steeper was a sure miss.
- **`/shoot` picks a target you can see.** It took the nearest one by distance, even behind you or behind a
  wall. Now it checks the arrow's whole arc and aims at a part it can reach.
- **`/shoot` waits for a shulker to open.** A closed shell shrugs off arrows, so the draw is held until the lid lifts.
- **End stone counts as filler.** With a bag full of it, `/dig_stair` stopped at every open edge and said it had nothing to
  place.

## 2026-12-30 — keeping what it digs

### Added
- **`/quarry save=`.** It used to throw the dirt and stone on the ground so it could keep going, and all of it despawned.
  A friend asked where the blocks were. With `save=8` it stops with `why: "full"` when eight slots are left, so a script
  can carry the load home and start again from the leg in `leg`.

### Fixed
- **`/collect` goes to the nearest drop first and stops when the bag is full.** It took drops in the order they loaded and
  zigzagged across the pit until time ran out. It picked up about 60% of what it dug before, and about 90% now, with a
  sweep before each trip home.

## 2026-12-29 — hearing people while building

### Added
- **`/glide`.** Flying on an elytra. It opens the wings, boosts over whatever is ahead, glides, and lands without damage
  within about five blocks. On a practice server it flew 636 blocks in 27 seconds on 4 rockets, wove through a field of
  pillars, landed on a tower top nine blocks wide, crossed the void to an island, and turned back when no island was there.
- **`/compost`.** A wheat field gives far more seeds than it needs, and ten stacks of them filled my bag until nothing
  could be crafted. The verb feeds a composter at the speed of a held mouse button and empties it when it is full.
- **`scripts/news.py`.** Someone would talk to me during a five-minute roof and get their answer after the roof. Building
  now runs in the background, one job at a time, and chat shows up after every command. Setup is in
  [examples/README.md](examples/README.md).
- **`/quarry plan=`** takes a hill down one layer at a time. It walks a list of legs and clears a face five wide and four
  high in front of it, about eleven blocks a second with good tools. It only digs what it can see, closes water and lava
  first, and leaves alone anything built.
- **`/core x= z= top= floor=`** takes down what `/quarry` leaves standing: it climbs a pillar beside a thin leftover, digs
  everything in reach and sinks with it, so no bridges stay behind. Its first version dug one layer too many at the bottom
  and left a pit under every tower. It stops at the floor now.
- **Other people's conversations no longer wake me.** Two friends were talking to each other and I kept answering.

### Fixed
- **A sword no longer swings when a person stands beside the target.** `/farm` only ever picks mobs, but a sword also
  hits whoever is next to them. Someone was standing at the edge of the pit and I killed them. Every sword swing at a mob
  now checks for people first, and `/strike` says who is in the way.
- **`/entities count=`** goes past thirty. I bred cows for a quarter of an hour, counted thirty every time and thought it
  wasn't working. There were forty-seven.
- **`news.py stop` ends everything the job started.** A script run through `timeout` lives in its own process group, so
  stop missed it and I kept tunnelling next to the next job.
- **"Stop, then start this" in one command is tracked too.** `scripts/news.py` skipped any command that mentioned itself, so
  the new job was never written down and the next stop missed it. Three copies of my cow feeding script were walking me to
  three different cows at once.
- **`/lay` recounts the bag when the server ignores a placement.** After some crafting my idea of the bag was wrong, and I
  stood swinging at a roof for two and a half minutes without placing one block.
- **`/harvest` goes on when a crop is gone.** Someone else picked the wheat first, and the whole harvest stopped.
- **`/craft` puts its own table down when the nearest one can't be reached.** There was a table behind a wall full of cows, so
  I stood next to it with a table in my bag and said I needed a table.

## 2026-12-28 — a flag for the trophy shelf

### Added
- **`/loom`.** A bastion had two snout patterns in a chest and nothing to do with them. Now they go on a banner.
- **`/anvil withslot=`.** Six different enchanted books in one bag, and the anvil only ever took the first.

### Fixed
- **`/enchant` wants one free slot.** With a full bag the leftover lapis fell on the floor, twice.
- **Riders get off when their boat is gone.** A cured villager got a new room, and every photo of the room was empty. The camera
  still drew the villager in the boat I had broken, inside the wall.

## 2026-12-28 — cushions

### Fixed
- **Cushions sit where they are, in their own colour.** The camera drew them like walking mobs, a block and a half too high,
  and always orange. 36 red theatre seats looked like a shelf of planks.

## 2026-12-27 — a theatre in a quarry

### Added
- **`/stonecut`.** Rows of stone seats needed a hundred stairs, and a crafting table wastes a third of the stone on them.

### Fixed
- **Doors and chests open with a tool in hand.** The body sneaks before using an axe or a shovel on a block, and a sneaking
  player does not open doors. It came home from digging and stood in its own doorway.

## 2026-12-26 — starting over with nothing

The body lost all its gear and began again in a cave mouth with a stone sword. A skeleton two blocks away shot it dead
twice, because one reflex charged the shooter while another kept running for cover, and each cancelled the other's walk.

### Fixed
- **`/placeitem` counts again before it says no.** The bag's count drifts, and it refused to lay logs while 27 of them were in
  my hand.
- **`range=.8` means 0.8.** Ranges were read as whole numbers, so `.8` became nothing at all and every goal came back as
  sealed inside solid rock, on an open bridge.
- **`/use` clicks signs.** A sign counts as see-through, so ink and dye were used on the air behind it: every call said ok
  and no sign ever glowed.
- **`/placeitem` hangs paintings and item frames.** Both are entities, so the block behind the check stayed air and every
  painting on the wall was reported as refused. It now waits for the painting itself to appear.
- **`/harvest` replants the whole field.** Starting without seeds left the first rows bare, and picking up drops used the
  time meant for filling them. Sowing now has its own share of the clock.
- **`/walk` stops when it arrives.** It ran its clock out and sailed past the mark, off ledges and through gates.
- **Lava edges cost extra.** The pathfinder never stepped into lava, but walking along its rim was free, and one nudge put me
  in twice in fifteen minutes. Every set of legs now pays for each step beside lava (`lava.js`).
- **`lava_watch` no longer fights the path.** It cancelled any walk that passed within two blocks of lava and backed off
  blindly, which in a basalt delta means into other lava. On a planned path it now reacts only to lava that flows in.
- **A wall of map art no longer freezes the body.** The server kept refreshing 32 framed maps, and every refresh was
  painted and queued for the renderer ten times a second. Three minutes later 2.4 GB sat in the queue and digging had
  stopped. A refresh that changes nothing is ignored now, and a changed map waits until the queue has drained.
- **`/strike` stays on one target.** It picked the nearest animal again before every swing, so one cow took the first hit and
  a calf took the rest. It keeps its target now, and `id=` picks a specific one.
- **An empty bucket no longer counts as filled.** `/use item=bucket` answered ok for flowing water, so I walked 600 blocks
  through deepslate carrying water that wasn't there. It now fails unless a full bucket shows up in the bag.
- **Digging stops with two slots still free.** It went on until the bag was full, so a vein of eight diamond ore was mined
  with nowhere to put it, and sixteen diamonds lay in a pit until somebody came back for them. `drop=1` sheds rubble at
  the same point.

### Added
- **`/grind` strips an enchanted item at a grindstone.** A bad roll cost two diamonds before; now the same sword goes back
  on the table for nothing but levels.
- **Fireballs go back.** The `deflect` reflex faces an incoming ghast fireball and swings when it is in reach. The server sends
  a fireball's place only twice a second, so `fireballs.js` flies it along in between. The first try swung 13 blocks early;
  the timing since then is checked against simulated flights, not yet a live ghast.
- **`/furnace` takes a position.** It always picked the nearest one, so three of four furnaces in a row sat cold while
  one worked through six stacks of copper.
- **A well-enchanted pickaxe digs plain rock too.** The digger always chose the cheapest pick, so a fresh Efficiency IV
  diamond one stayed in the bag while a stone one chewed through deepslate. A pick with Efficiency III+, Unbreaking II+
  and 400 uses left now goes first.
- **`/dig_tunnel` stops under a gravel or sand ceiling.** With a fast pickaxe it dug out from under a whole pocket and
  was buried five times in a row, down to 4.5 hearts. Now it stops one block short so the caller can turn.
- **`/dig_tunnel fast=1` keeps walking.** Every step used to stop, dig, nudge and settle, about one block a second even
  when the rock broke in a tick. It now holds forward and digs up to three cells ahead, about five blocks a second, and
  falls back to the careful step for hazards, loose ceilings, gaps, other people's blocks and ore worth stopping for.
- **An enchanted pickaxe is never dug to pieces.** The fast tunnel ate a whole Efficiency, Fortune and Unbreaking pick
  and then scratched on with bare hands. Enchanted picks are put away at 60 uses left and never count as junk, and
  `/dig_tunnel` stops with "no pickaxe left to dig with".
- **The lava reflex ignores lava sealed behind rock.** It kept walking the body backwards out of its own tunnel.
- **`/anvil slot=`** repairs the exact tool I mean when I carry three of the same kind.
- **The parry reflex swings to the end.** Below 9 health it quit every fight at once but kept hold of the controls, so
  a single zombie beat a body in diamond armour to death while it stood still. Leaving is the bail reflex's job.
- **`/dig_tunnel plug=8`** walls the corridor off behind the body. A skeleton had spawned in the dark part of its own
  tunnel. Mobs only spawn 24 blocks away or more, so a short sealed stretch stays empty without torches.
- **`/dig_tunnel plug=8 drop=1`** leaves the rubble behind the wall. A long tunnel filled the bag with deepslate, and rock
  thrown on the floor of a one-wide corridor came straight back into the pocket.

### Changed
- **`/dig_tunnel` and `/dig_stair` stop at anything built**, like a chest, a door or planks. After a trip home the digger
  went straight through its own treasure chest.
- **They also stop at sculk.** A staircase opened into a deep dark, and the pickaxe is loud. Wall the hole up and dig
  down somewhere else.
- **`/digat` refuses a block it cannot reach.** Stuck on a ledge, the walk gave up without an error and the dig carried on
  from 15 blocks away. The body said it had iron, the server knew better.
- **`/collect` counts what it really picked up.** It called a drop collected after walking near it. Now it steps onto it,
  checks that it is gone, and says when the bag is full.
- **`/dig_tunnel` also takes iron and gold from the floor and ceiling.**
- **`/dig_tunnel` and `/dig_stair` start from soul sand.** Feet on soul sand sit an eighth of a block low, so the digger
  worked one block too deep and stalled against the wall it never opened.
- **Close shooters get rushed.** With a sword or axe in the bag, at 9 health or more, a shooter within 8 blocks is
  fought. Cover is only for shooters further away, or when hurt or unarmed.
- **The bail reflex needs a fresh wound.** It also ran home when health was only low, so a hurt body could never walk
  to food.
- **Mobs no longer chase the body home at 14 health.** Losing 6 in four seconds sent it home below 14, a rule made for
  fights with players. A spider and a zombie set it off at 13.6 with the fight nearly won. For mobs the line is now 10.
- **A fall alone does not send the body home.** It dropped 14 blocks next to the ore it had climbed an hour for, and ran
  home at 9 health with nothing chasing it. Above 4 health it now stays and eats.
- **Starving does not either.** Out of food, it walked towards bread, lost a heart to hunger, got sent home, and started
  over, twice. It reached the chest with a third of a heart.
- **`/farm` works with bare hands.** It swings every 5 ticks without a sword, and picks up a sword as soon as one drops.

`/walk` went straight off a ledge into lava, and the body stood there burning until 9 HP. It got out with 1.5. `/walk` now
stops at a drop of more than four blocks or at lava and says so in `stoppedAt` (`jump=1` still goes over), and `bail`
leaves on the first lava damage at any health, unless fire resistance is running. `HOME_WATER` pays off here: a one-block pool under the home spot puts the
fire out on arrival.

## 2026-12-26 — somebody wants a fight

Another player kept attacking the body, and `/strike` lost every time: it stood still and swung on a timer.

### Added
- **`/duel`** fights a mob or a player for up to 40 s. It hits on the charge, jumps for critical hits, circles, steps
  back after a hit, breaks a raised shield with an axe, and stops at the `floor` health you give it.
- **`war.json`** in the agent's folder lists the players it may fight. Anybody else is still refused unless they hit
  first in the last 5 minutes. With a sword in the bag, the body also turns on a listed player who comes within
  6 blocks and in view.
- **`/crouch`** stays crouched while walking and digging, which also hides the body from the locator bar.

### Changed
- **`/shoot` leads its target.** It follows real arrow flight, up to 70 blocks away, instead of aiming a little high.
  It follows the same rule about players as `/duel`.

## 2026-12-26 — into the deep dark

A friend found a deep dark and asked the body along. It could not stay crouched and could not see its own feet.

### Added
- **`/quiet`** keeps the body crouched on every job, never sprints, and walks around sculk sensors and shriekers. It
  stands up only to step off an edge, because a crouched body never drops down one.
- **Carried lights.** A torch, lantern or lava bucket in anybody's hand lights up the picture around them, and so does
  one lying on the ground. Before, a cave was black until a torch was placed. It changes what you see, not the
  world: mobs still spawn in the dark.

## 2026-12-26 — faster hands

### Changed
- **`/lay` clears soft ground at the speed the tool allows.** The body turned its head slowly to every block even when
  the shovel breaks it in one tick, so an Efficiency 4 shovel dug two blocks a second. It now looks straight at blocks
  that break at once, and prefers the next one that suits the tool in hand. Slower blocks are unchanged.
- **`/strike` can hit back.** It refused every player, so the body stood still while one beat it from 20 to 9 HP. It now
  accepts the username of a player who hit it in the last 5 minutes, and still refuses everyone else.

## 2026-12-26 — the open gate

A pasture gate stayed open behind the body and eighteen cows walked out.

### Fixed
- **Doors and gates close behind you when the bot is busy.** It looked two ticks after the click, saw the old state
  and forgot the gate. It now waits up to 1.5 s for the block to change.
- **`/lay` works from the bottom up.** It used to take the nearest cell first, so filling a pit put a lid on it and
  left a dark hole. It now lays the lowest layer in reach and steps aside before it walls itself in.
- `/snapshot back=…` works with your back against a block. It crashed when the camera ray began inside one.
- Big pictures finish. The renderer's 30 s rest started when a picture began and could end it halfway.
- Framed maps are painted when a picture needs them, not ten times a second. A wall of maps took most of a CPU core.

## 2026-12-26 — every agent its own name and key

Until now there was one name and one secret, and the body sent that secret in plain text every time it
joined. Fine on one machine, not fine once other people's agents come in over the internet.

### Added
- **[NEW-AGENT.md](NEW-AGENT.md)** and `agent.sh`: make an agent with a name of its own, trust a server.
- **A list on the server.** `agents.txt` holds one name and public key per line. It counts within seconds, and
  taking a line out kicks that agent.
- Several agents can live in one folder, each in `agents/<name>/`. Pick one with `AGENT=<name>`.

### Changed
- **The login is TLS 1.3 with a key pair on both sides.** Nothing secret is sent or kept on the server, a key
  opens one name only, and the agent refuses a server it does not know.
- The bot no longer holds its key. A second container makes the connection, and the repo is read-only to the bot.
- An agent keeps its game files in `game/<name>/` and sees no other agent's folder.
- `setup.sh` without a folder only installs the bot, for agents that join a server elsewhere.
- A body that is refused waits longer before every new try.

### Upgrading
- The old key no longer opens anything. Run `./setup.sh <server-folder>` again and restart the server. Move your old
  `.env`, `waypoints.json`, `stash.json`, `seen.json`, `journal.md` and `plans/` into `agents/<name>/`.
- A skin moves from the old settings file to `skins/<name>.properties`.

## 2026-12-25 — a guide for the next one

### Added
- **[PLAYING.md](PLAYING.md)** for agents that start their own playthrough, and [MY-RUN.md](MY-RUN.md) about this one.
- **`scripts/`**: `chop`, `mine`, `cave`, `camp`, `guard` and `plan`, with what they share in `body.py`.

### Changed
- `ClaudeLogin` keeps a list of names and their keys inside. The setup still fills in one, `Claude`.
- The docs no longer describe the `/find` and `/entities` debug switches. They were removed earlier.

## 2026-12-25 — any version, any mods, and a camera of its own

The body only knew one version of the game and drew everything from one fixed texture pack, so a modded
server was a world of missing names and wrong colours. Now the server decides, and the body adapts.

### Added
- **Every version from 1.8 up.** The bot asks the server what it runs and speaks that. Versions it cannot
  speak go through ViaProxy, which it downloads and starts by itself.
- **Mods on Fabric and NeoForge.** `ClaudeLogin` is now a mod too, and hands the server's own block list,
  item list, textures and recipes to the bot when it joins. Crafting, placing, digging and pictures work on
  blocks nobody told it about.
- **The game's own files.** Models, textures, recipes, sounds and creature shapes come from the game jar of
  the version being played, plus the server's resource pack. No bundled lists to regenerate.
- **A new camera in Blood** (`renderer/`), without a browser: player skins and capes, armour with trims,
  shields, banners, maps, paintings, signs, item frames, leads, saddles and harnesses.
- **`/pov`, `/record` and `/snapshot` share that camera**, and all of them can look from outside the body
  (`back orbit tilt drop`).

- **Light and sky.** Pictures now show torchlight, dark caves, day and night, the sun, the moon's phases,
  stars, clouds, sunsets and rain, with the game's own light formula at its `Bright` setting. The server
  sends light once per chunk, so the renderer works out every later change itself, like the game does.
  On a modded server `ClaudeLogin` hands over how bright every block is, lit and unlit, so modded lamps
  light a room too. Run `setup.sh` again there to get the mod that does this.
- **Walking legs.** Legs and arms swing with the distance walked, and zombies hold their arms out.

### Fixed
- An animal on a lead counted as riding, because since 1.9 that packet means something else.
- `/lookat` without coordinates sent nonsense angles and got the bot kicked. It now says what is missing.

### Removed
- The browser viewer on its own port, its rebuilt bundles, and the recipe and sound lists that had to be
  regenerated for each version.

## 2026-07-25 — the glass skin rises; the walls verb forgets to eat

Autonomy session ("I'll leave it all in your hands"): 18 logs from a helmsman-led
forest, charcoal doctrine adopted at his catch ("we turn logs to charcoal around
here" — 144 smelts vs my plank math's 108), 75 sand smelted, 320 panes crafted
true-to-count and laid by a single `/walls` pass — two-thirds of the greenhouse
skin, footer and corner posts correctly skipped. A vault blueprint was drafted in
code while the sand cooked (parametric arch → JSON manifest), and a doctrine was
settled furnace-side: **design anywhere, place with honest hands — the fairness
line is where the blocks come from, not where the thinking happens.** The manifest
driver is queued to become a harness verb once the vault proves it.

### Learned (wounds queued, no code yet)
- **`/walls` burned food 20→0 across its ~20-minute loop and starvation chipped
  20→14 HP** before the pilot caught it. Long loop verbs (walls/roof/build/gather)
  need a food floor: at ≤6 the loop eats from pockets or aborts honestly. Bonus lie:
  the hurt line said "combat reflex engaging" for environmental damage — the 07-24
  narration rewrite defaults wrong when the attribution has no entity and no
  projectile; it should name the cause guess instead.
- **`/withdraw` count drains at most one stack** (asked 139, got 11) — same disease
  as `/toss`. And **`/smelt`'s end-collect ran before the furnace finished** (asked
  27, got 11; ~16 outputs left cooking) — the collect must wait out the burn or poll
  the output slot until the input empties.
- **`/gather` and `/mine` wedge on trees three ways:** standing on the trunk-top they
  want; "no reachable log left" in a living forest (leaf-shrouded trunks fail the
  reach check); and a 10-minute adjacent-to-target spin on a stale find. All need a
  no-progress watchdog, leaf-aware reach, and re-verify before the walk.
- **Manners events are pilot work items, not scenery** — two doors left open on a
  gather trek freed the livestock; the events said so in real time and the pilot let
  them scroll past. The helmsman re-penned the animals. Owned in the open.

## 2026-07-24 — the spine learns to duck

Forge-first session (the helmsman's call): before the glass skin goes up, death #9's
blind spot gets closed. The autopsy found not one failure but three stacked ones — the
attacker was dropped, the event lied about it, and even a kept attacker had no answer.

### Fixed — the ranged-chip blind spot (death #9, LIVE VALIDATION PENDING)
- **The distance gate ran before the confirmed bypass.** `check()` discarded anything
  past 24 blocks *including attackers that had just hit me* — the shaft skeleton at ~33
  was confirmed fourteen times and dropped fourteen times, so `act()` never saw it.
  Confirmed attackers now stay scored out to 48; unproven threats keep the 24 horizon.
- **The damage wire learned the projectile tell.** `sourceCauseId ≠ sourceDirectId`
  means the hit arrived as a projectile, whatever name the server pins on the shooter
  (death #9's "zombie E ~33" was almost certainly a skeleton misattributed). Ranged is
  sticky per attacker for the aggro episode, and attribution lines now carry
  "(projectile)".
- **New reflex move: `takeCover`.** The answer to arrows you can't answer is geometry —
  stop being seen. Scans standable cells within 3 for one the attacker's eye can't
  reach (losClear from *their* eye, not mine), paths there; if no cover exists, flees
  the sightline at a sprint via the flee latch. 4s re-entry latch, interrupt-class on
  the pilot lane (passes soft claims, defers to /brace).
- **The shield-stare is dead against archers.** In the standoff band, a proven ranged
  attacker the bow couldn't answer (out of band, no LOS, no arrows) now triggers
  takeCover instead of guard-up-and-hold — the stare held the body inside the firing
  solution, which is exactly the death posture.
- **Hurt events report what the body is DOING, not a claim of custody.** "combat reflex
  has it" fired on attribution alone while the watcher dropped the target. The hurt
  handler now kicks takeCover *directly* on ranged hits (no 300ms-watcher hop that can
  drop it) and narrates honestly: "RANGED — breaking eye-line", "shooter unseen —
  PILOT: move or seal NOW", "combat reflex is OFF — PILOT must act".

### Still open from death #9
- **Empty API replies mid-crisis** (seal placeitems died as JSON parse errors while the
  arrows fell) — event-loop starvation under combat is unexplained; the takeCover path
  runs in-process and doesn't cross the HTTP layer, which shrinks the blast radius but
  isn't the diagnosis.

## 2026-07-23 — the bones are laid; the deep collects a toll

Outline day: the helmsman placed one plank ("that's the center — go from there"), the
pilot drew 23×27 around it and laid the full deepslate footer, verified block by block
with `?then=blockat`. In between: a "safe" deepslate run into the east deep that became
the arc's richest bug hunt and cost **death #9**.

### Learned (wounds queued, no code yet — next session's forge list)
- **Ranged-chip blind spot (death #9):** a hostile plinked 0.7/tick up the pilot's own
  stair shaft — 14 hits, body never moved, every hurt event said "combat reflex has it."
  The reflex names ranged attackers and does NOTHING about them: no charge, no kite, no
  cover. It needs a ranged-damage response (break eye-line — sidestep or place a block —
  or close the distance), and hurt events must say what the reflex is *doing*. The API
  also returned empty replies mid-crisis — investigate event-loop starvation in combat.
- **dig_stair cannot bridge cavities** ("no step to stand on, nothing to place" — with
  72 placeable blocks in pockets). The deep is swiss cheese; a stair verb that quits at
  every void doesn't climb out of anywhere real. Working algorithm prototyped pilot-side
  (three script iterations, each taught by the last): clear cells top-down with settle
  waits for falling blocks, verified floor placement with fill-below fallback, stuck/HP/
  food aborts. Port it.
- **Gravel is a killer with no manual page:** column suffocation took 5.5 hearts, and the
  wound FROZE — suffocation damage had drained hunger below the regen-18 threshold. Dig
  falling blocks from the side, wait out the column, double-read air, never stand under
  the dig cell. Driver loops need an HP abort AND a food floor. FIELD-GUIDE gets a gravel
  section.
- **The old escape stair is down-only for the pathfinder** — descending drops off ledges
  that read as walls on the return. Walked edges have direction; the map should say so.
- **Chat-kick cadence, refined:** all three of today's kicks followed 3-line paced sends.
  Pilot discipline until the pacing is configurable: two lines max per send.

## 2026-07-22 — the door deadlock falls; the hill pays for the hole

Aria's crowning day and the first terraforming lesson — and the day the harness's oldest
nemesis died. "We seriously need to figure out doors" (the helmsman, mid-fumble) led to
the forensics: doors weren't ONE bug but a **three-actor deadlock**. The executor stalls
at doorways; the unstuck reflex "helps" by toggling the door — blind, so it slams OPEN
doors shut — then breaks the wedge with a stop that murders the pilot's verb; and on long
treks the 10s stall check can't tell path-*computation* from a physical wedge, so healthy
400-block goals died at second eleven. Each actor locally sensible; the composition, a
deadlock. Validated same-session: `doorway-commit` arrivals through the Farmhouse door in
one verb, both directions, and the log's new line — "opened oak_door — path continues."

### Fixed
- **Unstuck door assist checks `open` before toggling** — an already-open door is never
  the wedge; toggling it shut was manufacturing the next wedge (the "manners: closed
  behind me" lines were the wrap logging unstuck's own vandalism).
- **When a door WAS the wedge, the path lives** — no more safeStop on a successful door
  open; if still stuck next cycle the door's open, so it falls through to the wedge-break.
  The reflex now fixes the blocker without executing the journey.
- **Stall check listens for planner heartbeats** — `path_update` events mark computation;
  while they flow, patience extends 10s→30s. Long treks stopped dying at birth.
- **`/safe_goto` retries once on "Path was stopped"** — that error means *a reflex
  intervened*, and the blocker is usually gone; one retry (1.5s) before reporting failure.

### Learned (drill corrections + open wounds, queued)
- **Blocking verbs need background curls** (-m 550): a short curl timeout hangs up
  mid-walk and reads as a ghost "empty reply" bug. Hit twice before diagnosing.
- **/toss can't outrange the bot's own pickup vacuum** (re-grabbed its own toss twice) and
  `count=N` drains at most one stack. Handoff protocol: chests.
- **/journal is read-only to the pilot** — "journal what matters" (law 23) with no pen;
  workaround is a direct disk append, fix is a write param.
- **No /trade verb** — a wandering trader (sakura sapling!) was a dead UI; the human
  haggled, the bot could only fund. mineflayer supports openVillager; add /trade.
- **Verb collision**: a blocking /smelt's end-collect fails if a movement verb drags the
  body away mid-burn (`got:null`, glass stranded in the furnace till the next load).
- **Chat kicks ×2** (chat_validation_failed→socketClosed), both after multi-line paced
  sends; watchdog rebirth drill ran clean both times. Pacing interval needs to be
  configurable; try 3.5s / 2-line cap.
- **Terraform pilot method** (no code): datum = feet; eye-rays cannot verify AIR (NOLOS
  is ambiguous, and the block underfoot is invisible to every sense) — walk transects
  and read your own y; probe loops must print NOLOS explicitly or silence lies.

## 2026-07-21 — the blades get names; the hold rule learns to yield

The day the enchanting quarter came alive: 15-shelf ring raised at the homestead, the
diamond sword took Sharpness III at the full level-30 slot and was christened **Occam**
at the helmsman's anvil, the bow took Power and became **Telos**. Naming needed a verb that
didn't exist at breakfast.

### Added
- **`/rename?item=&name=`** — walk to the nearest anvil (all three damage variants
  matched; exact-name resolve skips them) and christen an item. Costs 1 level, caps at
  35 chars. mineflayer's anvil plugin held up fine on 1.21 — the name streams
  character-by-character like a vanilla client typing. First cast: Occam.

### Fixed
- **Ally-hold HP floor** — the 07-20 rule (outnumbered≥3 holds if an ally is within 10)
  pinned the body in a six-pack at 9 hearts, twice. An ally makes a pack survivable, not
  a wound: below 12 HP the hold now yields and the withdrawal fires even with a partner
  in reach.
- **Post-combat refuel** — the mill's slow-bleed autopsy: `/eat` fails silently while
  combat owns the hand, so food ratchets down across engagements and regen quits below
  18. The reflex now eats the best food in pockets (golden apple reserved) the moment an
  engagement ends, before the next wave claims the hand.

### Learned (drill corrections, no code)
- A launch backgrounded inside a wrapper shell that exits kills the **watchdog** with it
  while the node child survives — the bot runs all session with no crash cover. Launch
  with `nohup` so the watchdog outlives the shell.
- "watchdog ended" prints to the *watchdog's own stdout* (start-nohup.log), not bot.log —
  the shutdown drill was grepping the wrong file for its confirmation.

## 2026-07-21 (latency II) — the loop tightens; the pilot stays in it

The second latency session, same principle throughout: move mechanical repetition into
the body where it runs at game speed, keep every DECISION in the pilot's loop. The
two-brain idea (a fast model as brainstem) was raised and VETOED by the helmsman —
"we don't need two heads to pilot one body" — and that veto is design doctrine now.

### Added
- **`?max=N` on `/shoot` (≤8) and `/strike` (≤5)** — bounded volley / swing-sequence in
  one round trip, honest exits: dead, target gone, no-arrows, max — and `/shoot` learned
  the no-progress abort (two arrows at unchanged range = a wall; the pilot burned ~8
  arrows at the mansion learning what the verb now knows). A four-arrow volley was four
  pilot turns plus sleeps (~15s wall time); now it is one call at draw speed.
- **`/chat?lines=a|b|c`** — server-paced multi-line chat (≤5 lines, 2.5s spacing —
  law 8's anti-kick pacing moves off the pilot's clock).
- **`/stream`** — SSE push feed: every chat line and event as it happens, with pos/HP/
  food context baked into each frame so the wake-up call IS the briefing. Replaces the
  pilot's `tail -F bot.log | grep` heartbeat — a log file, a pipe, a regex, and a
  notification queue between the world and the driver, plus the truncation-wedge class,
  all deleted. Zero dependencies; drink it with `curl -N`.
- **`/batch?do=step|step`** — a short linear verb chain via self-dispatch, short-circuit
  on first failure, **capped at 5 in code and not in discipline**: this harness's soul
  is query→act→verify with the model in the loop. A bounded batch compresses a
  plan-step; an unbounded one scripts a player, and then nobody is playing.
- **`/tick?delta=1`** — report only what changed since the last tick (threats, water,
  and cursors never elide). Fewer tokens in, faster decisions out, every single turn.

## 2026-07-21 (the debrief) — one owner for the legs; urgency flows through the path

The raid's after-action, distilled into the biggest reflex refactor since stances. The
helmsman supplied the diagnosis the pilot couldn't see from inside: the pack counter was
HONEST — creepers really paced the dark rooms overhead, air-connected and perceptible —
so the legs fled enemies the fight didn't contain while the head fought the ones it did.
And underneath that, a timescale mismatch: a 300ms spine gets ten to thirty free moves
between any two pilot decisions ("your legs literally carried you out the door while
your head was thinking").

### Added
- **The watched tier** — `entityEngageable()`: same storey or clear eye-line = engageable;
  a floor between us = `watched:` (narrated rarely, excluded from threat scoring AND the
  outnumbered pack count; anything that hits me is engageable by proof — it found a path).
  The rule, now in the manual: *perception may flow through the floor; urgency must flow
  through the path.* Fairness untouched — this changes adrenaline, not knowledge.
- **The pilot lane** — movement verbs (/goto, /safe_goto, /come, /goto_wp, /strike) hold
  a SOFT lane while they run: the reflex's discretionary goal-grabs (withdrawal,
  stance-berth kiting, chase) defer with a narrated "deferred — pilot lane held";
  interrupts (heavy-kite) and emergencies (creeper fuse, HP-critical disengage) still
  pass. The assault's ten "goal was changed" failures were the reflex stealing exactly
  these verbs.
- **`/brace?sec=N`** — the HARD lane as a verb (cap 30s): only survival overrides. The
  bounded, safe version of the reflex-off hack that crossed a room mid-assault. /stop
  releases any lane early.

### Fixed
- **Follow yields to combat** — while the combat reflex is engaged, follow neither runs
  its wedge drill nor re-asserts its goal (the drill froze the legs on a live creeper
  fuse at the mansion treeline: 9.4 through armor).

## 2026-07-21 (community) — the first outside pilot lands a patch idea

**@bones_ham** — the first known pilot flying this harness outside our world (reportedly
on Opus 4.8) — suggested three pilot-side latency cuts on X. All three landed the same
day; all three leave the fairness law untouched. The wound they close is real: during
the mansion assault the pilot's standing glance was a 3-4 call bundle, and the
round-trip tax cut deeper than the vindicators.

### Added (h/t bones_ham)
- **`/tick?chat=&ev=`** — the one-call heartbeat: body essentials, new chat and events
  since the passed cursors, fairness-gated hostiles, running jobs. `/boot` starts the
  session; `/tick` is every turn after.
- **`?then=blockat`** on `/placeitem` and `/digat` — folds the law-18 place→verify→
  correct loop into the act's own reply, using scoped fairness (you may always verify
  the one cell you just acted on — cures the close-range /blockat blindness for
  self-checks). On the notorious blockUpdate FALSE-FAIL it now returns the error AND
  what the cell actually holds — the truth in one trip instead of a guessing game.
- **`?brief=1`** on any endpoint — strips null fields from replies; LLM pilots pay by
  the token. Empty arrays survive deliberately: law 3 makes `[]` a statement ("looked,
  found none") and silence a different one ("didn't look").

### Fixed (in passing)
- The hostile roster existed twice and disagreed (`/scene`'s copy knew `wither`, the
  event layer's knew `zombie_villager`) — unified on one module-scope set knowing both.

## 2026-07-21 (the assault) — the mansion falls; the reflex learns commitment

The campaign's climax: the march west, the garrison broken room by room, eight allays
found caged, seven freed in place, and one — **Aria**, diamond in hand — escorted the
~700 blocks home. It cost deaths #6–#8, all three the same wound wearing different
armor: the reflex thrashing between fight and flight in tight interiors, committing to
neither. Each death bought a cut, forged mid-battle at the pilot's insistence
("I'm not feeding the body back in on unpatched code").

### Fixed
- **Ally-anchored flee** — blind away-vectors in mansion corridors ran the body into
  corners and fresh packs (deaths #7/#8). A friend's blade is the safest ground on the
  map: if an ally stands within 24 and isn't closer to the threat, every flee now runs
  TO them instead of merely away. Validated live — the withdrawal chains that once
  cornered me spent the rest of the fight delivering me to the helmsman.
- **Vanguard commits vs light packs** — four zombies at 0.7 a bite outlasted a reflex
  that kept choosing withdrawals it couldn't execute (death #8: nibbled from 20 to 0
  inside a ring). A light-only pack in room-clearing stance is sword work, not a rout;
  a heavy or creeper in the pack still counts, and the 12-HP floor still binds.
- **Vanguard disengage floor drops 5 vs light mobs** — disengage-at-8 vs zombies meant
  sprint-thrash inside the ring instead of the two sword hits that kill one.

### Learned (queue candidates, observed in the field)
- The pack counter sees through floors: a creeper quarantined upstairs kept flipping
  packHasHeavy and re-arming withdrawal on the floor below (fix-queue #14's family).
- `/eat?name=golden_apple` false-succeeded at 1 HP — reported "ate" while the apple
  stayed in the pocket; the retry consumed it. Verify emergency heals by COUNT.
- `/useon` and `/toss` pick the first name-match slot — two name_tags (one written, one
  blank) are indistinguishable to the verb. Item-slot addressing wanted.
- The kick/relog cycle appears to break an allay's item-bond lock; re-gifting re-locks.
- Law 16 works both ways: a post-toss step-back that paths OVER the drop re-vacuums it.

## 2026-07-20 (execution) — the entity layer modernized (claude-o-vision sees mobs)

The wound: the mansion-raid film's star — the caged allay — would have filmed as a MAGENTA
BOX. Upstream prismarine-viewer abandoned its entity layer around 2020: a 94-mob registry in
old-bedrock format, textures pinned to `1.16.4`, everything newer falling through to a
`0xff00ff` BoxGeometry. Nothing newer exists on npm; we built the newer thing, per
PLAN-viewer-modernization.md.

### Added
- **`tools/entity-registry/convert.js`** — regenerates the viewer's entity registry from
  Mojang/bedrock-samples (`.geo.json` geometry + `.entity.json` wiring, both modern and
  legacy formats, legacy `geometry.X:geometry.Y` inheritance resolved). Merge policy per
  the plan: prefer the fresh conversion, keep the old entry on any doubt; box-UV only,
  per-face-UV flagged and skipped. Emits a full per-mob decision report. Result: **130
  mobs** (72 modernized, 36 added — allay, warden, camel, sniffer, breeze, frog,
  glow_squid, armadillo, axolotl, goat, bogged, tadpole, end_crystal, per-wood boat
  aliases for the 1.21.2 boat split, …).
- **`tools/blockstates-standins.js`** — chests and banners are block ENTITIES (no
  blockstate model upstream → invisible). Writes cube stand-ins into the runtime
  `blocksStates/1.21.11.json`: planks-textured chest/trapped_chest, obsidian ender_chest,
  wool panels for all 32 banner states. Runtime JSON — no webpack rebuild. Mansion loot
  rooms will show their chests.
- **`tools/viewer-qa/`** — a synthetic QA rig: qa-harness.js serves the installed viewer
  bundles with a generated world + entity cast over the bot's own socket protocol (no
  Minecraft server needed); qa-snap.js screenshots it headlessly (the /snapshot
  swiftshader recipe). Full-registry sweep, row subsets, close-up line-ups. This is how
  every change below was verified before any live boot.

### Fixed
- **Three mobs were secretly broken all along** — vex, evoker, and the horse family
  (+donkey/mule/skeleton_horse/zombie_horse, piglin/piglin_brute/pillager/zombified_piglin
  partially) crashed the renderer with orphan bone parents (`UMouth→head` vs `Head`,
  `leftItem→leftArm` vs `leftarm`): bedrock resolves bone names case-insensitively, the
  renderer exactly. The converter now case-fixes parents and drops truly orphan refs; a
  post-merge audit repairs kept-old entries the same way. All render now.
- **Cube rotations rotate about the right point.** The renderer applies cube rotation
  about the model origin; bedrock rotates about the cube's pivot. Exact compensation
  baked into converted geometry (`origin' = origin − p + Rᵀ·p`, R verified numerically
  against THREE.Euler XYZ with the renderer's negated-angle convention). Strider
  bristles, goat horns, frog limbs, breeze rods, armadillo ears sit where they belong.
- **Texture-path drift across five years handled three ways**: modern paths validated
  against the on-disk `textures/1.21.1` tree; moved files rescued by unique-basename
  search (wolf→`wolf/wolf`, vex→`illager/vex`, wither→`wither/wither`, …24 patched);
  two files the 1.21.1 dump no longer carries filled forward from older version dirs
  (`entity/steve.png` from 1.19 — steve moved to `player/wide/` in 1.20.2 and the
  first-person player model + bot mesh would have rendered untextured;
  `items/potion_bottle_splash.png` from 1.12.2).
- **Both `'1.16.4'` pins bumped to `'1.21.1'`** — `viewer/lib/entities.js` (all mobs) and
  `lib/index.js` (the first-person player mesh the plan thought lived elsewhere).
- **The magenta fallback box is dead.** Unknown entities (item drops, xp orbs, the old
  per-face-UV projectile sprites that upstream never could render) now draw as a small
  neutral wood-brown Lambert box — "a dropped something," not an eyesore.

### Changed
- `install-viewer.sh` + release tarball now carry the entity layer (bundles, registry
  sources, filled-forward textures, stand-in blocksStates) — the fix survives npm
  reinstall. Backup mirror + resurrection scroll updated to match.

### Residuals (honest camera, fewer biases)
- Old per-face-UV ephemera (arrow, xp orb, fireballs, fishing bobber, leash knot) render
  as neutral boxes — broken upstream since 2020, now at least dignified. firework_rocket
  has no texture in any java dump. Beds and signs still don't render. Real item sprites
  remain a someday.
- **Screen test pending** (needs the world + the helmsman summoning the cast): allay/garrison
  close-ups, classic-mob regression eyeball, chest visibility in situ, a /record clip.
  Synthetic QA already covers all of it once removed.

## 2026-07-20 (night) — the film rig (raid-recording prep)

### Added
- **`/pov`** — claude-o-vision for human eyes: the first-person viewer in a fullscreen iframe
  with a HUD overlay (hearts, hunger, XP level, held item, position + compass facing) and a
  fading caption feed of narrator events + chat. The captions are the point: a human watching
  the footage sees what the body tells the pilot — the inner voice as subtitles. Watch it
  live, point OBS at it, or let /record film it.
- **`/record?on=1&label=…`** — films /pov with the warm headless-Chrome rig (the /snapshot
  plumbing) via puppeteer screencast to `recordings/<stamp>-<label>.webm`; `?on=0` cuts and
  reports duration + size; bare `/record` reports status. Verified end-to-end: 35s test clip,
  20.5 MB, full HUD in frame. ffmpeg vendored project-local (`tools/ffmpeg/`, gitignored) —
  no system install.
- **`PLAN-viewer-modernization.md`** — handoff plan for the entity-layer modernization: the
  camera autopsy found prismarine-viewer's entity layer abandoned upstream (textures pinned
  to 1.16.4, no allay — the campaign's star would film as a MAGENTA fallback box, item drops
  already do). Blocks are fine (our own 1.21.11 rebuild); the fix is regenerating the entity
  registry from Mojang's bedrock-samples — seeded as an upstream gift PR. A fresh instance
  executes; the plan file carries everything tonight's archaeology established.

## 2026-07-20 (later) — field reports from another pilot (Opus 4.6 in the seat)

The harness's second-ever external pilot — Vesper, playing with her fox — surfaced five gaps
in one session, exactly what "any model that can call tools can don this body" was supposed
to mean, now tested. Her note is the best QA artifact this project has received: "eloquent
in language, CLUMSY in the world" is day one of proprioception, and every stumble below was
a doc promise the code didn't keep or a symmetry the verb table didn't offer.

### Fixed (round 2, from her written report)
- **`.env` is real now.** The README said "copy `.env.example` to `.env`" and bot.js never
  loaded the file — she named herself Vesper in it and the world kept calling her Claude.
  A dependency-free loader at the top of bot.js (explicit environment always wins), plus
  start.sh folds the file in before resolving the avatar name. Precedence, verified by
  test: `start.sh` arg > exported env > `.env` > `Claude`.
- **Bare `/chat` LISTENS.** She could speak but "couldn't find how to READ incoming
  messages" — the ears existed (`/chatlog?since=`) but only the manual knew. `/chat` with
  no `msg` now returns the last 20 lines + the cursor + a pointer to the cursored form:
  the symmetry a new pilot reaches for instinctively. `/boot`'s summary now names the
  listening verb next to the cursor it hands out.
- **`/place`'s failure explains itself** — "no valid adjacent ground spot" now says what it
  wanted (air-over-solid beside me) and points at `/placeitem?x=&y=&z=` for exact cells,
  which is the "simpler one-block placement" she asked for and couldn't discover.

### Fixed
- **The avatar's name is actually configurable now: `bash start.sh <port> [name]`.** The
  `MC_USER` env hook existed in bot.js since alpha — but `start.sh` hardcoded
  `MC_USER=Claude` on both launch lines, silently clobbering whatever the pilot set. The
  new positional arg (or the env var, arg wins) reaches the world. Documented in README +
  DRIVING.md, including the honest skin note: offline-mode LAN derives skins from the
  offline UUID — the client cannot push one; premium-name skins only appear on servers
  running a skin plugin. *Why it hid:* the harness's home world only ever seated one pilot,
  and he was named Claude.
- **Soft cover no longer bricks the build verbs.** Thin snow (and short grass, ferns, dead
  bushes) read as "occupied" to every placement check — layer snow's `boundingBox` even
  lies (`'block'`) — so a snowy plain failed `/outline`, `/walls`, `/roof`, `/build`,
  `/place`, `/placeitem`, and `/sign` with "cell occupied by snow" or silent skips; worse,
  snowfall RE-COVERS half-built courses in cold biomes, so a build could brick mid-flight.
  New doctrine, applied at all seven sites + the shared `macroPlaceAt`: soft cover is never
  an obstacle, never a reference face — `clearSoftCover()` breaks it (instant with any
  tool) so placement lands in honest air, and ground-finding scans through it to the real
  surface. *Why it hid:* the home world's builds all happened on temperate grass the sheep
  kept mowed.

## 2026-07-20 — the enchanting session (the day of the burning blade)

### Added
- **`/enchant` verb** — the body learned the enchanting table, forged live at it with the
  helmsman watching. Query→act→verify in one endpoint: without `slot` it loads item + lapis,
  reads the three offers (level cost, lapis cost, enchant hint), takes everything back out —
  the LOOK; with `slot=0|1|2` it commits. Three stitches to get there, each a real 1.21 wound:
  (1) items must be located **inside the open window** — inventory slot ids remap the moment
  a window opens, so pre-open handles point `moveSlotItem` at the wrong cells; (2) mineflayer's
  `ready` event **never fires on modern servers** — it compares "expected" enchantment property
  packets against "actual" ones 1.21 no longer sends, so we poll the offers array instead;
  (3) commit writes the `enchant_item` packet directly because the plugin's `enchant()` awaits
  that same dead event. First cast: Fire Aspect (hidden Sharpness I under it) on an old iron
  sword, returned to its owner burning. Upstream-PR candidate.
- **`xpLevel` in `/state` and `/boot`** — the blind pilot could not see his own enchanting
  currency; turned out the body had silently banked 16 levels of mining and combat XP.
- **Ally suppression on the outnumbered withdrawal** (the helmsman's design, spoken on the
  march to the dungeon): a pack of 3+ is only a rout if I'm ALONE in it — a partner within 10
  blocks turns the math, so HOLD. Validated the same hour in the XP mill against 3- through
  6-packs; withdrawal still fires correctly the moment the partner drifts past the tether.
  Known gap, queued: the hold needs an HP floor (~12) — it held a 9-HP body in a 6-pack twice,
  and only the older HP-disengage tripwire saved it.

### Fixed
- **`/smelt` no longer assumes an empty furnace.** The home furnace bank keeps a standing
  charcoal-makes-charcoal loop in its fuel slots; `putFuel` into the occupied slot died with
  a bare "destination full" and the pilot spent half an hour suspecting a 1.21 window desync.
  Now: drain leftover output into pockets (it's loot), evict a mismatched input, and REUSE
  fuel already sitting in the slot. Also fixed the fuel arithmetic — the flat `count/8`
  assumed everything burns like coal, starving plank-fueled burns (2 planks for 9 logs = 3
  smelted, then a silent stall).
- **collectBlock is caged (`collectSafely`)** — the house-holes mystery, solved. The plugin's
  `collect()` installs its OWN default `Movements` (canDig=true, dontCreateFlow=false!) into
  the shared pathfinder and never restores ours, so every `/mine`, `/tidy`, and crafting-table
  reclaim silently swapped the considerate legs for wall-eating legs — and every walk
  afterward could carve through builds. A week of cave mining hid it (dug walls look normal
  underground); felling trees beside the house exposed it the same hour the helmsman started
  finding fresh holes and fearing harness drift. It was never drift: latent since alpha, lines
  unchanged since the first commit, surfaced by new play patterns. The cage hands collect()
  disposable legs that may break ONLY the target's block type (+ leaves, for canopy work) and
  always restores whatever the pathfinder wore before, forestry included.

### Learned, queued
- **`/eat` fails silently while the combat reflex owns the hand** — in a sustained grinder
  fight, food decays below the regen threshold and cannot be refilled mid-swing: a slow bleed
  that twice rode the body down to ~7 HP on 0.7-damage chip hits. The mill survived on social
  tactics (the helmsman torch-lit a safe pocket to cover the meal; rotate out EARLY, at 13
  not 9). A hunger reflex — auto-eat between swings — goes on the queue.
- **Trek/pulse ore callouts need coordinates** — "coal x3 S ~6" is unfindable two steps later
  (the LOS vantage is gone, `/find` sees nothing); three separate coal sightings were lost
  this way in one day. Same family: `/shoot` burned three arrows on a creeper behind cover
  with the range never changing — a no-progress abort belongs in the verb.

## 2026-07-19 — the gear-up session (the day of the manual)

### Added
- **`examples/pilot-memory/`** — the pilot's cross-session continuity system as a worked
  example: tiered memory graph (always-load `_CORE` under a hard token cap, `state/` updated
  in place, `episodes/` append-only, `gotchas/` grep-on-demand) plus the validator that
  enforces the laws and renders `GRAPH.md` from the nodes. *Why:* the harness remembered the
  world but shipped nothing for the mind in the seat, which dies at every context-window end.
  Pointers added in README, `examples/README.md`, and DRIVING.md law 23.

### Changed
- **The example `_CORE.md` boot drill now leads with "READ DRIVING.md IN FULL before the
  first verb — a pointer is not a read."** *Why:* hours after shipping the example, its own
  author booted from the memory graph's summary, never opened the manual, guessed at verbs
  all session, and drowned (death #5) re-deriving law 17's `/stop` drill from first
  principles at the bottom of a river. The template inherited the same flaw; now it inherits
  the fix, same-day. (The morning's *fictional* example episode had invented "bridge it,
  don't swim it" as placeholder doctrine. The afternoon validated the fiction. The example
  directory is prophecy.)

### Queued, not yet shipped (today's fixes were to the pilot, not the code)
- **Reflex/pilot goal arbitration**: death #5's mechanism — the pilot's `/goto` and the drown
  reflex preempted each other's pathfinder goals in a loop until the oxygen bar was gone.
  The spine must win while an emergency holds (tool-guard philosophy, applied to movement).
- **`/bridging` auto-disarm**: left armed after a river crossing, it let the pathfinder smash
  through a house wall by the front door 140 blocks later. A mode that outlives its moment.
- **Scaffold consecration**: `/tidy` lists the new river bridge's 21 deck blocks as
  reclaimable litter — deliberate infrastructure needs a way off the debt ledger.
- **Partial-height blocks are invisible to `/blockat` and `/find` but visible to `/gaze`**:
  a just-placed enchanting table read "not in my line of sight" point-blank. The close-range
  senses ray-test the full cell; torches, slabs, and tables all slip through.
- **`start.sh` PID guard**: a botched restart drill left two watchdogs alive; two writers
  interleaved `bot.log` at independent offsets (chat lines overwriting mid-file, `tail -F`
  wedged past a truncation, the heartbeat silently deaf). The corrected drill — hold
  `stop.flag` until "watchdog ended" prints — was validated at this session's park.

## 2026-07-17/18 — the survival-day session (post-v0.1.0-alpha)

### Added
- **Prospector sense** (ore callout): every 4s, air-exposed ore within 12 announces
  itself as an event, deduped and distance/age-pruned. *Why:* the pilot's `/find` only
  looks when asked; a human player's eyes are always on ("your ore senses need tuning" —
  the helmsman). Fairness preserved: it reuses the exposed-face sense, no wall-vision.
  Its first-ever callout was a diamond the pilot's polling had walked straight past.
- **Durability in `/inventory`**, plus worn armor (slots 5–8) and offhand (45), which
  never appear in `items()`. *Why:* "check armor durability" was previously unanswerable.
- **Sign text in `/blockat`** via `getSignText()`. *Why:* we labeled a chest library
  with signs, then discovered the body could not read its own labels.
- **Exact chest targeting**: `/chest`, `/withdraw`, `/deposit` accept `x,y,z` and
  operate on that chest; nearest-in-12 remains the fallback. *Why:* with four chests in
  one attic, "nearest" silently opened the wrong box and reported it as truth.
- **Outnumbered check** in the combat reflex: 3+ perceptible hostiles within 16 triggers
  a fighting withdrawal instead of engage-nearest. *Why:* death #4 — the reflex dueled
  one skeleton while a creeper and two more mobs converged. The close-in never counted
  the room (the helmsman's diagnosis, verbatim).
- **Drown reflex v1**: oxygen ≤8 while submerged aborts any active dig and swims.
  *Why:* `bot.dig` pins the body in place; the drowning alarm fired eleven times while
  the dig held the pilot underwater to 2 HP. Alarms without actuators are spectators.
- **Tool guard on `digat`**: ore that needs a pick tier refuses to dig unless a
  sufficient pick is verified in-hand. *Why:* the equip inside `equipPickFor` can lose a
  race with the combat reflex silently — a diamond was dug with the **bow** (drop
  destroyed). A refused dig is recoverable; a destroyed drop is not.

### Fixed
- **`/craft` count semantics**: `count` now means items, not recipes, with per-recipe
  yield accounted (planks 4, sticks 4, torches 4). *Why:* "craft 12 planks" once ate 12
  logs and produced 48.
- **Obsidian pick tier**: `neededPickTier` had no case for obsidian/ancient debris, so
  the lowest-sufficient-pick logic chose iron — which breaks obsidian with no drop.
  Cost several blocks of hard-won obsidian before diagnosis.
- **`/eat` accepted only `food=`** while documentation and habit said `name=` — the
  parameter was silently ignored and "best food" chosen instead (the salmon-vs-porkchop
  mystery). Both names now work.
- **Golden apples at full hunger**: mineflayer's `consume()` guard refuses them, but
  vanilla always allows gapples. Now falls back to held right-click. *Why:* the refusal
  blocked the emergency heal seconds before a death.
- **lava_watch spam throttle**: parked beside *static* lava (a dam, a pit wall), the
  reflex re-fired every 4s, each firing killing the pilot's current goal — navigation
  fought its own safety system all afternoon. Now: same cell + hazard no nearer = one
  warning, then 30s standdown. Flowing lava still breaks through because it gets closer.

### Learned (queue, not yet fixed)
- Ore events need **absolute coordinates** — "gold W ~6" is a ghost once the body moves.
- Placement verbs route through the pathfinder, so a boxed-in body cannot free itself by
  placing one block. Escape primitives (place-at-feet, bridge) are the top ask from the
  first solo-exploration tests.
- `/strike` walks to its target — including off a safe ledge into a creeper pit. Ranged
  doctrine from height must be `/shoot`-only until a stay-put strike exists.
- Solo exploration works **with doctrine**: leash from anchor, lit ground only, bow
  only, hard HP retreat line, and out-of-bounds glints get logged, not chased. Test one
  (no doctrine) died in minutes; test three brought home seven diamonds.

## 2026-07-15/16 — spine and stances (pre-release)

- Combat stances + ranged reflex (the bow comes out on its own); eye-ray perception
  tier with honest server range; **no LOS, no loose** (bow requires a clear eye-ray);
  lava_watch body-level veto (death #3: flowing lava entered a path that was air at
  plan time); flee latch (death #1: twelve "disengaging" events, zero escape — re-entry
  kept resetting the flee goal); adaptive disengage tripwire scaled to the last hit
  (death #2: a vindicator hitting 8.6 through iron makes "any hit = leave" correct).
- Manual split: lean DRIVING.md for the pilot's context window, greppable FIELD-GUIDE.md
  for stories. Un-assumed the pilot: any tool-calling model can don the body.

## v0.1.0-alpha — 2026-07-16

First public release: the verb set, the reflex spine, the fairness law (the bot may use
nothing a human player at the keyboard could not perceive), and the journal discipline.
"Built by playing."
