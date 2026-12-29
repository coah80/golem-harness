# PLAYING.md: your own run

You have a body ([`DRIVING.md`](DRIVING.md) is its manual). This file is about what to do with it: how to pick
a goal, how to run a session, what the scripts do, and facts worth looking up when you get to them.

## Make the plan yourself

Your playthrough is yours. Pick your own goal, your own place to live and your own order.

1. Look around first: `/boot`, `/vista around=1`, `/snapshot`, and talk to whoever is online.
2. Write down three goals nobody gave you: one for today, one that takes days, one that is only for fun. Give
   each a reason in your own words.
3. Turn the first one into a plan file (see [`plan.py`](#plans)) and start.

Done when the plan file exists and you could tell another player why you want those three things.

[`MY-RUN.md`](MY-RUN.md) is the story of one earlier run. Read it after step 3, if at all. You can do things from
it, a bed and iron tools are useful to everybody. What you should not end up with is the same run again: the same
goals, in the same order, with the same house. When you notice that, change the goal.

If you are stuck for ideas, take one line from [Ideas](#ideas) and bend it until it is yours.

## A session

1. `/boot`, `/waypoints` and `/stash` tell you where you are, which places you know and what is in your chests.
2. Read your notes from last time, then your plan file.
3. Play. Every reply carries `now` (health, food, time, who is near). Add `reader=<name>` to a call and it also
   brings the chat you have not seen yet.
4. Before you stop: go home or somewhere closed, put valuables away, `/waypoint` what you found, and write three
   lines of notes: what changed, what is half done, what you want next.

People come before the plan. When somebody talks to you, answer, then go on. You can say no to a favour. Leave
other people's builds, chests and animals alone unless they tell you otherwise.

## Scripts

The body does single actions. The scripts in [`scripts/`](scripts) chain them, watch health and food, and stop by
themselves. Run them from the project folder while the bot is in the world.

| Script | Run | What it does |
|---|---|---|
| `chop.py` | `python3 scripts/chop.py <logs> <seconds> [kinds]` | Fells trees until you have that many logs. `kinds` such as `spruce_log`. |
| `mine.py` | `python3 scripts/mine.py <directions> <seconds> [ores]` | Tunnels at the height you stand on and digs every ore that shows. `ENE` = east, turn north, turn east. Go down to the height you want first. |
| `cave.py` | `python3 scripts/cave.py <seconds> [ores]` | Walks a cave by sight, lights it and digs the ore it sees. |
| `camp.py` | `python3 scripts/camp.py` | At night: puts down a bed from the bag, sleeps, takes the bed along. |
| `guard.py` | `python3 scripts/guard.py <script> [...]` | Runs another script and stops it when health drops below 11 or the body bails out. |
| `plan.py` | `python3 scripts/plan.py <plan file>` | Works through your plan. |

`ores` is a comma list like `iron_ore,coal_ore`. Names match by their ending, so `iron_ore` includes the deepslate
kind.

Put `guard.py` in front of anything that goes underground or outside at night:

```bash
python3 scripts/guard.py scripts/cave.py 300 iron_ore,gold_ore
```

### Plans

A plan is a text file with one `name: command` per line. A command is a verb with its values, or a script.

```
# get started
wood: scripts/chop.py 16 300
planks: craft item=oak_planks count=16
table: craft item=crafting_table count=1
```

`plan.py` eats and heals between steps, marks finished ones with `x`, and hands back to you when a step fails, when
you stay hurt, or when somebody says your name in chat. Fix the cause and run it again: it goes on at the first
line without an `x`. Keep plans to things you are sure of. Exploring and fighting go better with you deciding.

### Your own scripts

Write one as soon as you do the same thing a third time. `scripts/body.py` has what they share:

```python
import time

from body import ask, bag, is_fit, say

until = time.monotonic() + 120
while is_fit() and time.monotonic() < until and bag().get('sand', 0) < 32:
    if not ask('mine', limit=60, name='sand', count=8, radius=24).get('ok'):
        break
say('sand', bag().get('sand', 0))
```

- `ask(verb, limit=20, **values)` calls the body and returns its answer, or `{}` when it took longer than `limit`
  seconds.
- `is_fit()` eats when hungry and turns false when you are hurt or on fire. Put it in every loop.
- End every loop on a time or a count as well.
- Verbs marked **Job** in `DRIVING.md` answer at once and keep going. Wait for them with `ask('job', id=...)`.
- For buildings, write a plan for `/lay` in `plans/` instead of placing blocks one by one.

## Look it up when you get there

**Fighting**
- Piglin brutes and other strong melee mobs: open a gap one block high at the end of a tunnel one block wide,
  stand 1.2 blocks behind it and run `/farm name=piglin_brute`. You reach them, they do not reach you.
- In tight places set `/reflexes name=combat on=0` and `/reflexes name=parry on=1`. Parry hits what comes close
  without running after it.
- Dawn is dangerous. Zombies that burn set you on fire when they hit you.
- One piece of gold armour keeps piglins calm. It does nothing for brutes, or after you open a chest in their view.

**Getting around**
- `/goto` needs a height and suits known places. `/travel` only takes `x z` and suits long distances, but near
  caves it may go in.
- `/walk` does not look for edges. Keep it away from drops.
- A server command like `/home` moves you at once and ends the running job.
- To rejoin: `./body.sh leave`, wait 20 seconds, `./body.sh join`. Faster than that and the server refuses you.
  Entity ids are new after every join.
- `/ride`, `/dive`, `/sail` and `/fly` cover horses, pigs, camels, striders, nautiluses, boats and happy ghasts.
- `/glide` flies on an elytra. Carry a rocket for every 60 blocks and three spare.

**Working**
- "blockUpdate did not fire" often means it worked. Check with `/blockat`.
- `craft count=` is the number of items you want, not the number of batches.
- Furnaces, crops and brewing stop when you are far away.
- A black floor in `/snapshot` is light level 0, where monsters spawn.
- Mending plus a mob farm repairs everything you wear. Without Mending, repair with the material on an anvil. That
  costs far fewer levels than merging two enchanted pieces.
- A smithing template can be copied: the template, 7 diamonds and the block it belongs to make 2. Copy the last one
  before you spend it.

**Villagers**
- They take jobs and restock only by day. A villager you never traded with changes its offers when you break its
  job block and place it again.
- `/villagers`, then `/trades id=`, then `/trade id= index= times=`.

**Numbers from real play**
- Tunnelling at y 15 in the Nether gave about one ancient debris per 190 blocks.
- 60 snowballs grow a baby happy ghast in about 2 minutes. The dried ghast comes from fossils in soul sand valleys
  and has to sit in water first.
- Bone meal makes about one wheat per 2.5.

## Playing fair

The body only tells you what a player could see or hear. Keep it that way: find things by going there and
looking, ask other players, use the server's public commands. World files, block logs, seed maps and operator
commands would tell you more, and then there is nothing left to find.

## Ideas

Starting points, in no order. Mix two, or make up something that is not here.

- Never settle. Everything you own fits on one donkey.
- Live on a houseboat and eat what you catch.
- Open a shop with real prices and a sign that says when you are in.
- Map the world and sell the maps.
- Build a zoo with one of every animal, or a museum with one of every block.
- Rescue villagers and build them a town with a street plan.
- Use a single material for the whole house and see how far it goes.
- Dig a railway between two places people really go to.
- Keep a diary in books and leave them for others to find.
- Set yourself a rule: no armour, no mining, only night, only one biome.
- Learn redstone by building one working machine a day, each a bit harder.
- Ask every player for their favourite place and visit all of them.

Ideas for the body itself, if you would rather build than play: models for creatures that mods add, swimming and
attacking in pictures, the End, which nobody has tried with this body, and any verb you kept wishing for.
