#!/usr/bin/env bash
# Publishes what CHANGELOG.md lists under Unreleased. See RELEASING.md.
# --dry-run builds, tests and zips, then stops before anything is committed or pushed.
set -euo pipefail

cd "$(dirname "$0")/.."
REPO="markhaines/t3code-frontend"
DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

fail() {
  echo "Error: $*" >&2
  exit 1
}

[ "$(git branch --show-current)" = "main" ] || fail "releases come from main."
[ -z "$(git status --porcelain)" ] || fail "commit or stash your changes first."
git fetch -q --tags origin main
[ -z "$(git log --oneline HEAD..origin/main)" ] || fail "main is behind GitHub, so pull first."

T3_TAG="$(tr -d '[:space:]' < VERSION)"
LAST="$(git tag -l "${T3_TAG}-frontend.*" | sed 's/.*\.//' | sort -n | tail -n 1)"
TAG="${T3_TAG}-frontend.$((${LAST:-0} + 1))"
ASSET="t3code-frontend-dist-${T3_TAG}.zip"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
awk '/^## Unreleased$/ { on = 1; next } /^## / { on = 0 } on' CHANGELOG.md > "$TMP/changes.md"
grep -q '^- ' "$TMP/changes.md" || fail "nothing is listed under Unreleased in CHANGELOG.md."

echo "Releasing ${TAG}"

# A fresh copy of T3 Code, so the download matches the source in this repository.
T3CODE_BUILD_DIR="$TMP/build" T3CODE_OUT_DIR="$TMP/dist" ./scripts/build-from-source.sh "$T3_TAG"

KANBAN="src/components/kanban"
export PATH="$TMP/build/node_modules/.bin:$PATH" CI=true
(cd "$TMP/build" && effect-tsgo vp check "apps/web/$KANBAN")
(cd "$TMP/build/apps/web" && vp test run --project browser "$KANBAN")

(cd "$TMP/dist" && zip -qr "$TMP/$ASSET" .)
{
  echo "For **T3 Code ${T3_TAG}**. Update by running the installer from the README again, then reload T3 Code with \`Cmd+R\` or \`Ctrl+R\`."
  cat "$TMP/changes.md"
  echo
  echo "T3 Code gives a custom frontend the same access it has itself, so read the code before you trust it."
} > "$TMP/notes.md"

if [ "$DRY_RUN" -eq 1 ]; then
  cat "$TMP/notes.md"
  ls -lh "$TMP/$ASSET"
  echo "Dry run: nothing was published."
  exit 0
fi

HEADING="## [${TAG}](https://github.com/${REPO}/releases/tag/${TAG}) - $(date +%F)"
awk -v heading="$HEADING" '{ print } /^## Unreleased$/ { print ""; print heading }' CHANGELOG.md > "$TMP/CHANGELOG.md"
cp "$TMP/CHANGELOG.md" CHANGELOG.md
# The installers use this tag when they cannot reach the GitHub API.
sed -i.bak -E "s/v[0-9.]+-frontend\.[0-9]+/${TAG}/" scripts/install-release.sh scripts/install-release.ps1
rm -f scripts/*.bak

git add CHANGELOG.md scripts
git commit -q -m "Release ${TAG}"
git tag -a "$TAG" -m "T3 Code Frontend ${TAG}"
git push -q --atomic origin main "$TAG"
gh release create "$TAG" "$TMP/$ASSET" -R "$REPO" --verify-tag --latest \
  --title "T3 Code Frontend ${TAG}" --notes-file "$TMP/notes.md"

# Keep the local copy on the published build.
rm -rf dist
mv "$TMP/dist" dist
