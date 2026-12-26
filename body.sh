#!/bin/bash
set -euo pipefail
. "$(dirname "$0")/docker/agents.sh"

agent=${AGENT:-$(agents)}
[ -n "$agent" ] || fail "There is no agent yet. Make one with ./agent.sh new <name>."
[ "$(wc -l <<< "$agent")" = 1 ] || fail "Say which agent, like AGENT=$(head -1 <<< "$agent") ./body.sh join"
home=$(home_of "$agent")
keys=$(keys_of "$agent")
pipe=$keys/pipe
game=$root/game/$agent
[ -f "$home/.env" ] && [ -f "$keys/agent.key" ] || fail "There is no agent called $agent. Make it with ./agent.sh new $agent."
name=$(tr A-Z a-z <<< "$agent")-golem

setting() { sed -n "s/^$1=//p" "$home/.env" | tail -1 | tr -d "\"'"; }

join() {
    local host port target side_door=1
    [ -f "$keys/server-key.txt" ] || fail "$agent does not know the server's key yet. Ask its owner, then run ./agent.sh trust $agent <key>."
    if [ "$(cat "$keys/server-key.txt")" = none ]; then side_door=; fi
    host=$(setting MC_HOST)
    port=$(setting MC_PORT)
    target=${1:-${host:-127.0.0.1}:${port:-25565}}
    mkdir -p "$pipe" "$game"
    rm -f "$pipe"/*.sock
    $engine run -d --rm --name "$name-pipe" --network host "${as_me[@]}" \
        --cap-drop ALL --security-opt no-new-privileges --read-only \
        -v "$pipe:/pipe" -v "$keys:/key:ro" "$image" \
        /way-out.sh "$target" > /dev/null
    $engine run -d --rm --name "$name" --network none "${as_me[@]}" \
        --cap-drop ALL --security-opt no-new-privileges --memory 3g --pids-limit 400 \
        --read-only --tmpfs /tmp:exec,mode=1777 \
        -e MC_HOST=127.0.0.1 -e MC_PORT=25565 -e SIDE_DOOR=$side_door \
        -e WINDOW=/pipe/window.sock \
        -v "$root:/golem:ro" --tmpfs /golem/agents -v "$game:/golem/game" \
        -v "$home:/agent" -v "$home/.env:/agent/.env:ro" -v "$pipe:/pipe" -w /agent \
        "$image" /run.sh > /dev/null
    echo "$agent is joining $target. Give it about 15 seconds (the first time a minute), then try: ./body.sh state"
}

leave() {
    $engine stop -t 5 "$name" "$name-pipe" > /dev/null 2>&1 || true
}

call() {
    local verb=$1
    shift
    local values=()
    for value in "$@"; do values+=(--data-urlencode "$value"); done
    $engine exec "$name" curl -s -G -m 110 "${values[@]}" "http://127.0.0.1:3000/$verb"
}

case ${1:-} in
    "") echo "usage: ./body.sh join [host:port] | leave | <verb> key=value ..." ;;
    join) shift; leave; join "$@" ;;
    leave) leave ;;
    *) call "$@" ;;
esac
