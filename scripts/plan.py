import pathlib
import re
import subprocess
import sys
import time

from body import BODY, HUNGRY, HURT, ask

LONGEST = 900
plan = pathlib.Path(sys.argv[1])
NAME = ask('boot').get('summary', 'Claude @').split(' @')[0].lower()


def hand_back(why):
    print('handing back:', why, flush=True)
    sys.exit(1)


def listen(since):
    heard = ask('chatlog', since=since)
    for line in heard.get('messages', []):
        if line['kind'] != 'system' and NAME in line['msg'].lower():
            hand_back(f"{line['from']} said: {line['msg']}")
    return heard.get('cursor', since)


def recover():
    for _ in range(12):
        me = ask('state')
        if 'health' not in me:
            hand_back('the body does not answer')
        if me['food'] < HUNGRY:
            ask('eat')
        elif me['health'] >= HURT:
            return
        else:
            time.sleep(5)
    hand_back(f"still hurt or hungry: {me['health']} health, {me['food']} food")


def run(step):
    is_script = step.split()[0].endswith('.py')
    command = f'{sys.executable} -u {step}' if is_script else f'{BODY} {step}'
    done = subprocess.run(
        command, shell=True, cwd=BODY.parent, capture_output=True, text=True, timeout=LONGEST
    )
    out = (done.stdout + done.stderr).strip()
    return done.returncode == 0 if is_script else '"ok":true' in out, out


cursor = ask('chatlog', since=0).get('cursor', 0)
lines = plan.read_text().splitlines()
for i, line in enumerate(lines):
    if not line.strip() or line.startswith(('x ', '#')):
        continue
    recover()
    cursor = listen(cursor)
    name, step = re.split(r':\s+', line, maxsplit=1)
    print('>', name, flush=True)
    worked, out = run(step)
    print('  ', '\n   '.join(out.splitlines()[-4:])[:500], flush=True)
    if not worked:
        hand_back(f'{name} went wrong')
    lines[i] = 'x ' + line
    plan.write_text('\n'.join(lines) + '\n')
print('plan done')
