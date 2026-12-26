import math
import sys
import time

from body import ask, bag, here, is_fit, say

REACH = 4.3
EYES = 1.6
wanted, until = int(sys.argv[1]), time.monotonic() + float(sys.argv[2])
kinds = tuple(sys.argv[3:]) or ('_log',)
done = set()
strolls = [(-25, 0), (0, -25), (25, 0), (0, 25)] * 2


def logs(radius):
    found = ask('find', name='log', count=200, radius=radius).get('blocks', [])
    cells = [tuple(b['pos'].values()) for b in found if b['name'].endswith(kinds)]
    return [cell for cell in cells if cell not in done]


def held():
    return sum(count for name, count in bag().items() if name.endswith(kinds))


def can_go_on():
    return held() < wanted and time.monotonic() < until and is_fit()


def fell():
    while can_go_on():
        x, y, z = here()
        near = [c for c in logs(8) if math.dist([v + 0.5 for v in c], (x, y + EYES, z)) < REACH]
        if not near:
            return
        lowest = min(near, key=lambda cell: cell[1])
        ask('digat', **dict(zip('xyz', lowest)))
        done.add(lowest)


while can_go_on():
    trees = logs(48) or logs(16)
    x, y, z = here()
    if not trees:
        if not strolls:
            say('no trees in sight')
            break
        dx, dz = strolls.pop(0)
        ask('travel', limit=30, x=x + dx, z=z + dz, range=6, seconds=25)
        continue
    tree = min(trees, key=lambda cell: math.dist(cell, (x, y, z)) + 6 * max(0, cell[1] - y - 2))
    if not ask('goto', limit=40, **dict(zip('xyz', tree)), range=3).get('arrived'):
        done.update(cell for cell in trees if math.dist(cell, tree) < 5)
        continue
    fell()
    done.add(tree)
    ask('collect', radius=8)
say('logs', held(), 'at', here())
