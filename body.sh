#!/bin/bash
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
. "$root/docker/engine.sh"

setting() {
    [ -f "$root/.env" ] || return 0
    sed -n "s/^$1=//p" "$root/.env" | tail -1 | tr -d "\"'"
}

name=${BODY_NAME:-claude-golem}
key=${MC_LOGIN_KEY_FILE:-$root/key}
pipe=${BODY_PIPE:-$root/pipe}

join() {
    local host port target
    host=$(setting MC_HOST)
    port=$(setting MC_PORT)
    target=${1:-${host:-127.0.0.1}:${port:-25565}}
    if [ ! -s "$key" ]; then
        echo "No login key at $key. Run ./setup.sh first." >&2
        exit 1
    fi
    mkdir -p "$pipe"
    rm -f "$pipe"/*.sock
    $engine run -d --rm --name "$name-pipe" --network host "${as_me[@]}" \
        --cap-drop ALL --security-opt no-new-privileges --read-only \
        -v "$pipe:/pipe" "$image" \
        /way-out.sh "$target" > /dev/null
    $engine run -d --rm --name "$name" --network none "${as_me[@]}" \
        --cap-drop ALL --security-opt no-new-privileges --memory 3g --pids-limit 400 \
        --read-only --tmpfs /tmp:exec,mode=1777 \
        -e MC_HOST=127.0.0.1 -e MC_PORT=25565 -e MC_LOGIN_KEY_FILE=/key -e WINDOW=/pipe/window.sock \
        -v "$root:/golem" -v "$key:/key:ro" -v "$pipe:/pipe" \
        "$image" /run.sh > /dev/null
    echo "joining $target, give it about 15 seconds (the first time a minute), then try: ./body.sh state"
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
