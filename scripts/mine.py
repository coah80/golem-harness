import random
import sys
import time

from body import ORES, ask, bag, cell, drop_rock, is_fit, say

STEP = {'N': (0, -1), 'S': (0, 1), 'E': (1, 0), 'W': (-1, 0)}
GOES_ON = ('stalled', 'length', 'aborted')
turns, until = list(sys.argv[1].upper()), time.monotonic() + float(sys.argv[2])
kinds = tuple(sys.argv[3].split(',')) if len(sys.argv) > 3 else ORES
tried, retries = set(), {}


def ores():
    looks = [ask('find', name=name, count=20, radius=6) for name in ('ore', 'ancient_debris')]
    found = [block for look in looks for block in look.get('blocks', [])]
    spots = [(b['dist'], tuple(b['pos'].values())) for b in found if b['name'].endswith(kinds)]
    return [spot for _, spot in sorted(spots) if spot not in tried]


def dig_ores():
    while spots := ores():
        tried.add(spots[0])
        say('ore', spots[0], ask('digat', **dict(zip('xyz', spots[0]))).get('dug'))
        ask('collect', radius=7, dig=1)


def tunnel(facing):
    x, y, z = cell()
    dx, dz = STEP[facing]
    ask('lookat', x=x - 6 * dx, y=y + 2, z=z - 6 * dz)
    drop_rock()
    return ask('dig_tunnel', dir=facing, length=64, torch=8).get('job')


def next_turn(facing):
    if turns:
        return turns.pop(0)
    return random.choice('NS' if facing in 'EW' else 'EW')


facing = turns.pop(0)
job = tunnel(facing)
while time.monotonic() < until and is_fit():
    time.sleep(1)
    at = cell()
    if ores():
        ask('stop')
        dig_ores()
        ask('goto', x=at[0], y=at[1], z=at[2], range=0)
        job = tunnel(facing)
        continue
    status = ask('job', id=job).get('job', {})
    if status.get('status') == 'running':
        continue
    why = str((status.get('result') or {}).get('stopped') or status.get('error') or '')
    spot = (facing, at[0] // 4, at[2] // 4)
    if retries.get(spot, 0) < 2 and any(word in why for word in GOES_ON):
        retries[spot] = retries.get(spot, 0) + 1
    else:
        dx, dz = STEP[facing]
        ask('goto', x=at[0] - 4 * dx, y=at[1], z=at[2] - 4 * dz, range=0)
        facing = next_turn(facing)
        say(why[:90], 'turning', facing)
    job = tunnel(facing)
ask('stop')
say('at', cell(), {name: count for name, count in bag().items() if name.startswith('raw_') or name in (
    'diamond', 'emerald', 'coal', 'redstone', 'lapis_lazuli', 'quartz', 'ancient_debris')})
