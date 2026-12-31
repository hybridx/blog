#!/bin/bash
set -euo pipefail
sha=$(cat "$RUNTIME_DIRECTORY/commit")
[[ $sha =~ ^[a-f0-9]{40}$ ]]
cd "$STATE_DIRECTORY"
origin=https://github.com/hybridx/blog.git
test "$(git ls-remote "$origin" refs/heads/main | cut -f1)" = "$sha"
release=$(mktemp -d "$STATE_DIRECTORY/release-$sha-XXXXXXXX")
chmod 755 "$release"
git clone --quiet --depth 1 --branch main --single-branch "$origin" "$release"
cd "$release"
test "$(git rev-parse HEAD)" = "$sha"

npm ci --ignore-scripts --no-audit --no-fund
npm run build
node --test tests/site.mjs
test "$(git ls-remote "$origin" refs/heads/main | cut -f1)" = "$sha"
if [ -L "$STATE_DIRECTORY/current" ]; then
  ln -s "$(readlink "$STATE_DIRECTORY/current")" "$STATE_DIRECTORY/previous-$$"
  mv -T "$STATE_DIRECTORY/previous-$$" "$STATE_DIRECTORY/previous"
fi
ln -s "$release" "$STATE_DIRECTORY/next-$$"
mv -T "$STATE_DIRECTORY/next-$$" "$STATE_DIRECTORY/current"
echo "Activated $sha"
