#!/bin/bash
set -euo pipefail
. "$(dirname "$0")/docker/agents.sh"
umask 077

known() { [ -f "$(keys_of "$1")/agent.crt" ] || fail "There is no agent called $1."; }

new() {
    local name=$1 address=${2:-} home keys
    home=$(home_of "$name")
    keys=$(keys_of "$name")
    if agents | grep -qix "$name"; then fail "There is already an agent called $name."; fi
    [ ! -e "$keys" ] || fail "$keys is already there. Delete it first if you want a new key for $name."
    mkdir -p "$keys"
    if ! openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 36500 -subj "/CN=$name" \
        -keyout "$keys/agent.key" -out "$keys/agent.crt" 2> /dev/null; then
        rm -r "$keys"
        fail "Could not make a key. This needs OpenSSL 1.1.1 or newer."
    fi
    mkdir -p "$home"
    cp "$root/.env.example" "$home/.env"
    set_line "$home/.env" "MC_USER=" "MC_USER=$name"
    if [ -n "$address" ]; then
        set_line "$home/.env" "MC_HOST=" "MC_HOST=${address%:*}"
        if [[ $address == *:* ]]; then set_line "$home/.env" "MC_PORT=" "MC_PORT=${address##*:}"; fi
    fi
    echo "Made $name. Give the server's owner this line for agents.txt:"
    line "$name"
}

line() {
    local digest
    known "$1"
    digest=$(openssl x509 -in "$(keys_of "$1")/agent.crt" -noout -pubkey |
        openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64 | tr '+/' '-_')
    echo "$1 agent.${digest%=}"
}

trust() {
    [[ ${2:-} =~ ^(none|server\.[A-Za-z0-9_-]{43})$ ]] ||
        fail "A server key starts with server. and has 43 more characters. Use none for a server without ClaudeLogin."
    known "$1"
    echo "$2" > "$(keys_of "$1")/server-key.txt"
    echo "$1 joins that server and no other"
}

usage() {
    fail "usage: ./agent.sh new <name> [server address]
       ./agent.sh trust <name> <server key | none>
       ./agent.sh line <name>
       ./agent.sh list"
}

case ${1:-} in
    new | trust | line)
        [ $# -ge 2 ] || usage
        "$@"
        ;;
    list) agents ;;
    *) usage ;;
esac
