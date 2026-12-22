<p align="center">
  <img src="./assets/logo.svg" width="76" height="76" alt="T3 Code Kanban logo" />
</p>

<h1 align="center">T3 Code Kanban</h1>

<p align="center">An attention-first 4-column Kanban board built right into T3 Code.</p>

<p align="center">
  <a href="https://github.com/fingerless-527/t3code-kanban/releases/latest"><strong>Download</strong></a> ·
  <a href="#install-in-30-seconds">Quick Start</a> ·
  <a href="#let-your-agent-install-it">Agent Install</a> ·
  <a href="#build-from-source">Build from Source</a> ·
  <a href="./README_CN.md">简体中文</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/T3_Code-v0.1.17-111827?style=flat-square" alt="T3 Code v0.1.17" />
  <img src="https://img.shields.io/badge/Release-v0.1.17--kanban.1-2563EB?style=flat-square" alt="Release v0.1.17-kanban.1" />
  <img src="https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/Binary_Patch-None-10B981?style=flat-square" alt="No Binary Patch" />
</p>

<p align="center">
  <img src="./assets/hero-board-en.png" width="100%" alt="T3 Code Kanban 4-column attention board: Todo, Running with live elapsed timers, Needs Review with native green checkmark and Mark all read, and Viewed/Archived" />
</p>

