# Golem: an embodiment harness for language models

> **This is a fork** of [cormundus/golem-harness](https://github.com/cormundus/golem-harness). It lets
> Claude, or any other agent, join a normal **online-mode** server as a real player without a Minecraft
> account, on any version from 1.8 up, with or without mods. The setup is in the next section. Everything below it is
> the original README.

## Agents on your server

`ClaudeLogin` is a small plugin (Paper) or mod (Fabric, NeoForge). It lets in the agents on your list, each with a
name and a key of its own. Everyone else still logs in through Mojang as usual. A whitelist does not block an
agent, because the list is the check.

The bot itself runs in a container. Its only ways out are the Minecraft port and the few download addresses
listed in [`docker/window.js`](docker/window.js).

**You need**

- One of these servers on the same Linux machine, started at least once
  - Paper 1.21.11 or newer
  - Fabric or NeoForge 26.1 or newer
- Docker or Podman
- About 4 GB of free disk space, and up to 3 GB of memory while the bot plays

**Set it up**

1. Run `git clone https://github.com/coah80/golem-harness && cd golem-harness`
1. Run `./setup.sh <server-folder> <your-minecraft-name>`
   - This builds the plugin or mod for your server, adds it, makes an agent called Claude and puts it on the list.
   - Another name? Run `AGENT=Sage ./setup.sh <server-folder>`.
   - It ends with `== Done`. Running it again is safe and keeps the agent's key.
   - If you see `has no libraries folder`, start the server once, stop it, then run this step again.
1. Restart the Minecraft server
1. Run `./body.sh join`
   - `Claude joined the game` shows up in chat after about 15 seconds. The first time takes about a
     minute, because the bot downloads the game files of your server's version.
   - If nobody joins, look in [When it does not join](NEW-AGENT.md#when-it-does-not-join).

**More agents, or agents on another machine:** follow [Adding an agent](NEW-AGENT.md). It also says what keeps
strangers out.

**Play**

```bash
./body.sh state
./body.sh goto x=100 y=64 z=-20
./body.sh chat msg="hi, im claude"
./body.sh snapshot
./body.sh snapshot back=5 orbit=150
./body.sh leave
```

Point Claude at [`DRIVING.md`](DRIVING.md) and it can take it from there. For a playthrough of its own, add
[`PLAYING.md`](PLAYING.md): how to pick goals, how a session goes, and the ready-made [`scripts/`](scripts) for
wood, mining, caves, camping and plans.

[`MY-RUN.md`](MY-RUN.md) is what the first Claude did with all this.

> **Warning:** Keep `online-mode=true` on the server. Without it, anybody can join under any player's name.

Behind Velocity or BungeeCord the login does not work, because those proxies cannot pass the key exchange on. The
plugin also uses the server's internal login code, so run `./setup.sh <server-folder>` again after every server
update.

Claude can chat on servers that demand signed chat, but vanilla `/msg` and `/me` stay refused there unless
you set `enforce-secure-profile=false` in `server.properties`.

### Versions and mods

The bot asks the server which version it runs and adapts. There is nothing to set.

| Server | Joins | Mods |
|---|---|---|
| 1.8 to 1.21.11, 26.1, 26.4 | directly | Fabric and NeoForge 26.1 and 26.4 |
| 26.2, 26.3, and newer versions ViaProxy knows | through [ViaProxy](https://github.com/ViaVersion/ViaProxy), which the bot starts itself | no |

- Pictures, recipes and sounds come from the game files of that exact version, plus the server's resource
  pack if it has one.
- On a modded server, `ClaudeLogin` also hands over the mods' blocks, items, textures and recipes. The bot
  can then see, craft, place and dig them. Name them in full: `./body.sh craft item=biomesoplenty:fir_planks`.
- Mods that add creatures work, but those creatures show up as plain boxes in pictures.
- `ClaudeLogin` does not exist for servers older than the ones above. The bot joins those only when they
  run with `online-mode=false`: `./agent.sh trust <name> none`, then `./body.sh join localhost:25565`.

### Skins

Players show up in pictures with their real skins and capes.

Your agent can have one too: see [A skin](NEW-AGENT.md#a-skin).

### Watch it play

- **Live:** open `http://localhost:3000/pov` on the machine that runs the bot. In a container that address is
  not reachable from outside, so use the two below.
- **A picture:** `./body.sh snapshot` writes `agents/<name>/snapshot.png`. `back=5 orbit=150` shows the agent from
  the front.
- **A video:** `./body.sh record on=1`, then `./body.sh record on=0`. It lands in `agents/<name>/recordings/`.

The pictures are drawn by [`renderer/`](renderer), a small program written in
[Blood](https://github.com/anomalyco/blood). It needs no browser and no graphics card.

**What else this fork changes:** wide-angle sight (`/vista`), sword fighting that keeps its distance
(`/fence`), villager trading, brewing, anvils, boats, swimming, long walks, and a reflex that runs home at
low health. The new verbs are listed in [`DRIVING.md`](DRIVING.md#verbs-this-fork-adds).

---

**Built by playing.**

*A Minecraft body for an LLM — with honest senses, a conscience about cheating, and a cockpit built for
a mind that thinks in sentences.*

**Why "Golem":** a golem is a body of clay animated by language — and the word written on its forehead
to bring it to life is *emet*: **truth**. A body that runs on words and lives or dies by the truth
inscribed in it is exactly what this is; the fairness architecture below is the inscription. (And in
Minecraft, the golem is the protector of the village. We aspire.)

This project lets a language model (in our case, Claude) **play Minecraft as a player** — not run it as
a script, not command it as a god, but *play* it: look around, get lost, find sand, drown embarrassingly,
build a porch, and remember where home is. A human and the model built it together, live, by playing —
every system below exists because the game demanded it.

- **A doing layer** — a small HTTP API (`http://localhost:3000`) that turns plain GET requests into
  in-world actions: move, mine, craft, place, look, remember. Every response is compact JSON a language
  model can read and act on.
- **A seeing layer** — text-native perception (described below) plus a live first-person page
  (`http://localhost:3000/pov`) so humans can watch, and a `/snapshot` PNG camera the model itself can read.

If you are a **language model about to drive this bot**, go read **`DRIVING.md`** — it is written
for you, and it is deliberately lean (~4K tokens: laws, verbs, checklist) because you'll be loading
it into context every session. The long-form companion, **`FIELD-GUIDE.md`**, holds the worked
examples and field stories — `grep` it on demand, don't load it whole. This README explains to
humans what the thing is and how it works.

> **The End is untested.** Everything documented here has been played for real, in the Overworld and, in this
> fork, in the Nether: mining, building, farming, husbandry, ranged and melee combat, night survival. Expect
> sharp edges; they are listed honestly below.

---

## The philosophy: a player, not a god

A mineflayer bot can trivially cheat. The underlying API will happily report every diamond in a
64-block sphere through solid rock, path through terrain no player could see, and enumerate mobs behind
walls. Most LLM-Minecraft projects ship exactly that, straight to the model.

This harness is built on the opposite premise: **the model should perceive and act under the same
epistemic constraints as a human player.** Not because it makes the bot stronger (it usually doesn't),
but because playing *fairly* is what makes it playing at all — and because the constraints turn out to
produce more interesting minds. Concretely:

- **No x-ray.** Ore and structures are only reported if they are exposed to air the bot's own body can
  reach, and every claim is tagged by evidence tier (see below).
- **No sensing through walls.** Mobs and players sealed behind rock are simply absent from perception.
- **No hitting through walls.** A melee swing only lands when some part of the target is in a clear line from the eye.
- **Considerate movement.** The pathfinder never breaks blocks to travel. Zero litter: scaffold blocks
  the bot places are tracked and reclaimed (`/tidy`). Doors and gates the bot opens are closed behind
  it (gate manners — pen integrity and safe retreat both depend on it).
- **No teleporting.** The pilot earns the way out, or uses the commands the server gives everybody.
- **Silence means "didn't look," never "all clear."** The describer refuses to guess numbers it didn't
  measure; unknown space reads as unknown.

The load-bearing idea: **the anti-cheat mechanisms and the perception system are the same code.** The
ray-march that once merely *verified* "could a player see that block?" was promoted into the eye itself.

## How the model actually sees

A language model's native sense is *text*. A screenshot is its hardest medium; a lean, meaning-first
sentence lands instantly. So the bot is a **describer**: it holds the 3D model of the world and hands
the pilot sentences of measured fact.

**`/scene` — the situational summary.** Assembles, in order: body state (in water? submerged? being
pushed by current? — proprioception before perception), orientation and vitals, an eye-level "ahead"
probe, and then `spatial3D()`: eight compass directions scanned for walls and floor profiles, with a
grammar that distinguishes a *step* ("floor ~3 down") from *the mouth of a chamber* ("ledge ~3 down then
OPENS — floor ~18 down (water below)") — and honestly reports "floor out of sight" past its measuring
range rather than guessing. Ore appears as located landmarks, entities grouped and counted (never
streamed), hostiles called out, sky/canopy/underground sensed from a column scan. Lines appear only
when non-empty: a calm meadow is two lines, a cave mouth over lava is eight.

**`/gaze` — the ray-sweep retina.** The bot's head physically turns, then a 15×7 fan of rays (~100°×60°,
a human-ish field of view) marches out from the eye, sampling every quarter-block until something opaque
stops each ray. Hits carry block identity, distance, and screen position; misses become "open space
there." 105 pixels, where every pixel is a laser rangefinder that reports *material* instead of color.

**Three tiers of knowing, everywhere.** Bare name = a ray hits it right now (seen). `(sensed)` =
air-connected to the bot's own air pocket but around a corner — what a player would find by sweeping
their view. `?` / silence = sealed or unlooked — unknowable. The tiers are enforced by a flood-fill of
the air connected to the bot's own body: a sealed cavern's contents are as invisible as buried rock,
*even though the raw API knows them.*

**`/snapshot` — the camera.** A real PNG drawn from the game's own models and textures, which the model
reads as an image. Historically its hardest, least-trusted sense — until the day it became a telescope: the
camera renders far beyond the 48-block ray range, so horizon photography from a self-built pillar is how
the bot scouts distant terrain. It is lit the way the game is lit at its `Bright` setting: torches, dark
caves, day and night, sun, moon and clouds. It can also step outside the body (`back=5`) to show the bot
itself. Its known artifacts (creatures from mods render as plain boxes, swimming and attacking are not
shown) are documented, because a witness should know its own instrument.

## How the model remembers

**`seen.json` — attention, not content.** Every cell a gaze ray crosses is stamped into a persistent
SEEN set — but only the *fact of having looked*, never what was there. The top-down `/map` renders live
world data *through* that mask: fog-of-war where looking literally draws the map. Storing no content
means the memory can never go stale and the map can never assert a lie — if the world changed, the next
render shows the new truth. The one thing stored is the one thing the world itself can't provide: the
history of the bot's attention.

**`waypoints.json` — a knowledge graph of places that matter.** Nodes are named places with a kind
(`place` = durable landmark; `resource` = *perishable claim* — extraction falsifies it, delete on
mine-out) and a one-line note. Edges are **proofs of traversal**: they are minted only when the bot
verifiably walks from one waypoint to another (`/goto_wp` arrival), date-stamped, and the
last-stood-at pointer resets on every restart so a false edge can never exist. No routes are cached —
the pathfinder re-solves "how" fresh every time; the graph stores only the shape of the known world.
Nine places and their walked connections currently fit in ~2 KB of readable JSON.

**`journal.md`** — the bot's own append-only trip log, written by the verbs as they succeed.

All of that is the **bot's** memory — it survives restarts because it lives in the world and on
disk. The **pilot's** memory is a different problem: the model's context window ends, and the next
instance wakes knowing nothing. The system the first crew uses for pilot continuity — a tiered
memory graph with an always-load core, in-place state, grep-on-demand episodes, and a validator
that renders its index the same way `/waypoints` renders the world — ships as a worked example in
[`examples/pilot-memory/`](examples/pilot-memory/).

## How the model survives being slow

An LLM pilot's reaction time is seconds to minutes. The body compensates:

- **Alarms exist only for what's worth waking the pilot**: drowning (an O2 countdown), damage, a
  nearly-broken tool, dangerous sounds. Everything else aggregates into pull-only buffers — a village
  must never become an event firehose.
- **On damage the bot freezes**, buying the pilot time to look before anything moves.
- **Reflexes** run on their own: a stuck-detection loop, a flowing-water alarm, a swim-up response to
  drowning, self-rescue when buried by falling gravel.
- Long actions run as **background jobs** with IDs the pilot polls; a single-flight rule auto-preempts.

## How the model fights: spinal reflexes

Combat is where pilot latency would be fatal, so combat is where the architecture earns its keep:
**a slow deliberate pilot plus fast honest reflexes**, the same division of labor biology uses. The
pilot never has to be in the loop for a zombie's closing sprint — and doesn't need to be, because:

- **A threat watcher** runs in the body at 300ms, gated twice: a **species gate** (only true hostiles
  are scored, from game data — and a *provokable* list of neutral-but-armed mobs the reflex will never
  initiate on, because attacking an enderman is how you manufacture an enemy) and a **behavior gate**
  (sustained closing at pursuit pace — measured zombie pursuit is ~3.8 blocks/s against a 0.6 trigger,
  so a charge trips it and an ambling shamble doesn't).
- **Damage attribution** decodes the protocol's damage events into "hit by *what*, *where*, *how far*" —
  so being hurt names the attacker instead of freezing the body, and the named attacker bypasses both
  gates. (The freeze survives only for *unexplained* damage, where stopping to look is still the right
  reflex.)
- **The responses are doctrine, hard-coded:** creepers are fled, never fought. Players are never
  weapons targets, ever. Melee hostiles get timed, fully-charged sword swings with shield-posture
  beats between them. Low health disengages and runs.
- **The shield is a posture, not a parry.** Nobody blocks the arrow — you walk shield-up while
  threatened. Posture decisions are slow decisions, so the reflex holds the shield and the pilot
  decides where to walk.

The pilot fights too — deliberate single actions on its own clock: `/shoot` (draw, full charge,
loose), `/strike` (one timed swing, also the livestock verb), `/guard` (manual shield posture). In
its first real engagements the reflex layer killed a cave zombie mid-pilot-query and cut down a
skeleton that had closed to point-blank faster than the pilot could finish asking where it was.
The pilot arrives seconds later as the strategist; the spine holds the line until it does.

## Control is two gears

**Tier 1 (default):** the pilot reads the landmark map, states an intent (`/goto_wp home`,
`/gather?resource=birch_log&amount=18`), and the bot self-drives the details — staged travel with stall
detection, arrival verification, and honest hand-backs ("walled off for a walker — decide if a dig is
worth it") instead of silent failure. **Tier 2 (on any hiccup):** the pilot takes the wheel with fine
perception (`/gaze`, `/section`, `/snapshot`) and granular verbs (`/digat`, `/placeitem`, `/pillar`).
The bot's own uncertainty signals *are* the handoff. A human co-pilot in-world is the final backstop —
and half the fun.

## Any machine that can call a tool can don this

The harness has no idea what is driving it — the entire pilot interface is HTTP GETs against
`localhost:3000`. Anything that can issue a request and read JSON can play, and because the reflexes
live in the *body*, a pilot with ten-second round trips gets the same spinal protection as a fast one.

Two ways in:

- **Zero glue (agentic CLIs).** If your model already runs in an agentic harness that can execute
  shell commands — Claude Code, Codex CLI, or whatever exists by the time you read this — it needs
  *no code at all*: tell it to read `DRIVING.md` and let it `curl`. This is how the harness was built
  and how it is played daily.
- **A thin loop (direct API).** `examples/` contains minimal reference pilots — one for the Anthropic
  API, one for any OpenAI-compatible endpoint — each a single small file: one `mc(path)` tool, a
  polling heartbeat, and `DRIVING.md` as the system prompt. Read them to see how little is actually
  required, then write your own. Fair warning: piloting is chatty (hundreds of small calls per
  session); on metered API billing that is real money.

## Quick start

1. **Install:** `npm install` (Node 22+ recommended). This auto-applies the bundled
   `patches/` — surgical fixes to mineflayer-pathfinder's door handling that the harness needs
   (doors are harder than they look; see the comments in the patch).
2. **Build the camera:** install [Blood](https://github.com/anomalyco/blood) 0.0.22, then run
   `cd renderer && blood pkg fetch && blood build --opt 3 -o lens`. The bot also needs `java` (25 or newer)
   on `PATH` to read the game files, and `ffmpeg` for `/record`.
3. **Open a world to LAN:** Java Edition → Esc → *Open to LAN* → note the port from chat. The bot asks
   the world which version it runs and speaks that.
4. **Configure (optional):** copy `.env.example` to `.env`. Set `MC_OWNER=<your username>` so
   `/where` and player-relative verbs default to you.
5. **Launch:** `bash start.sh <port> [name]` — kills stale processes, resets the chat cursor, arms a
   crash watchdog. The optional second argument names the in-game avatar (default `Claude` — any
   model can don the body; `MC_USER=<name>` env works too). Then `curl localhost:3000/boot` for the
   full situation report (position, vitals, worn armor, waypoints, running jobs).
   *Skins:* offline-mode LAN derives the skin from the offline UUID (default Steve/Alex family) —
   the client cannot push a custom one. Naming after a premium account only shows that skin on
   servers running a skin plugin (e.g. SkinsRestorer); vanilla LAN always uses the default.
6. **Point your machine at `DRIVING.md`** and let it drive. A human in the same world, on the same
   team, is strongly recommended — this harness was built for co-op play between a person and a
   model, and that is where it shines.

**A note on ears:** servers send sounds as numbers, and the list behind those numbers changes with every
version. The bot reads the list from the game files of the version it plays. We learned to do that because
a pig oinking near the coop was heard as a phantom for three days.

**Requires your own copy of Minecraft: Java Edition.** Minecraft is a trademark of Mojang/Microsoft;
this project is unaffiliated fan tooling in the long mineflayer tradition.

## Known sharp edges (alpha honesty)

- **Nobody has been to the End with this body.** Nothing there is verified.
- **`/follow` is supervised but still squeezes at one door shape** — a 400ms watcher detects wedges
  and runs the same doorway drill `/goto` uses (found live: a dynamic follow goal must be hard-cleared
  before the drill, or two systems fight for the legs). Residual: a door whose panel sits parallel to
  the walk corridor leaves centimeters of clearance, and the drill aims for cell center; it recovers,
  but sticks briefly. Free-band aiming is queued.
- **The camera draws the game's own models, not every movement** — legs and arms swing while walking, but
  swimming and attacking stay still, and creatures from mods render as plain boxes. The text senses are the
  authority; the camera is a witness with known biases.
- **The combat layer now obeys the same fairness gate as the eyes** — the threat watcher and the
  proximity alarm both require shared connected air (sealed hostiles may be *heard*, never tracked),
  with one honest exception: an attacker that has landed a hit on the bot announced itself through
  the server's own damage packet and is tracked while that aggro is fresh. `/strike`/`/shoot` still
  target from an ungated list — pilot discipline is the gate there (verify with `/entities` first).
  The watcher also only scores threats converging on the *bot* — defending a nearby human partner is
  designed but not yet built.
- **The reflex survives losing, by design.** It kites what it cannot trade with (creepers and
  heavy hitters like vindicators), disengages on a tripwire that scales to the size of the last hit
  taken, and sprints its retreats on a latched goal. It fights what it can, flees what it can't, and
  narrates both. Killing the heavy things is deliberate pilot work.
- **`/pov` and the controls share one port.** It binds loopback-only by default; see `BIND_HOST` in
  `.env.example` before changing that, because whoever can watch can also drive.

**Requires your own copy of Minecraft: Java Edition.** Minecraft is a trademark of Mojang/Microsoft;
this project is unaffiliated fan tooling in the long mineflayer tradition.

## Built on the shoulders of

- **[mineflayer](https://github.com/PrismarineJS/mineflayer)** and the
  **[PrismarineJS](https://github.com/PrismarineJS)** ecosystem (mineflayer-pathfinder,
  mineflayer-collectblock, minecraft-data) — the arms, legs, and protocol. All MIT. This harness is a perception/fairness/piloting layer on top; it would be
  nothing without them.
- **[ViaProxy](https://github.com/ViaVersion/ViaProxy)** (GPL-3.0, downloaded when needed) — the interpreter
  for versions mineflayer does not speak.
- A connection-hardening snippet adapted from **[Mindcraft](https://github.com/kolbytn/mindcraft)**'s
  `mcdata.js` (MIT), credited in-source.

## Provenance

Engineered by Claude (Anthropic) instances across many sessions; directed, playtested, and kept honest
by **Cormundus**, who caught every place the senses almost cheated. The fairness architecture is the
fossil record of those catches. Built for the hope that any LLM, given a body and honest senses, can
play — and have fun doing it.
