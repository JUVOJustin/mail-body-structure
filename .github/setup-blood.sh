#!/usr/bin/env bash
# GitHub-hosted Linux x86-64 runners. Keep the compiler and std-store together.
set -euo pipefail

version=0.0.27
sha256=cf8ed8424b7a6bf28425c3464ba9f4d4c005bd0a3c424a14df612ece0e28878a
grep -Fq "toolchain: \"$version\"" workspace.blood
dir="$RUNNER_TEMP/blood-$version"
mkdir -p "$dir"
archive="$dir/blood.tar.gz"
curl --fail --silent --show-error --location --retry 3 \
  "https://github.com/anomalyco/blood/releases/download/v$version/blood-$version-linux-x86_64.tar.gz" \
  --output "$archive"
echo "$sha256  $archive" | sha256sum --check -
tar -xzf "$archive" -C "$dir"
rm "$archive"

if ! command -v wasm-ld >/dev/null; then
  sudo apt-get update
  sudo apt-get install -y --no-install-recommends lld
fi
wasm-ld --version
"$dir/blood" --version
echo "$dir" >> "$GITHUB_PATH"
