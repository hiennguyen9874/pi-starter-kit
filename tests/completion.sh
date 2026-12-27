#!/usr/bin/env bash
# Run with bash tests/completion.sh. Needs zsh, node, and npm.
set -euo pipefail

repo=$(cd -- "$(dirname -- "$0")/.." && pwd -P)
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export HOME="$work/home"
unset XDG_DATA_HOME
mkdir -p "$HOME" "$work/project/.pi/profiles/"{group/deep,_hidden}
cd "$work/project"
touch .pi/profiles/{top,_skip,group/a,group/b.c,group/_skip,group/deep/no,_hidden/no}.yaml .pi/profiles/README.md

# Stub Zsh's completion helpers to capture the offered names.
complete() {
  zsh -fc '
    _wanted() { print -rl -- $names }
    _message() { print -r -- "message" }
    _default() { print -r -- "default" }
    CURRENT=$2; source "$1"
  ' zsh "$repo/completions/_pi-profile" "$1"
}
[[ $(complete 2) == $'top\ngroup/a\ngroup/b.c' ]]
[[ $(complete 3) == default ]]
[[ $(cd "$work" && complete 2 || true) == message ]]

# Install into a temporary HOME; the existing .pi and stub yaml avoid downloads.
mkdir -p .pi/extensions/profile/node_modules/yaml
touch .pi/extensions/profile/profile-sync.ts
printf '{}' > .pi/extensions/profile/node_modules/yaml/package.json
target="$HOME/.local/share/zsh/site-functions/_pi-profile"
bash "$repo/install.sh" >/dev/null
cmp "$repo/completions/_pi-profile" "$target"
bash "$repo/install.sh" >/dev/null

# Someone else's completion is left alone, but the launcher still installs.
printf 'mine\n' > "$target"
rm "$HOME/.local/bin/pi-profile"
bash "$repo/install.sh" >/dev/null 2>&1
[[ $(cat "$target") == mine && -x "$HOME/.local/bin/pi-profile" ]]

# When piped from curl, both files come from the downloaded archive.
rm "$target" "$HOME/.local/bin/pi-profile"
mkdir -p "$work/bin" "$work/archive/pi-starter-kit-main"
cp -r "$repo/bin" "$repo/completions" "$work/archive/pi-starter-kit-main/"
tar -czf "$work/archive.tar.gz" -C "$work/archive" pi-starter-kit-main
cat > "$work/bin/curl" <<'SH'
#!/usr/bin/env bash
while [[ "$1" != -o ]]; do shift; done
cp "$ARCHIVE" "$2"
SH
chmod +x "$work/bin/curl"
ARCHIVE="$work/archive.tar.gz" PATH="$work/bin:$PATH" bash < "$repo/install.sh" >/dev/null
cmp "$repo/completions/_pi-profile" "$target"
cmp "$repo/bin/pi-profile" "$HOME/.local/bin/pi-profile"

printf 'completion: ok\n'
