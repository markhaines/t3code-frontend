#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
T3_TAG="${1:-$(cat "$ROOT_DIR/VERSION" | tr -d '[:space:]')}"
WORK_DIR="${T3CODE_BUILD_DIR:-$ROOT_DIR/build-tmp}"
OUT_DIR="${T3CODE_OUT_DIR:-$ROOT_DIR/dist}"

echo "Building T3 Code Frontend against upstream pingdotgg/t3code@${T3_TAG}..."

rm -rf "$WORK_DIR"
git clone --depth 1 --branch "$T3_TAG" https://github.com/pingdotgg/t3code.git "$WORK_DIR"

PATCH_FILE="$ROOT_DIR/patches/t3code-${T3_TAG}-sidebar.patch"
if [ ! -f "$PATCH_FILE" ]; then
  PATCH_FILE="$ROOT_DIR/patches/t3code-v0.1.16-sidebar.patch"
fi

echo "Applying sidebar integration patch: $(basename "$PATCH_FILE")"
git -C "$WORK_DIR" apply "$PATCH_FILE"

# Extra mods, one patch each, layered on the Kanban patch in filename order.
# A mod that no longer applies after a T3 update fails the build: rebase or delete it.
for MOD in "$ROOT_DIR"/patches/mods/"${T3_TAG}"-*.patch; do
  [ -f "$MOD" ] || continue
  echo "Applying mod: $(basename "$MOD")"
  git -C "$WORK_DIR" apply "$MOD"
done

echo "Copying Kanban overlay..."
cp -R "$ROOT_DIR/overlay/." "$WORK_DIR/"

echo "Installing dependencies..."
cd "$WORK_DIR"
COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true pnpm install --frozen-lockfile

echo "Building web frontend..."
# vp (Vite+) is a T3 dev dependency, so use the copy pnpm just installed.
export PATH="$WORK_DIR/node_modules/.bin:$PATH"
cd "$WORK_DIR/apps/web"
T3CODE_WEB_SOURCEMAP=0 COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true vp build --outDir dist

rm -rf "$OUT_DIR"
mv "$WORK_DIR/apps/web/dist" "$OUT_DIR"

# The build contains all of these, so their notices travel with it.
mkdir -p "$OUT_DIR/licenses"
cp "$ROOT_DIR/LICENSE" "$ROOT_DIR/NOTICE" "$ROOT_DIR"/patches/mods/LICENSE-* "$OUT_DIR/licenses/"
cp "$WORK_DIR/LICENSE" "$OUT_DIR/licenses/LICENSE-t3code"

echo ""
echo "Build complete:"
ls -lh "$OUT_DIR/index.html"
echo ""
echo "Point T3 Code -> View -> Use Custom Frontend... to:"
echo "  $OUT_DIR"
