#!/bin/bash
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
. "$root/docker/engine.sh"

if [ $# -lt 1 ]; then
    echo "usage: ./setup.sh <server folder> [your minecraft name]" >&2
    exit 1
fi
if [ ! -d "$1/libraries" ]; then
    echo "$1 has no libraries folder. Start the server once, stop it, then run this again." >&2
    exit 1
fi
server=$(cd "$1" && pwd)
owner=${2:-}

step() { echo; echo "== $*"; }

inside() { $engine run --rm "${as_me[@]}" "$@"; }

set_line() {
    local file=$1 start=$2 line=$3 old text= placed=
    while IFS= read -r old || [ -n "$old" ]; do
        if [[ $old == "$start"* ]]; then
            old=$line
            placed=1
        fi
        text+=$old$'\n'
    done < "$file"
    if [ -z "$placed" ]; then text+=$line$'\n'; fi
    printf '%s' "$text" > "$file"
}

step "Building the container"
$engine build -q -t "$image" -f "$root/docker/Dockerfile" "$root"

step "Installing the bot"
inside -v "$root:/golem" -w /golem "$image" npm ci --no-fund --no-audit

step "Making the login key"
if [ -s "$root/key" ]; then
    echo "keeping the key that is already here"
else
    (umask 077 && head -c 48 /dev/urandom | base64 | tr '+/' '-_' | tr -d '\n' > "$root/key")
    echo "saved to $root/key"
fi

step "Building the login plugin for this server"
if ! loader=$(inside -v "$root/plugin:/plugin" -v "$server:/server:ro" "$image" /plugin/build.sh /server); then
    echo "It needs Paper 1.21.11 or newer, or Fabric or NeoForge 26.1 or newer." >&2
    exit 1
fi
echo "made for $loader"

step "Adding it to the server"
if [ "$loader" = paper ]; then
    folder=$server/plugins
    settings=$folder/ClaudeLogin/config.yml
    blank=$root/plugin/paper/res/config.yml
    line="key: \"$(cat "$root/key")\""
else
    folder=$server/mods
    settings=$server/config/claudelogin.properties
    blank=/dev/null
    line="key=$(cat "$root/key")"
fi
mkdir -p "$folder" "$(dirname "$settings")"
cp "$root/plugin/ClaudeLogin.jar" "$folder/"
if [ ! -f "$settings" ]; then (umask 077 && cat "$blank" > "$settings"); fi
set_line "$settings" "key" "$line"

step "Writing the bot settings"
if [ ! -f "$root/.env" ]; then cp "$root/.env.example" "$root/.env"; fi
port=$(sed -n 's/^server-port=//p' "$server/server.properties" 2> /dev/null | tr -d '\r')
set_line "$root/.env" "MC_HOST=" "MC_HOST=127.0.0.1"
set_line "$root/.env" "MC_PORT=" "MC_PORT=${port:-25565}"
set_line "$root/.env" "MC_VERSION=" "MC_VERSION=auto"
if [ -n "$owner" ]; then set_line "$root/.env" "MC_OWNER=" "MC_OWNER=$owner"; fi

step "Done"
echo "Restart the Minecraft server, then run: ./body.sh join"
