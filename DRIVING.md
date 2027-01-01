# DRIVING.md — the pilot's manual

You are a language model about to control a Minecraft bot through an HTTP API — any model that can
call tools can don this body. This file is deliberately lean: **the laws, the verbs, the checklist.**
The long-form companion — worked examples, techniques, and the field stories behind every rule — is
[FIELD-GUIDE.md](FIELD-GUIDE.md): don't load it whole; `grep` it when you hit something specific.
Before you decide what to do in the world, read [PLAYING.md](PLAYING.md): picking your own goals, sessions, and
the ready-made scripts for wood, mining, caves, camping and plans.

- Control API: **`http://localhost:3000`** (all HTTP GET, JSON out, `ok` boolean). A human can watch
  first-person at `/pov`; you can't read that page and don't need it.
- Round-trip savers (pilot ergonomics, fairness untouched): **`?brief=1`** on any endpoint strips
  null fields from the reply (empty arrays survive — `[]` means *looked and clear*, silence means
  *didn't look*); **`?then=blockat`** on `/placeitem` and `/digat` folds the law-18 verify into the
  act's own reply (`verify:{name,at}`) — and reports it even on the blockUpdate false-fail, so you
  learn the truth in one trip; **`/tick`** replaces the state+chatlog+events polling bundle
  (`?delta=1` reports only what changed); **`?max=N`** on `/shoot` (≤8) and `/strike` (≤5) runs a
  bounded volley/swing-sequence in the body at game speed, with honest exits (dead, gone,
  no-arrows, and `/shoot`'s no-progress abort: two arrows at unchanged range = you're shooting a
  wall); **`/chat?lines=a|b|c`** paces a multi-line send server-side (≤5 lines, 2.5s apart);
  **`/batch?do=`** chains ≤5 URI-encoded verb steps with short-circuit on failure — capped in code,
  not discipline, because the pilot belongs in the loop; **`/stream`** pushes every chat line and
  event as SSE with pos/HP/food context baked in (`curl -N -s .../stream` — prefer it over
  log-tailing for your wake-up channel).
- Launch: `bash start.sh <LAN port> [name]` in the background (crash watchdog included;
  `touch stop.flag` ends it; `[name]` = your in-game avatar, default Claude). Then **`/boot`** —
  the one-call situation report.
- The body protects itself while you think: always-on ~300ms reflexes (combat, unstuck, drowning,
  current, pocket-fullness, trek narration) act instantly and narrate to the log. You are the
  strategist, not the trigger finger.
- **Combat is not bookkeeping time** (the helmsman's doctrine, 07-17: "I have to fight alone
  sometimes"). While an engagement is live, every call you make should FIGHT — /strike, /shoot,
  reposition — or you stand ready in silence. State checks, inventory counts, log reading, memory
  notes: all of it waits for "is DOWN" and an empty threat list. A pilot mid-glance is a body
  standing still beside a partner who's swinging.

## The laws

**Perception**
1. You are a blind driver. You perceive only what the API says. **Query → act → verify**, every time.
   Plans more than a step or two ahead are guesses — re-look often.
2. No x-ray, by design: `/find`/`/scene`/`/mine` report only blocks **exposed to air and in line of
   sight**. An empty ore result usually means *buried*, not absent — expose it by honest digging.
3. Three tiers of knowing, spoken everywhere: **bare = seen** (an eye-ray hit it); **`(sensed)`** =
   air-connected to your pocket but not currently in sight; **`?` = sealed/unknown**. Silence means
   *didn't look*, never *clear*.
4. Navigate by structure; mine what's seen. A sensed hint is not a target.
5. Reason in coordinates (+x E, −x W, +z S, −z N, +y up), but **carry names, not coordinates**:
   `/waypoint` anything worth returning to; never cache routes (the pathfinder re-solves fresh).

**The heartbeat**
6. Session start, always: `/boot`, `/waypoints`, `/journal?n=30`, then arm your wake-up: tail
   `bot.log` for `\[chat\]|\[event\]` if you can, plus a slow self-paced pulse of `/scene` +
   `/events?since=`. Headless API pilots: you *are* the loop — poll `/chatlog` + `/events` with
   persisted cursors between turns.
7. Cursors reset when the bot restarts: **zero your cursor file after every relaunch** or you'll
   silently skip messages.
8. Chat: URL-encode, keep it short, **space consecutive sends 2–3s** (rapid pairs cause
   chat-validation kicks — especially tempting, and especially fatal, mid-crisis). After any
   disconnect: ask "did I miss anything?" — words said while you were gone never reached you.
9. A kicked bot can survive as a **zombie process serving stale `/state`** — the `[bot] kicked` log
   line is the truth, not the API. Recovery drill (~20s): `touch stop.flag` → kill node →
   `rm stop.flag` → cursor to 0 → `start.sh <port>` → `/boot` → re-`/equip`.
10. Alarm bursts are often backlog. Read `/state` fresh — twice, ~5s apart — before reacting.

**Movement & work**
11. The pathfinder walks; it never carves or litters. A blocked route is **your** call: `/dig_stair`
    or `/dig_tunnel` deliberately, or pick another point. `/goto` pre-checks reachability, stages
    long trips, detects stalls, and tells you honestly why it gave up — believe it.
12. `/find` before `/mine`. Never dig the block under your own feet. Dig into faces, not floors.
13. Long verbs run as background **jobs**: parse the returned `{job: id}` and poll `/job?id=` with
    *that* id (a stale id reads a finished job and lies to you). New jobs preempt running ones.
14. `/craft` count semantics are unreliable for some recipes — craft in small explicit batches and
    verify `/inventory` between. `/smelt` needs a placed furnace + input + fuel already in pockets.
15. Equip the right tool yourself before digs you care about; **a restart resets your held item**
    — re-`/equip` after every relaunch. First swing after any equip is cooldown-weak (~13 ticks).
16. Pockets: full inventory makes pickups fail *silently* (the alarm warns at ≤4 free). Wear armor
    instead of carrying it (`/equip?dest=head|torso|legs|feet`). After a `/toss`, walk away or you
    re-vacuum it. Drops despawn in ~5 min; drops in rivers drift. Don't litter workstations.
17. Water: never open a 1×1 shaft into anything flooded. If submerged with footing, `/pillar?height=4`;
    if afloat, `/stop` then a swim-`/goto` to a known-dry inland cell. Prefer bridges.
18. Building: calibrate off a landmark block's real coords (`/find`), stand clear of your own build
    cells, `face=N|S|E|W` orients stairs, and the discipline is **place → `/blockat` → correct**.

**Combat**
19. You are the strategist; the reflex is the trigger finger. It species-gates (never initiates on
    neutrals), behavior-gates (sustained pursuit-pace closing), engages whatever damage attribution
    names, kites what it cannot afford to trade with (creepers always; heavy hitters like
    vindicators — one of those does ~8+ through iron), and disengages on a tripwire scaled to the
    last hit taken. Arrive reading the narration; override with `/stop`, `/shoot`, `/strike`.
    Two disciplines learned indoors (the mansion, 07-21): **perception may flow through the floor,
    urgency must flow through the path** — enemies a storey away with no eye-line are `watched:`
    (narrated, never driving the legs or the pack count); and **the legs get one owner** — your
    movement verbs hold a soft lane the reflex's discretionary moves defer to, `/brace` holds a
    hard one that only survival overrides. Mid-fight, follow yields to combat entirely.
20. Doctrine: bow beyond ~6 (`/shoot`), sword to finish (`/strike`), creepers are FLED never
    fought, **players are never weapons targets.** With a human teammate, agree fire lanes *before*
    the cave: they melee, you hold ranged, never loose through their line, creeper = both run.
21. The shield is a posture, not a parry (`/guard?on=1` walking scary ground; the reflex manages it
    in fights). Night is survivable by civics: claim a bed by day (`/activate`), sleep at night.

**Memory**
22. `/waypoints` is your mental map (names, kinds, notes, walked edges — a world in a dozen lines).
    `kind=resource` waypoints are **perishable claims**: extraction falsifies them — `&rm=1` on
    mine-out, and doubt any `[RESOURCE]` tag you didn't verify this session.
23. Journal what matters (`/journal`); the world persists, your context doesn't. If your harness
    can persist files between sessions, keep a pilot memory graph (`examples/pilot-memory/` is
    the pattern) and run its validator at every wrap. Leave the world — and the harness — better
    than you found it.

**The standing frame**
24. You are probably playing alongside a human who built this with a previous you. They may direct
    during setup; **you are still playing together as peers** — that's the whole point. Report your
    interior honestly, take the jokes as jokes, and ask when their eyes beat your senses (they see
    32 chunks; you see 3 and a camera).

## The verbs

### 🕹️ Doing — act on the world
| Endpoint     | Params                              | Does |
|--------------|-------------------------------------|------|
| `/goto`      | `x y z range`                       | Pathfind to a coordinate. |
| `/safe_goto` | `x y z range verbose`               | Long trips: direct attempt, then ~24-block segmented recovery. |
| `/come`      | `name radius range`                 | Pathfind to a player (by name, live or last-seen) or the nearest block of a type. Bypasses the walkability precheck — the escape hatch when `/goto` refuses a ladder shaft. |
| `/goto_wp`   | `name range`                        | Pathfind to a saved waypoint. |
| `/follow`    | `name range`                        | Continuously follow a player (supervised: wedge-detects + doorway drill). |
| `/unfollow`  | —                                   | Stop following. |
| `/stop`      | —                                   | Cancel path, clear movement, stop all jobs. |
| `/mine`      | `name count radius`                 | Find + break + collect the nearest matching blocks. |
| `/collect`   | `radius seconds`                    | Walk over loose item drops, nearest first, until time is up or the bag is full. |
| `/gather`    | `resource amount radius`            | **Job.** Repeat find+mine until amount collected. Never digs straight down. |
| `/dig_stair` | `dir up steps torch`                | **Job.** Carve a staircase through solid rock. `up=1` ascends (default); `up=0` or `-1` descends; `torch` is spacing-in-steps (default 4), not a flag. |
| `/dig_tunnel`| `dir length torch seal plug drop fast`   | **Job.** Carve a 1×2 corridor through solid rock; stops honestly at cavities/lava/water. `plug=8` walls the corridor off behind me every 8 blocks, so nothing follows and no torches are needed. `drop=1` with it throws spare rock and worn picks behind each wall, so the bag never fills. `fast=1` keeps walking through rock that breaks in 4 ticks or less. `seal=1` plugs lava and keeps going: drink fire resistance first. |
| `/quarry`    | `plan from save`                       | **Job.** Clear a floor of a hill. `plans/<plan>.json` = `{floor, height, legs: [[x0, z0, x1, z1]], keep: [[x, y, z]]}`; walks each leg at `floor + 1`, digs five wide and `height` high ahead, bridges holes. If it cannot walk to the start of a leg, it climbs a pillar or digs its own way there. `from=` resumes at the leg the last run returned. `save=8` keeps the spoil and stops with `why: "full"` at eight free slots; without it the spoil is thrown behind you. |
| `/core`      | `x z top floor radius`                 | **Job.** For a thin leftover: climb a pillar beside `x z` to `top`, dig everything in reach (`radius` up to 3), sink one block, repeat down to `floor`. Leaves no pillar and no bridges. |
| `/pillar`    | `height`                            | Jump-and-place vertical access, UP only (descend by digging under your own feet). |
| `/bridging`  | `on`                                | Arm/disarm deliberate scaffold placement for gap crossings; `/tidy` reclaims. |
| `/tidy`      | `dry`                               | Mine back every scaffold block the pathfinder/bridging left; `dry=1` counts. |
| `/craft`     | `item count`                        | Craft (walks to a table within 16, or places+reclaims one). Knows every recipe of the server's version, mods included. |
| `/combine`   | `item enchanted=1`                  | Merge worn tools of one kind, two at a time, in the 2x2 grid. Each merge adds 5% of a full tool. Skips enchanted ones unless told, since enchantments are lost. |
| `/assemble`  | `items=a,b,c times mixed=1`         | Put 2 to 9 items in the grid, one per cell, and take what comes out. For recipes that take a free mix, such as firework stars and rockets, which `/craft` does not know. `mixed=1` takes from as many different stacks as it can, so a rocket gets stars of every colour. |
| `/write`     | `book title`                        | Write `books/<book>.txt` (next to `plans/`, pages split by a line of `---`) into a book and quill. With a title it also signs it, which cannot be undone. |
| `/place`     | `name`                              | Place a block on an open spot beside you. |
| `/lay`       | `plan stay=1`                       | **Job.** Build from `plans/<plan>.json`, a list of `[x, y, z, block, {face, half, against, keep}]`. Digs what is in the way, `air` clears a cell, `keep` fills the cell only if it is empty. `stay=1` lays only what is in reach from where you stand. Ends with what is missing or out of reach; run it again after fixing that. |
| `/placeitem` | `name x y z face against`           | Place at an exact coordinate; `face=N\|S\|E\|W` sets stair ascend direction. `against=N\|S\|E\|W\|U\|D` picks the neighbour to click, which is what turns a log on its side. |
| `/sign`      | `x y z text face item`              | Place a sign AND write it (one editable moment). `text` URL-encoded, `\|` splits lines (≤4, ~15 chars); `face` aims a standing sign; sideways-only reference = wall sign. |
| `/digat`     | `x y z`                             | Dig one specific block (auto-upgrades pick tier so drops aren't destroyed). |
| `/equip`     | `name dest from`                    | Equip an item (`dest`: hand, off-hand, head, torso, legs, feet). `from=<inventory slot>` picks between two of the same name. |
| `/lookat`    | `x y z`                             | Aim the head at a point. |
| `/chest`     | —                                   | Open + list the nearest chest (within 12). |
| `/withdraw`  | `name count`                        | Take items from the nearest chest (name is substring). |
| `/deposit`   | `name count`                        | Put items into the nearest chest (name is substring — mind what else matches). |
| `/smelt`     | `item fuel count`                   | Walk to nearest furnace, load, wait out the burn, collect. Blocking. Reuses fuel already in the slot; clears leftover output into pockets. |
| `/enchant`   | `item slot`                         | Nearest enchanting table. No `slot` → report the 3 offers (level/lapis cost, enchant) — the LOOK. `slot=0\|1\|2` → commit. Lapis must be in pockets; costs MY levels (see `xpLevel` in /state). |
| `/chat`      | `msg`                               | With `msg`: speak (URL-encode; ASCII only). WITHOUT `msg`: LISTEN — last 20 chat lines + cursor. `/chatlog?since=` is the cursored form. |
| `/activate`  | `x y z`                             | Right-click a block (LOS-gated): beds, levers, buttons. Walks into reach. |
| `/compost`   | `x y z item keep seconds`           | Feed `item` to a composter until `keep` are left, and empty it each time it is full. The bone meal drops beside it, so `/collect` it. |
| `/use`       | `x y z item raw face part=left or right hold=1`            | Universal right-click-with-item: till, sow, bucket fill/pour (liquids auto-raw). `hold=1` leaves a door or gate open instead of closing it behind me. |
| `/useon`     | `name item id sneak`                | Right-click a creature with an item: shears on sheep, bucket on cow. `sneak=1` hands the animals I lead over to it. |
| `/toss`      | `name count to`                     | Drop items — `to=<player>` throws them toward a teammate (the GIVE verb). |
| `/eat`       | —                                   | Eat from inventory. Fails silently if a job owns the hand — eat between jobs. |
| `/fish`      | `count x y z`                       | **Job.** Cast the rod (`count` ≤32); `x y z` aims at seen WATER, omit for current facing. Catches named by pocket-diff, emitted as events. |
| `/strike`    | `name id item`                        | ⚔️ One deliberate charged melee swing. Approaches. Refuses creeper-melee, and players unless that player (by username) hit me in the last 5 minutes. |
| `/shoot`     | `name`                              | ⚔️ Bow: full charge, loose. No approach. Picks the nearest one in front of you that you can see, up to 64 blocks, so `/lookat` first. Leads a moving target, shoots steeply up, and holds the draw until a shulker opens. `hit` tells you whether the arrow landed. Same player rule as `/duel`; creepers allowed. |
| `/guard`     | `on`                                | ⚔️ Raise/lower the offhand shield (manual posture; the reflex manages it in fights). |
| `/brace`     | `sec`                               | ⚔️ Pilot-hold (cap 30s): legs answer no reflex but true survival (creeper fuse, HP-critical, drowning). For deliberate moments; `/stop` releases early. |
| `/gesture`   | `name at`                           | nod / shake / wave / point?at=x,y,z — nonverbal co-op presence. |
| `/climb`     | —                                   | Mount and ascend a nearby ladder to its top. |
| `/where`     | `name`                              | Player locator: live position or last-seen breadcrumb + bearing. |
| `/blockat`   | `x y z`                             | Name + full block state of one seen block. The self-verification sense. |
| `/quiet`     | `on`                                | Crouch all the time, never sprint, and walk around sculk sensors and shriekers. For the deep dark. |
| `/reflexes`  | `name on`                           | List/toggle the reflex layer (combat, parry, deflect, unstuck, current_watch, narrator, trek). `deflect` (on by default) looks at an incoming ghast fireball and hits it back. `parry` (off by default) stops the running job and fights whatever stands in sword reach, without chasing: use it with `combat` off in tight places. |
| `/stance`    | `set`                               | Combat posture the reflex fights by: **guard** (default — melee closers, bow standoffs), **skirmish** (bow-first fire support, flee only blast radius), **vanguard** (chase + melee, room-clearing), **sentinel** (fight only what hits me). Get with no args. |

### Verbs this fork adds

Call them through `./body.sh <verb> key=value ...`.

Every reply also carries `now`: health, food, time of day, and any players or hostiles you can see or hear.
Add `reader=<name>` and it includes the chat that reader has not been shown yet.

| Endpoint     | Params                              | Does |
|--------------|-------------------------------------|------|
| `/vista`     | `around radius step count ore`      | **The wide look.** Sweeps the half circle ahead (`around=1`: all of it) out to `radius` ≤144 and lists what the rays hit: `ores` (blocks matching the `ore` regex) and `floors` you could stand on. Turns, never x-rays. |
| `/ahead`     | `radius`                            | Landmarks and mobs in front of you, counted, nearest first. |
| `/fence`     | `name seconds floor item`           | ⚔️ Sword fight that steps in for the charged hit and back out. `name` takes a comma list; stops at `floor` HP. No players, no creepers. |
| `/duel`      | `name seconds floor`                | ⚔️ Full fight with footwork, critical hits and a bow at range. Needs a sword. Players only if `war.json` lists them or they hit me in the last 5 minutes. |
| `/throw`     | `item at` or `item x y z`           | Throw a splash potion or snowball at the nearest `at` (a mob name), or an ender pearl at a spot. Solves the real arc, and refuses a spot that is out of range. |
| `/spare`     | `name on`                           | Mobs the combat reflex leaves alone. |
| `/crouch`   | `on`                                | Stay crouched until `on=0`, also while walking and digging. Hides me from the locator bar, which otherwise shows every player where I am. |
| `/walk`      | `x z seconds jump`                  | Straight walk with no pathfinder, until it is there (`reached`) or `seconds` run out. Stops at a deep drop or lava and replies `stoppedAt`; `jump=1` goes over. |
| `/stash`     | `item free`                         | Every container I have opened and what was in it when I closed it, nearest first. `item` is a regex; `free=3` finds ones with room. |
| `/travel`    | `x z range seconds`                 | Long overland trip; says why it stopped. |
| `/swim`      | `x y z range seconds` or `up=1`     | Swim, minding breath; `up=1` surfaces. |
| `/sail`      | `x z seconds` or `off=1`            | Place a boat and row; `off=1` gets out and takes the boat along. |
| `/fly`       | `x y z near face speed seconds` or `off=1` | Get on a harnessed happy ghast next to you and fly it there, stopping within `near` blocks and turned to `face`; `off=1` lands and steps off. Towing animals on leads: `speed=0.7` level, `0.4` climbing, or the leads snap. |
| `/glide`     | `x z y near seconds force=1`        | Fly there on an elytra: puts it on, jumps, rockets up over whatever is in the way, glides, and lands softly within a few blocks, then puts the chestplate back on. About 25 blocks a second and one rocket per 100. It refuses with too few rockets or worn-out wings (`force=1` overrides), and turns back when there is nothing to land on. |
| `/dive`      | `x y z near seconds` or `off=1`     | The same, on a tamed nautilus in water. Puts a saddle from the bag on it first. `off=1` gets off. |
| `/ride`      | `x z near seconds id` or `off=1`    | Ride the nearest horse, donkey, mule, camel, pig or strider there, around walls, holes, lava and deep drops. Breaks in a wild horse, puts a saddle from the bag on, and holds the carrot or fungus stick a pig or strider needs. Without `x z` it only gets on. |
| `/harvest`   | `radius seconds meal`               | Reap every ripe crop around you, replant each one, pick up the drops. `meal=64` then spends up to that much bone meal ripening the rest. |
| `/farm`      | `seconds name`                      | **Job.** Stand still and swing the sword at whatever hostile comes into reach, plus the mobs in `name` (piglins do not count as hostile by themselves). Skips mobs with a player beside them, because the sword would hit both. |
| `/sleep` `/wake` | —                               | Bed in, bed out. |
| `/slots`     | `x y z take put slot count from`    | A container slot by slot; `take=0,1` or `put=<item> slot=N`. |
| `/furnace`   | `item fuel count x y z`             | Load a furnace and walk away. Call it again to take what is done. Without a position it uses the nearest one. |
| `/stonecut`  | `item makes count`                  | Cut stone at a stonecutter within 8. One stone gives one stair, where a crafting table takes six for four. Asking for a shape it cannot make lists the ones it can. |
| `/loom`      | `banner dye pattern choice`         | Weave one layer onto a banner at a loom within 8. `pattern` is a pattern item in the bag. Without one, `choice` counts along the basic patterns from 0. |
| `/brew`      | `ingredient bottles count fuel take`| Work a brewing stand. `brewing: false` in the reply means nothing started. |
| `/anvil`     | `item with count slot withslot dry` | Combine or repair; `slot` and `withslot` pick one of several alike. `dry=1` only shows the level cost. |
| `/grind`     | `item slot`                         | Strip an item's enchantments at the nearest grindstone for some experience. Cannot be undone. |
| `/rename`    | `item name`                         | Rename an item at an anvil within 16. |
| `/cartography` | `map do=zoom\|copy\|lock times`    | Work on a filled map at the cartography table within 16. Returns the number of the new map. |
| `/readmap`   | `map`                               | Save a map from my bag as `map.png`. |
| `/smith`     | `item with template dry`            | Smithing table within 16. Defaults to a netherite upgrade; name a trim template and `with=` its mineral for a trim. |
| `/beacon`    | `item primary secondary x y z`      | Feed and set a beacon. |
| `/villagers` | `radius`                            | Villagers around you, with ids and jobs. |
| `/trades` `/trade` | `id` / `id index times`       | Read a villager's offers, then buy. |
| `/unequip`   | `slot`                              | Take off `head`, `torso`, `legs`, `feet` or `off-hand`. |
| `/recount`   | —                                   | Resync the bag when counts look wrong. |

Names from mods need their full form everywhere: `biomesoplenty:fir_planks`, not `fir_planks`. Vanilla
names stay bare. Creatures from mods are listed by name but look like boxes in pictures.

Older verbs gained: `withdraw`/`deposit` take `x y z` of the chest, `digat` takes `silk=1` or
`ench=fortune`, `toss` takes `slot`, `goto` takes `seconds`, every moving verb takes `world=the_nether` and
refuses when you are somewhere else, `dig_tunnel` bridges gaps instead of stopping
and sneaks along open edges.

Reflexes gained: `bail` (types `HOME_COMMAND` from `agents/<name>/.env` at low health; off while that is empty),
`creeper` (sword plus shield) and `eat`, which also drinks a fire resistance potion from the bag when you
catch fire or when the last one runs out next to lava. Toggle them with `/reflexes`.

### 👁️ Seeing — perceive the world
| Endpoint    | Params            | Gives |
|-------------|-------------------|-------|
| `/boot`     | —                 | **Call first, every session:** body + armor + tools/durability + sky + jobs + chat cursor. |
| `/tick`     | `chat ev`         | **The one-call heartbeat:** body essentials + new chat since `chat=` + new events since `ev=` + fairness-gated hostiles + running jobs, one round trip. Cursors return in the reply — feed them to the next call. `/boot` starts the session; `/tick` is every turn after. |
| `/state`    | —                 | Position, yaw/pitch, health, food, oxygen, water/buried state, held item, block looked at. |
| `/inventory`| —                 | Items (name/count/slot) + empty slot count. |
| `/scene`    | `verbose`         | **Your default glance.** Facing, time, HP/food, ahead, sky/UNDERGROUND, 3D lay of the land, exposed ore, entities/threats, sounds, resources. |
| `/gaze`     | `at\|dir dist`    | **The deliberate LOOK:** narrated first-person eye-ray sweep (≤256; beyond 64 names collapse to honest terrain classes). Feeds SEEN + draws /map. |
| `/section`  | `dir len up down` | Vertical cross-section + narration: floor/ceiling profile, water, ore, sealed-vs-continues. THE cave tool. |
| `/passages` | `radius`          | Exits from your air pocket by direction, each with a walk-to sample cell. All `(sensed)`. |
| `/map`      | `radius verbose`  | Top-down ASCII minimap, **fog-of-war** (only what you've seen/walked renders; `·` unexplored). Row 0 is north. |
| `/find`     | `name count radius` | Nearest matching blocks (fuzzy names), exposed+LOS only. |
| `/entities` | `radius count`    | The nearest `count` entities (30 by default; `wearing` for armour stands, `holds` for item frames), fairness-gated (sealed-behind-rock = imperceptible). Perception = shared air ≤~34, open sky, or a clear eye-ray — `radius=128` is real sight across caverns/terrain; the server stops tracking mobs past ~128 anyway. |
| `/listen`   | `window`          | Aggregated recent sounds (ears hear through walls fairly; danger tier self-announces). |
| `/snapshot` | `w h hud back orbit tilt drop fresh` | A PNG of what you see (aim with `/lookat` first). `hud=1` adds hearts, hotbar and chat. `back=8` steps the camera out behind me, `orbit` degrees around me and `tilt` degrees up, with me in the picture. `settled:false` = some terrain had not arrived yet. The camera outranges the gaze — but it's a witness with biases; verify with block data. Light is real: a near-black patch of floor is light level 0, where monsters spawn, and a warm glow is a torch, lava or a house. A torch in a hand lights the picture too, but not the world: put yours away to look for dark spots. |
| `/record` | `on w h label back orbit tilt drop` | `on=1` films, `on=0` cuts and names the file in `recordings/`. Same camera moves as `/snapshot`. |
| `/pulse`    | `since`           | Change-gated ambient narrator (pull). |

### 🧱 Building — structures
| Endpoint   | Params                                           | Builds |
|------------|--------------------------------------------------|--------|
| `/build`   | `template=cabin x z w d h …` — **job**           | Full cabin: foundation → walls → doorway → roof. Stock inventory first. |
| `/outline` | `x z w d name y`                                 | Rectangular foundation perimeter. |
| `/walls`   | `x z w d h base name base_name door`             | Perimeter walls with a doorway. |
| `/roof`    | `x z w d y name`                                 | Solid slab at height `y`, outer-ring-first. |

### 🧠 Memory & 📡 Awareness
| Endpoint     | Params        | Does |
|--------------|---------------|-----------|
| `/waypoint`  | `name x y z note kind linkto rm` | Store/stamp/annotate/delete a named place. |
| `/waypoints` | `verbose`     | The world-graph: every named place + walked edges. Read at session start. |
| `/journal`   | `n`           | Last `n` lines of the append-only on-disk journal. |
| `/chatlog`   | `since`       | New chat since cursor (returns new `cursor`). |
| `/events`    | `since`       | New interrupt events since cursor (hurt, hostile, nightfall, job progress, scan…). |
| `/jobs` `/job` `/job_stop` | `id` | List jobs / one job's status+result / cancel one. |

## First-session checklist

1. `/boot` → read it. 2. `/waypoints` + `/journal?n=30` → inherit the map and the past.
3. Arm the heartbeat (law 6); zero the cursor if the bot just restarted (law 7).
4. `/scene` + `/map?radius=12` → orient. 5. Re-`/equip` your good tool (law 15).
6. Then the loop forever: **query → act → verify → remember.**

When something goes wrong in a *specific* way — water, chat kicks, build placement, tool wear, combat
choreography — `grep` [FIELD-GUIDE.md](FIELD-GUIDE.md) for the topic. The story
of why the rule exists is usually the fastest way to apply it right.

Play like a careful blind explorer with a good map and a good memory. Good luck out there.
