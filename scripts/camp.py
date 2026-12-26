import time

from body import ask, bag, cell, say

DUSK, DAWN = 12550, 23400
SOFT = ('air', 'cave_air', 'short_grass', 'tall_grass', 'fern', 'large_fern', 'dead_bush', 'snow', 'leaf_litter')
WET = ('water', 'lava')
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))


def is_night():
    return DUSK < ask('state').get('timeOfDay', 0) < DAWN


def name_at(x, y, z):
    return ask('blockat', x=x, y=y, z=z).get('name') or ''


def lay_bed(bed):
    x, y, z = cell()
    for dx, dz in SIDES:
        cells = [(x + dx * n, y, z + dz * n) for n in (1, 2)]
        below = [name_at(cx, cy - 1, cz) for cx, cy, cz in cells]
        if any(name_at(*c) not in SOFT for c in cells) or any(name in (*SOFT, *WET, '') for name in below):
            continue
        for c in cells:
            if name_at(*c) not in ('air', 'cave_air'):
                ask('digat', **dict(zip('xyz', c)))
        foot = cells[0]
        ask('lookat', x=x + 8 * dx + 0.5, y=y + 1, z=z + 8 * dz + 0.5)
        ask('placeitem', name=bed, **dict(zip('xyz', foot)), against='D', stay=1)
        if name_at(*foot) == bed:
            return foot
    return None


def sleep_through():
    for _ in range(8):
        reply = ask('sleep')
        if reply.get('ok'):
            break
        say('cannot sleep yet:', reply.get('error'))
        time.sleep(5)
    for _ in range(20):
        if not is_night():
            return True
        time.sleep(1)
    ask('wake')
    return False


def pick_up(bed, foot):
    ask('digat', **dict(zip('xyz', foot)))
    for _ in range(4):
        if bed in bag():
            return
        time.sleep(0.6)
        ask('collect', radius=5)
    say('the bed is still out there, at', foot)


def camp():
    bed = next((name for name in bag() if name.endswith('_bed')), None)
    if not bed or not is_night():
        say('it is still day' if bed else 'no bed in the bag')
        return False
    foot = lay_bed(bed)
    if not foot:
        say('no room for a bed here, move a few blocks')
        return False
    slept = sleep_through()
    pick_up(bed, foot)
    say('slept' if slept else 'did not sleep')
    return slept


if __name__ == '__main__':
    raise SystemExit(not camp())
