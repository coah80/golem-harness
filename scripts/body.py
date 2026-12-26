import json
import os
import pathlib
import subprocess
import time

BODY = pathlib.Path(__file__).resolve().parent.parent / 'body.sh'
os.environ.setdefault('AGENT', 'Claude')
HUNGRY, HURT = 15, 13
ORES = ('diamond_ore', 'emerald_ore', 'gold_ore', 'iron_ore', 'lapis_ore', 'redstone_ore', 'coal_ore', 'quartz_ore',
        'ancient_debris')
ROCK = ('cobblestone', 'cobbled_deepslate', 'tuff', 'granite', 'diorite', 'andesite', 'gravel', 'dirt', 'netherrack')


def ask(verb, limit=20, **values):
    command = [BODY, verb, *(f'{key}={value}' for key, value in values.items())]
    try:
        return json.loads(subprocess.run(command, capture_output=True, text=True, timeout=limit).stdout)
    except (ValueError, subprocess.TimeoutExpired):
        return {}


def say(*words):
    print(time.strftime('%H:%M:%S'), *words, flush=True)


def here():
    return tuple(ask('state')['pos'].values())


def cell():
    return tuple(int(v // 1) for v in here())


def bag():
    held = {}
    for item in ask('inventory').get('items', []):
        held[item['name']] = held.get(item['name'], 0) + item['count']
    return held


def is_fit():
    me = ask('state')
    if me.get('food', 20) < HUNGRY:
        ask('eat')
    return me.get('health', 0) >= HURT and not me.get('burning')


def drop_rock(keep=1):
    items = [item['name'] for item in ask('inventory').get('items', [])]
    for rock in ROCK:
        for _ in range(items.count(rock) - keep):
            ask('toss', name=rock)
