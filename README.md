<p align="center">
  <img src="./assets/logo.svg" width="76" height="76" alt="T3 Code Frontend logo" />
</p>

<h1 align="center">T3 Code Frontend</h1>

<p align="center">A Kanban board and colour-coded usage rings for T3 Code, loaded as a custom frontend.</p>

<p align="center">
  <img src="https://img.shields.io/badge/T3_Code-v0.1.17-111827?style=flat-square" alt="Works with T3 Code v0.1.17" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square" alt="MIT License" /></a>
  <a href="https://github.com/fingerless-527/t3code-kanban"><img src="https://img.shields.io/badge/Fork_of-t3code--kanban-10B981?style=flat-square" alt="Fork of fingerless-527/t3code-kanban" /></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#features">Features</a> ·
  <a href="#shortcuts">Shortcuts</a> ·
  <a href="./patches/mods/README.md">Mods</a>
</p>

<p align="center">
  <img src="./assets/hero-board-en.png" width="100%" alt="Kanban board with four columns: Todo, Running with live timers, Needs Review with a Mark all read button, and Viewed" />
</p>

<p align="center"><sub>Illustrations from the original project. In this fork "Archived" reads "Settled", and the update badge is gone.</sub></p>

## What It Does

Run a dozen agents at once in [T3 Code](https://github.com/pingdotgg/t3code) and the sidebar stops telling you which ones need you. This frontend sorts your threads into four columns, so finished runs, approvals and questions collect in one place while everything still working stays out of the way. Small rings at the bottom of the sidebar show how much of your Claude and Codex allowance is left.

It is a fork of [fingerless-527/t3code-kanban](https://github.com/fingerless-527/t3code-kanban), which designed and built the board. [Changes in This Fork](#changes-in-this-fork) lists what differs.

| Column | What Lands There |
| --- | --- |
| **Todo** | Tasks you have queued but not started |
| **Running** | Active threads on this machine and any linked hosts, with a live timer that warns after 10 minutes |
| **Needs Review** | Finished runs, approvals, questions, plans and errors |
| **Viewed / Settled** | Threads you have checked, pinned ones first, with the last 7 days of settled threads a click away |

## Features

- Clear a review queue from the keyboard: `Cmd+Shift+D` marks a thread viewed and opens the next one, `Cmd+Shift+A` settles it and does the same.
- Click a card to read the full thread over the board, approve commands or plans, and reply without losing your place.
- **Diffs and files sit beside the conversation**, with a draggable divider. HTML, PowerPoint and PDF files preview in the same pane.
- Queue a follow-up while the agent is still working, or send it straight away to steer.
- New tasks can start in their own Git worktree, and you can dictate them.
- **Focus** hides everything except Running and Needs Review.
- Usage rings show each account's session limit in the top half and its weekly limit in the bottom half. They turn amber at 20% left and red at 10%. Hover for the numbers and reset time. An account that has run out loses its ring until the limit resets.

<p align="center">
  <img src="./assets/hero-modal-en.png" width="100%" alt="A thread open over the board, with the conversation on the left and a Git diff on the right" />
</p>

## Install

**Requirements:** T3 Code desktop v0.1.17 (check **T3 Code → About**), Git, Node 26, pnpm, and about 6 GB of free disk for the build.

```bash
git clone https://github.com/markhaines/t3code-frontend.git
cd t3code-frontend
./scripts/build-from-source.sh v0.1.17
```

The script downloads the T3 Code source, applies the patches and writes the result to `dist`. I have only run it on macOS. Once it finishes you can delete `build-tmp`, which holds nearly all of that 6 GB.

> [!WARNING]
> T3 Code gives a custom frontend the same access it has itself, including running commands on your connected machines. Read the code before you trust it, here or anywhere else.

## Quick Start

1. In T3 Code, open **View → Use Custom Frontend…**
2. Choose the `dist` folder the script printed, then click **Trust and Use**.
3. Click **Kanban** in the sidebar.

You should see your existing threads already sorted into columns, and a ring for each Claude or Codex account with allowance left. Press `N` to add your first task.

To go back, choose **View → Restore Bundled Frontend**. The T3 Code app itself is never modified, and your threads stay on your T3 Code server.

## Shortcuts

On Windows and Linux, use `Ctrl` in place of `Cmd`.

| Shortcut | Action |
| --- | --- |
| `N` | New task |
| `/` | Search the board |
| `Enter` / `Shift+Enter` | Send / new line |
| `Cmd+Shift+D` | Mark viewed and open the next review item |
| `Cmd+Shift+A` | Settle and open the next review item |
| `Alt+←` / `Alt+→` | Previous / next thread |
| `↑` / `↓` in an empty reply | Recall earlier messages |
| `Esc` | Close the pane or thread, keeping your draft |
| Double-click a card | Open the full T3 Code thread |
| Double-click a thread title | Rename it |

## Changes in This Fork

- **Usage rings**, adapted from [jcklpe/usage-rings-t3-plugin](https://github.com/jcklpe/usage-rings-t3-plugin), with the colours added here.
- About 100 labels that appeared only in Chinese now have English text. The board still follows T3 Code's language setting.
- "Archive" is now "Settle", because that is the T3 Code action those buttons perform. T3 Code's own archive is separate.
- The board no longer checks GitHub for updates.
- Extra mods live in [`patches/mods`](./patches/mods/README.md) as one patch each, so you can delete any you don't want and rebuild.

If you only want the board, the [original project](https://github.com/fingerless-527/t3code-kanban) has ready-made downloads and a one-line installer. `README_CN.md` and the `install-release` scripts in this repo came from there, and they install that version.

## Updating T3 Code

Each build matches one T3 Code version. After T3 Code updates, the patches need moving to the new version before you rebuild, and a mod that no longer fits stops the build with an error. The [mods notes](./patches/mods/README.md) explain the naming.

## Credits and License

The board is by [fingerless-527](https://github.com/fingerless-527). [jcklpe](https://github.com/jcklpe) made the rings, based on [Minimal Usage Display](https://github.com/juliobsz/minimal-usage-display) by [juliobsz](https://github.com/juliobsz). T3 Code is by [T3 Tools](https://github.com/pingdotgg/t3code).

MIT: see [LICENSE](LICENSE), [NOTICE](NOTICE) and the [usage rings licence](patches/mods/LICENSE-usage-rings). This is an unofficial project, not affiliated with or endorsed by T3 Tools, Inc.
