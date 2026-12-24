#!/usr/bin/env bash
# Copies the licensed data files listed in scripts/private-data-files.txt from the owner's private repository
# into this checkout, at the same paths. This repository is public, and those files may not be
# redistributed, so they are kept out of it (owner decision 2026-12-24).
#
# In GitHub Actions: needs the repository secret DATA_TOKEN, a read-only token for the private
# repository only. The token is passed in a header, never written to .git/config or printed.
# On a computer: run without DATA_TOKEN and git uses your own GitHub sign-in.
set -euo pipefail

repo="${MIHRAB_DATA_REPO:-5aledelaraby/kunuzalmihrab-data}"
root="$(cd "$(dirname "$0")/.." && pwd)"
list="$root/scripts/private-data-files.txt"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

if [ -n "${DATA_TOKEN:-}" ]; then
  auth="$(printf 'x-access-token:%s' "$DATA_TOKEN" | base64 | tr -d '\n')"
  git -c "http.extraheader=AUTHORIZATION: basic $auth" clone -q --depth 1 "https://github.com/$repo.git" "$tmp/src" \
    || { echo "::error::Could not read $repo with DATA_TOKEN. Check that the token has read access to that repository and has not expired."; exit 1; }
elif [ -n "${GITHUB_ACTIONS:-}" ]; then
  echo "::error::The repository secret DATA_TOKEN is missing (pull requests from other accounts do not get secrets). The licensed data files cannot be fetched, so this run stops here."
  exit 1
else
  git clone -q --depth 1 "https://github.com/$repo.git" "$tmp/src"
fi

count=0
while IFS= read -r f; do
  case "$f" in ''|'#'*) continue ;; esac
  # Only plain relative paths from the list; nothing outside the checkout.
  case "$f" in /*|*..*) echo "::error::Refusing path $f"; exit 1 ;; esac
  [ -f "$tmp/src/$f" ] || { echo "::error::$f is missing from $repo"; exit 1; }
  mkdir -p "$root/$(dirname "$f")"
  cp "$tmp/src/$f" "$root/$f"
  count=$((count + 1))
done < "$list"
echo "Copied $count licensed data files from $repo."
