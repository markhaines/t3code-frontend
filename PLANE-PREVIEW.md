# Plane in native Issues

Local preview for T3 Code v0.1.17 with the frontend.8 mods. The normal frontend release stays unchanged. Plane requires the paired server because that process holds the credential, resolves bindings and makes the API requests. No Linear account or MCP bridge is involved.

## Build and test

Use the pinned upstream Node and pnpm toolchain with Git and Playwright Chromium available. From this fork run

```sh
./scripts/build-plane-preview.sh
```

The script prints a fresh private temporary directory, verifies the upstream commit, applies the fork mods and overlay followed by the Plane patch, installs frozen dependencies, runs the server and Chromium fixtures, and builds both bundles. It leaves the server stopped. Use `--source-only` to check patch application without installing dependencies. An existing clone with the upstream tag can supply `T3_PREVIEW_SOURCE` as a file URL.

## Separate local preview

From the printed preview directory, after approval to run the preview, use a fresh data directory and a free loopback port. Keep the installed app, its data, real tokens, providers and projects out of this test.

```sh
node src/apps/server/dist/bin.mjs --base-dir "$(mktemp -d "$PWD/state.XXXXXXXX")" --host 127.0.0.1 --port 38591 --no-browser
```

Use the local URL and authentication instructions printed by this process. It serves the sibling web build. Stop with Ctrl+C. The fixture tests need no running server or credentials. For interactive testing use a disposable HTTPS Plane sandbox and a limited test account only.

1. Add a disposable T3 project. In Settings → Source control & issues → Issue trackers expand Plane. Enter the HTTPS origin without a path, workspace slug and personal API key. The server stores the credential through the existing issue tracker secret store.
2. Select the Plane project explicitly. T3 supports one standalone tracker account per T3 project. Picking a different one replaces that binding. Git-host issues remain available.
3. Open Issues, select a ticket and check the state, description and Open on Plane link. T3 thread links stay local. Use a bound project for ambiguous links. Removing a binding stops reads. Disconnect removes the account credential and its bindings.
4. Rebind after changing instance, workspace, user or project identity. Existing thread links retain their original identity.

## API and boundaries

Only GET requests go to the configured HTTPS origin. Fetch rejects redirects. The adapter probes the [current user](https://developers.plane.so/api-reference/user/get-current-user) and visible projects. A scope includes the project identifier and fingerprints of the origin, workspace, user and project UUID. T3 uses the scope in thread identity, even when a URL only supplies a ticket key.

The [v1 list](https://developers.plane.so/api-reference/issue/list-issues) uses cursor pagination and expanded relations. [Identifier lookup](https://developers.plane.so/api-reference/issue/get-issue-sequence-id) supplies a UUID for [expanded detail](https://developers.plane.so/api-reference/issue/get-issue-detail) inside the bound project. The [workspace search response](https://developers.plane.so/api-reference/issue/search-issues) contains sparse hits under `issues`. To preserve project boundaries and state filters the preview searches titles and keys locally on list pages, up to four pages per request. Continue loading for further matches. This costs additional API requests. No semantic or description search, mentions, comments, events or Plane writes. A missing expanded state falls back to completion time and an open/closed label.

The server integration test uses temporary secrets and SQLite with mocked HTTPS. Chromium tests exercise Settings, Issues selection and detail separately with mocked transport. They do not establish compatibility with a particular self-hosted Plane version. Mobile and packaged Electron are outside this preview.

## MacBook Air desktop installation, 2026-12-24

The Air runs Plane directly in the regular T3 Code (Beta) app. Select the Air environment, open Settings and search for Plane. The Issue trackers section is below Source control providers. Connecting Plane and binding projects are separate actions. Other machines still run their own servers.

The desktop package uses the compiled server modules from the build above. Run `node scripts/plane-macos/package-server.mjs ORIGINAL_ASAR SERVER_DIST NEW_ASAR` on the mini. It requires the exact v0.1.17 macOS archive, preserves its desktop code and native dependencies and prints the new Electron archive header hash. Stage a copy of the app, replace Contents/Resources/app.asar and set the matching ElectronAsarIntegrity hash in Contents/Info.plist. Sign the outer bundle locally with hardened runtime and the normal app security entitlements excluding vendor-only identity, associated domains and keychain groups. Verify with codesign before swapping. Deploy the matching web dist to the existing custom frontend directory. A frontend ZIP alone cannot add the tracker.

The original signed app and frontend are in `~/Library/Application Support/T3 Local Builds/air-39525b3/` as `original.bundle` and `original-frontend`. To roll back, quit T3, move the modified app and frontend aside, and restore these to `~/Applications/T3 Code (Beta).app` and `~/.t3code-kanban/dist`. Keep `~/.t3` in place. A vendor update can replace the server. Local signing can prompt for Safe Storage access and affect passkeys.

## Retired MacBook Air preview launcher

Retired on 2026-12-24. The launcher was moved to `retired-preview.bundle` in the rollback directory and its separate state preserved. When installed, open `~/Applications/T3 Plane Preview.app` to start the isolated server and pair the default browser. Quit the app to stop it. Closing the browser tab leaves the server running. The standard T3 desktop app continues to use its own settings and data.

The launcher source is in `scripts/plane-macos`. Compile `main.swift` with Swift on the target Mac as `Contents/MacOS/Preview`, copy Info.plist into Contents and ad hoc sign the bundle. It expects Homebrew Node and a private `~/Library/Application Support/T3 Plane Preview` folder containing:

- `39525b3/` with the server dist contents, the web dist contents under `client/`, and the matching v0.1.17 darwin-arm64 CLI runtime directories `node_modules/` and `resource-monitor/`.
- Empty `workspace/` and `state/` directories on first installation. Preserve both on updates.

The launcher passes the one-time local pairing URL to macOS in memory. The server listens only on 127.0.0.1 port 38591. No login item or background service is installed.
