#!/usr/bin/env bash
# A separate source tree, never the installed server or the frontend release directory.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d "${TMPDIR:-/tmp}/t3-plane-preview.XXXXXXXX")"
echo "Preview directory: $work"
tag=v0.1.17
git clone --quiet --depth 1 --branch "$tag" "${T3_PREVIEW_SOURCE:-https://github.com/pingdotgg/t3code.git}" "$work/src"
cd "$work/src"
test "$(git rev-parse HEAD)" = 7d83e0cad934e53da313b1e4e410695d9706669d
git apply "$root/patches/t3code-$tag-sidebar.patch"
for mod in "$root/patches/mods/$tag"-*.patch; do
  git apply "$mod"
done
cp -R "$root/overlay/." .
git apply "$root/patches/preview/$tag-plane.patch"
if [[ "${1:-}" == --source-only ]]; then exit 0; fi
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true
pnpm install --frozen-lockfile
export PATH="$PWD/node_modules/.bin:$PATH"
vp test run apps/server/src/issue/ packages/issue-tracker-jira/src/server/ packages/issue-tracker-linear/src/server/ packages/client-runtime/src/state/issueTrackers.test.ts
(cd apps/web && vp test run src/components/settings/Plane.browser.test.tsx src/components/issue/{IssuesPage,IssueDetailPanel}.browser.test.tsx)
(cd apps/web && T3CODE_WEB_SOURCEMAP=0 vp build --outDir dist)
(cd apps/server && vp pack)
echo "Built preview at $work/src. No server started."
