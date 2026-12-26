import os
import signal
import subprocess
import sys
import time

from body import ask, say

LOWEST = 11


def end(work, why):
    os.killpg(work.pid, signal.SIGTERM)
    ask('stop')
    say(why)


work = subprocess.Popen([sys.executable, '-u', *sys.argv[1:]], start_new_session=True)
bails = ask('state').get('bails', 0)
try:
    while work.poll() is None:
        time.sleep(0.4)
        me = ask('state', limit=5)
        if me.get('health', 20) < LOWEST or me.get('bails', bails) > bails:
            end(work, f"stopped it at {me['health']} health, at {me['pos']}")
            sys.exit(1)
except KeyboardInterrupt:
    end(work, 'stopped')
sys.exit(work.returncode)
