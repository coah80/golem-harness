root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
. "$root/docker/engine.sh"

fail() { echo "$*" >&2; exit 1; }

agents() {
    local settings
    for settings in "$root"/agents/*/.env; do
        if [ -f "$settings" ]; then basename "$(dirname "$settings")"; fi
    done
}

home_of() {
    [[ $1 =~ ^[A-Za-z0-9_]{3,16}$ ]] || fail "A name has 3 to 16 letters, digits or _."
    echo "$root/agents/$1"
}

keys_of() { echo "${GOLEM_KEYS:-$HOME/.config/golem}/$1"; }

set_line() {
    local file=$1 start=$2 line=$3 old text= placed=
    shopt -s nocasematch
    while IFS= read -r old || [ -n "$old" ]; do
        if [[ $old == "$start"* ]]; then
            old=$line
            placed=1
        fi
        text+=$old$'\n'
    done < "$file"
    shopt -u nocasematch
    if [ -z "$placed" ]; then text+=$line$'\n'; fi
    printf '%s' "$text" > "$file"
}
