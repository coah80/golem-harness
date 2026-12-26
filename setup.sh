#!/bin/bash
set -euo pipefail
. "$(dirname "$0")/docker/agents.sh"

step() { echo; echo "== $*"; }

inside() { $engine run --rm "${as_me[@]}" "$@"; }

if [ $# -gt 0 ] && [ ! -d "$1/libraries" ]; then
    fail "$1 has no libraries folder. Start the server once, stop it, then run this again."
fi

step "Building the container"
$engine build -q -t "$image" -f "$root/docker/Dockerfile" "$root"

step "Installing the bot"
inside -v "$root:/golem" -w /golem "$image" npm ci --no-fund --no-audit

if [ $# -eq 0 ]; then
    step "Done"
    echo "Next, make an agent: ./agent.sh new <name> <server address>"
    exit
fi

server=$(cd "$1" && pwd)
owner=${2:-}
agent=${AGENT:-Claude}

step "Building the login plugin for this server"
if ! loader=$(inside -v "$root/plugin:/plugin" -v "$server:/server:ro" "$image" /plugin/build.sh /server); then
    fail "It needs Paper 1.21.11 or newer, or Fabric or NeoForge 26.1 or newer."
fi
echo "made for $loader"

step "Adding it to the server"
if [ "$loader" = paper ]; then
    jars=$server/plugins
    settings=$jars/ClaudeLogin
else
    jars=$server/mods
    settings=$server/config/claudelogin
fi
mkdir -p "$jars" "$settings"
cp "$root/plugin/ClaudeLogin.jar" "$jars/"
trusted=$(inside -v "$jars:/jars:ro" -v "$settings:/settings" "$image" \
    java -cp /jars/ClaudeLogin.jar com.coah.claudelogin.Identity /settings)

step "Making the agent $agent"
if [ -f "$(home_of "$agent")/.env" ]; then
    echo "keeping the $agent that is already here"
else
    port=$(sed -n 's/^server-port=//p' "$server/server.properties" 2> /dev/null | tr -d '\r')
    "$root/agent.sh" new "$agent" "127.0.0.1:${port:-25565}"
fi
"$root/agent.sh" trust "$agent" "$trusted"
if [ -n "$owner" ]; then set_line "$(home_of "$agent")/.env" "MC_OWNER=" "MC_OWNER=$owner"; fi
touch "$settings/agents.txt"
set_line "$settings/agents.txt" "$agent " "$("$root/agent.sh" line "$agent")"

step "Done"
echo "Restart the Minecraft server, then run: ./body.sh join"
