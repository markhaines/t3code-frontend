#!/usr/bin/env bash
set -euo pipefail

REPO="markhaines/t3code-frontend"
FALLBACK_TAG="v0.1.17-frontend.2"
if [ -n "${1:-}" ]; then
  TAG="$1"
else
  TAG="$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" 2>/dev/null | sed -n 's/.*"tag_name":[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1 || true)"
  TAG="${TAG:-$FALLBACK_TAG}"
fi
T3_VERSION="${TAG%%-frontend.*}"
ASSET="t3code-frontend-dist-${T3_VERSION}.zip"
INSTALL_ROOT="${T3CODE_FRONTEND_DIR:-$HOME/.t3code-frontend}"
DIST_DIR="$INSTALL_ROOT/dist"
IS_UPDATE=0
if [ -d "$DIST_DIR" ]; then
  IS_UPDATE=1
fi
TMP_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

URL="https://github.com/${REPO}/releases/download/${TAG}/${ASSET}"

echo "Downloading ${ASSET} (${TAG})..."
curl -fSL --progress-bar "$URL" -o "$TMP_DIR/$ASSET"

mkdir -p "$TMP_DIR/unpacked" "$INSTALL_ROOT"
unzip -q "$TMP_DIR/$ASSET" -d "$TMP_DIR/unpacked"

if [ -f "$TMP_DIR/unpacked/index.html" ]; then
  SRC_DIR="$TMP_DIR/unpacked"
elif [ -f "$TMP_DIR/unpacked/dist/index.html" ]; then
  SRC_DIR="$TMP_DIR/unpacked/dist"
else
  echo "Error: index.html not found inside downloaded archive." >&2
  exit 1
fi

rm -rf "$INSTALL_ROOT/dist.prev"
if [ -d "$DIST_DIR" ]; then
  mv "$DIST_DIR" "$INSTALL_ROOT/dist.prev"
fi
mv "$SRC_DIR" "$DIST_DIR"

echo ""
echo "Done! T3 Code Frontend (${TAG}) is ready at:"
echo "  $DIST_DIR"
echo ""
if [ "$IS_UPDATE" -eq 1 ]; then
  echo "Updated in place (previous version backed up to $INSTALL_ROOT/dist.prev)."
  echo "Just press Cmd+R (or Ctrl+R) in T3 Code to reload — no need to re-trust."
else
  echo "Next step in T3 Code:"
  echo "  1. Open menu: View -> Use Custom Frontend..."
  echo "  2. Choose folder: $DIST_DIR"
  echo "  3. Click Trust and Use"
fi
