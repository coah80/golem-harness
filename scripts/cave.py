import math
import sys
import time

from body import ORES, ask, bag, cell, drop_rock, is_fit, say

LOOKED = 7
REACH = 4.4
until = time.monotonic() + float(sys.argv[1])
kinds = tuple(sys.argv[2].split(',')) if len(sys.argv) > 2 else ORES
visited, lit, floors, given_up, ores = [], [], set(), set(), {}


def gap(a, others):
    return min((math.dist(a, other) for other in others), default=math.inf)


def look():
    view = ask('vista', limit=40, around=1, count=1500, ore='_ore$|ancient_debris')
    seen = {tuple(spot) for spot in view.get('floors', [])}
    floors.update(seen)
    for block in view.get('ores', []):
        at = tuple(block['pos'].values())
        can_reach = gap(at, ((x, y + 1.6, z) for x, y, z in seen)) < REACH
        if block['name'].endswith(kinds) and at not in given_up and can_reach:
            ores[at] = block['name']


def dig_nearest():
    at = min(ores, key=lambda spot: math.dist(spot, cell()))
    name = ores.pop(at)
    given_up.add(at)
    x, y, z = at
    if math.dist(at, cell()) > REACH:
        ask('goto', limit=25, x=x, y=y, z=z, range=3)
    dug = ask('digat', x=x, y=y, z=z).get('dug')
    ask('collect', limit=15, radius=8, dig=1)
    say(name, at, 'dug' if dug else 'out of reach')


def light():
    at = cell()
    if gap(at, lit) > 9 and bag().get('torch'):
        ask('placeitem', name='torch', x=at[0], y=at[1], z=at[2], against='D', stay=1)
        lit.append(at)


def explore():
    at = cell()
    unseen = [spot for spot in floors - given_up if gap(spot, visited) > LOOKED]
    if not unseen:
        return False
    x, y, z = goal = min(unseen, key=lambda spot: 0.8 * math.dist(spot, at) - gap(spot, visited))
    if not ask('goto', limit=30, x=x, y=y, z=z, range=2).get('arrived'):
        ask('stop')
        given_up.update(spot for spot in floors if math.dist(spot, goal) < 4)
    return True


while time.monotonic() < until and is_fit():
    if ask('inventory').get('emptySlots', 9) < 3:
        drop_rock(keep=0)
    visited.append(cell())
    light()
    look()
    while ores and time.monotonic() < until and is_fit():
        dig_nearest()
    if not explore():
        say('seen all of it')
        break
say('at', cell(), bag())
