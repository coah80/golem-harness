#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
server=${1:?usage: plugin/build.sh <server folder>}

jars() { find "$@" -name '*.jar' ! -name 'server-*-original.jar' 2> /dev/null; }

if [ -d "$server/libraries/net/neoforged/neoforge" ]; then
    loader=neoforge
    found=$(jars "$server/libraries")
elif [ -d "$server/libraries/net/fabricmc" ]; then
    loader=fabric
    found=$(jars "$server/versions" "$server/libraries")
else
    loader=paper
    found=$(jars "$server/versions" "$server/libraries" | grep -v '/server-[^/]*\.jar$')
fi
parts=(core "$loader")
if [ "$loader" != paper ]; then parts+=(modded); fi

out=$(mktemp -d)
trap 'rm -rf "$out" "$out.manifest"' EXIT
path=$(paste -sd: <<< "$found")
class_version=$(javap -v -cp "$path" net.minecraft.server.MinecraftServer | sed -n 's/.*major version: //p')
javac --release $((class_version - 44)) -proc:none -cp "$path" -d "$out" $(find "${parts[@]}" -name '*.java')
for part in "${parts[@]}"; do
    if [ -d "$part/res" ]; then cp -r "$part/res/." "$out"; fi
done
echo "paperweight-mappings-namespace: mojang" > "$out.manifest"
jar --create --file ClaudeLogin.jar --manifest "$out.manifest" -C "$out" .
echo "$loader"
