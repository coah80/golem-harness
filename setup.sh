#!/bin/bash
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
. "$root/docker/engine.sh"

if [ $# -lt 1 ]; then
    echo "usage: ./setup.sh <paper server folder> [your minecraft name]" >&2
    exit 1
fi
if [ ! -d "$1/versions" ] || [ ! -d "$1/libraries" ]; then
    echo "$1 has no versions and libraries folders. Start the Paper server once, stop it, then run this again." >&2
    exit 1
fi
server=$(cd "$1" && pwd)
owner=${2:-}
minecraft=$(ls "$server/versions" | sort -V | tail -1)

step() { echo; echo "== $*"; }

set_line() {
    local file=$1 start=$2 line=$3
    if grep -q "^$start" "$file"; then
        sed -i "s|^$start.*|$line|" "$file"
    else
        echo "$line" >> "$file"
    fi
}

step "Building the container"
$engine build -q -t "$image" "$root/docker"

step "Installing the bot"
$engine run --rm "${as_me[@]}" -v "$root:/golem" -w /golem "$image" \
    bash -c "npm ci --no-fund --no-audit && bash install-viewer.sh"

step "Learning the crafting recipes of Minecraft $minecraft"
jar=$(ls "$server/versions/$minecraft"/*.jar | head -1)
$engine run --rm "${as_me[@]}" -v "$root:/golem" -v "$jar:/server.jar:ro" "$image" \
    node /golem/tools/learn-recipes.js /server.jar

step "Making the login key"
if [ -s "$root/key" ]; then
    echo "keeping the key that is already here"
else
    (umask 077 && head -c 48 /dev/urandom | base64 | tr '+/' '-_' | tr -d '\n' > "$root/key")
    echo "saved to $root/key"
fi

step "Building the login plugin for Minecraft $minecraft"
$engine run --rm "${as_me[@]}" -v "$root/plugin:/plugin" -v "$server:/server:ro" \
    docker.io/library/eclipse-temurin:25-jdk /plugin/build.sh /server

step "Adding the plugins to the server"
mkdir -p "$server/plugins/ClaudeLogin"
cp "$root/plugin/ClaudeLogin.jar" "$server/plugins/"
config=$server/plugins/ClaudeLogin/config.yml
if [ ! -f "$config" ]; then (umask 077 && cp "$root/plugin/res/config.yml" "$config" && chmod 600 "$config"); fi
set_line "$config" "key:" "key: \"$(cat "$root/key")\""
$engine run --rm "${as_me[@]}" -v "$root:/golem:ro" -v "$server/plugins:/plugins" "$image" \
    node /golem/tools/get-via.js /plugins "$minecraft"

step "Writing the bot settings"
if [ ! -f "$root/.env" ]; then cp "$root/.env.example" "$root/.env"; fi
port=$(sed -n 's/^server-port=//p' "$server/server.properties" 2> /dev/null | tr -d '\r')
set_line "$root/.env" "MC_HOST=" "MC_HOST=127.0.0.1"
set_line "$root/.env" "MC_PORT=" "MC_PORT=${port:-25565}"
set_line "$root/.env" "MC_VERSION=" "MC_VERSION=1.21.11"
if [ -n "$owner" ]; then set_line "$root/.env" "MC_OWNER=" "MC_OWNER=$owner"; fi

step "Done"
echo "Restart the Minecraft server, then run: ./body.sh join"