> **About this fork (markhaines/t3code-frontend).** A personal T3 Code custom frontend built on
> [fingerless-527/t3code-kanban](https://github.com/fingerless-527/t3code-kanban). Changes from upstream:
> all UI text in English (101 strings were hardcoded in Chinese), no GitHub update check, and a
> `patches/mods/` layer for extra mods, currently [Usage Rings](https://github.com/jcklpe/usage-rings-t3-plugin)
> (see [patches/mods/README.md](patches/mods/README.md)).
> The one-line installers below fetch the **upstream** release, not this fork. To use this fork, build from source:
>
> ```bash
> git clone https://github.com/markhaines/t3code-frontend.git && cd t3code-frontend
> npx -y pnpm@12.26.0 --version >/dev/null   # needs node + pnpm
> ./scripts/build-from-source.sh v0.1.17      # vp comes from build-tmp/node_modules/.bin, see below
> ```
>
> If `vp` is not on your PATH, run it with `PATH="$PWD/build-tmp/node_modules/.bin:$PWD/build-tmp/apps/web/node_modules/.bin:$PATH"` in front.
> Then point T3 Code → View → Use Custom Frontend at the `dist` folder. Matches T3 Code v0.1.17 only.

When you run 5–15 AI agents in parallel across projects and machines, a flat sidebar turns into noise. You stop seeing what is still running, what just finished waiting for your review, and what you have already checked.

**T3 Code Kanban** drops a calm, attention-driven Kanban workspace straight into [T3 Code](https://github.com/pingdotgg/t3code) via its official **Use Custom Frontend** loader — no separate server, no binary hacks, bilingual English & Chinese UI following T3's locale, and one click to revert anytime.

---

## How it organizes your attention

| Column | What lands here | What you do |
| --- | --- | --- |
| **Todo** | Your local task queue, filterable by high priority | Press `N` to add (optional isolated Git **Worktree** + voice input), or drag into **Running** |
| **Running** | Active threads executing across local and linked remote hosts, with live 1s timers & `>10m` slow alerts | Monitor concurrency at a glance, or click to inspect / steer / stop |
| **Needs Review** | Newly completed runs (native green `✓`), pending approvals, `ask_question`, plans, and errors | Triage fast in the centered modal (`Cmd+Shift+D` viewed & next, `Cmd+Shift+A` archive & next) or **Mark all read** |
| **Viewed / Archived** | Threads you have already checked, **pinned first, then strictly chronological** | Continue, pin, batch-archive stale items, or toggle 7-day archive |

Need zero distractions? Click **Focus** in the top bar to switch to a spacious 2-column **Running + Needs Review** layout. On narrow or 13-inch split screens, columns keep a comfortable minimum width with smooth horizontal scrolling.

---

## What you get

- **Stay on the board.** Create a task (with optional **New Worktree** isolation and native voice dictation) and hit `Enter` (`Shift+Enter` for newline) — it dispatches directly into **Running** without yanking you away.
- **Full native modal + Git Diff & PPT/PDF split pane.** Click any card (or a desktop/in-app completion notification) to open a centered native T3 timeline with inline command approvals, `ask_question` choices, one-click Plan Ready approval, **native Git Diff split pane** (with changed-file count), HTML/PPT/PDF split preview, draggable split divider (`35%–68%`), image lightbox, and earlier history loading.
- **Superhuman-speed review flow.** Live remaining review counter in the modal header, `Cmd+Shift+D` to mark viewed & jump to the next review item, `Cmd+Shift+A` to archive & jump next, and a one-click **Mark all read** button on the **Needs Review** column.
- **Zero-lag continuous follow-ups.** Steer or queue follow-ups while the agent is still thinking with instant optimistic rendering, visible queued tray (`Send now` / cancel), native 3-column model & effort picker with favorites (`★`), `Plan / Default` & `Full / Ask` runtime mode toggles, native voice input, `↑`/`↓` prompt history recall, and full text + screenshot draft persistence across `Esc`.
- **Clean signal-first cards.** Live running timer + `>10m` stall warning on active cards, mutually exclusive primary status badge, hover-revealed model tag, 1-line status/reply micro-snippets, and unified **pinned-first chronological sorting** across all columns and views.
- **Bilingual UI & silent update badge.** Automatically follows T3's English or Chinese locale, and silently checks GitHub Releases once every 24h so you get a subtle, dismissible top-bar badge with a one-click copy update command when a new build drops.

<p align="center">
  <img src="./assets/hero-modal-en.png" width="100%" alt="Centered native T3 thread modal with Git Diff split pane, draggable divider, remaining review counter, Plan/Full toggles, voice input, and quick reply" />
</p>

---

## Install in 30 seconds

Matches **T3 Code v0.1.17** *(check yours in T3 Code → About)*. No Node, Git, or build tools needed.

| Platform | Command |
| --- | --- |
| **macOS / Linux** | `curl -fsSL https://raw.githubusercontent.com/fingerless-527/t3code-kanban/main/scripts/install-release.sh \| bash` |
| **Windows (PowerShell)** | `irm https://raw.githubusercontent.com/fingerless-527/t3code-kanban/main/scripts/install-release.ps1 \| iex` |
| **Manual zip** | Download `t3code-kanban-dist-v0.1.17.zip` from [Releases](https://github.com/fingerless-527/t3code-kanban/releases/latest) and unzip |

Then load it inside T3 Code:

1. Open **View → Use Custom Frontend…** (`视图 → 使用自定义前端…`) in the top menu bar.
2. Pick the unzipped `dist` folder containing `index.html` (default: `~/.t3code-kanban/dist`) and click **Trust & Use**.
3. Open **Kanban** in the bottom sidebar utility bar (or the top Kanban entry in the sidebar).

### Updating to the latest release

Already installed? Re-run the exact same one-line command above (or copy it from the in-app update badge) — the installer automatically fetches the latest release, backs up your previous version to `~/.t3code-kanban/dist.prev`, and swaps `dist` in place. Then press **`Cmd+R`** (`Ctrl+R` on Windows/Linux) in T3 Code to reload (no need to re-trust).

### Let your agent install it

Prefer not to touch a terminal? Paste this into T3 Code (or Claude Code / Codex):

```text
Download and unpack the latest prebuilt release of https://github.com/fingerless-527/t3code-kanban into ~/.t3code-kanban/dist using its install script, verify index.html exists, and print the exact folder path for me to select in View -> Use Custom Frontend. Do not modify the T3 Code app binary or desktop-settings.json.
```

---

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `N` | Open New Task modal from the board |
| `/` | Focus the board search input |
| `Enter` / `Shift+Enter` | Dispatch new task or quick reply / insert newline |
| `Cmd+Shift+D` / `Ctrl+Shift+D` | Mark current thread viewed & jump to next review item |
| `Cmd+Shift+A` / `Ctrl+Shift+A` | Archive current thread inside modal & jump to next review item |
| `Alt+←` / `Alt+→` | Step to previous / next thread inside preview modal |
| `↑` / `↓` (empty composer) | Recall previous sent messages in the current thread |
| `Esc` | Cancel inline rename, close split Diff/file preview, or close modal (keeps text & screenshot drafts) |
| `Cmd+V` / `Ctrl+V` | Paste screenshots or files directly into new task or reply |
| Click desktop / toast notification | Jump straight into that thread's Kanban modal |
| Double-click card | Jump straight into the full native T3 thread view |
| Double-click modal title | Rename thread inline |

---

## Build from source

Requires `git`, `node`, `pnpm`, and `vp` (Vite+ CLI, matching upstream `pingdotgg/t3code`).

```bash
git clone https://github.com/fingerless-527/t3code-kanban.git
cd t3code-kanban
./scripts/build-from-source.sh v0.1.17
```

This shallow-clones `pingdotgg/t3code` at the matching version tag, applies the minimal upstream patch in [`patches/`](./patches) plus [`overlay/`](./overlay), and outputs a clean `dist/` folder.

---

## "Wait — what does this touch?"

Nothing permanent.

- **App binary:** Untouched. Uses T3 Code's built-in Custom Frontend loader.
- **Your data:** Stays 100% local in your T3 Code server and browser `localStorage` (for local queue, collections, split width, and view preferences). The only optional outbound call is a silent once-per-24h GET to `api.github.com/repos/fingerless-527/t3code-kanban/releases/latest` to check for new frontend builds — zero user data is ever sent.
- **Reverting:** Open **View → Use Default Frontend** (or clear Custom Frontend) to switch back to stock T3 Code in one click.
- **Upgrading T3 Code:** Grab the matching release zip here, or run `./scripts/build-from-source.sh <new-tag>`.

---

## Author, Disclaimer & License

Built by **会飞的三十 ([fingerless-527](https://github.com/fingerless-527))** — a non-coder from traditional business building calm, daily-driven AI tools & workflows.

> **Unofficial community project:** This is an independent, unofficial custom frontend extension and is not affiliated with, sponsored by, or endorsed by T3 Tools, Inc. "T3 Code" is a trademark of T3 Tools, Inc.

Released under the [MIT License](LICENSE) (see [NOTICE](NOTICE)). Built on top of [pingdotgg/t3code](https://github.com/pingdotgg/t3code) (MIT).
