<p align="center">
  <img src="./assets/logo.svg" width="76" height="76" alt="T3 Code Frontend logo" />
</p>

<h1 align="center">T3 Code Frontend</h1>

<p align="center">A Kanban board, thread tags, usage rings and a faster model picker for T3 Code, in one download.</p>

<p align="center">
  <a href="https://github.com/markhaines/t3code-frontend/releases/latest"><img src="https://img.shields.io/github/v/release/markhaines/t3code-frontend?style=flat-square&label=Download&color=8B5CF6" alt="Latest release" /></a>
  <img src="https://img.shields.io/badge/T3_Code-v0.1.18-111827?style=flat-square" alt="Works with T3 Code v0.1.18" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square" alt="MIT License" /></a>
  <a href="https://github.com/fingerless-527/t3code-kanban"><img src="https://img.shields.io/badge/Fork_of-t3code--kanban-10B981?style=flat-square" alt="Fork of fingerless-527/t3code-kanban" /></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#features">Features</a> ·
  <a href="#shortcuts">Shortcuts</a> ·
  <a href="./patches/mods/README.md">Mods</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <img src="./assets/hero-board-en.png" width="100%" alt="Kanban board with four columns: Todo, Running with live timers and each agent's current step, Needs Review with two cards glowing amber, and Viewed. Each card has a coloured tile for its thread group" />
</p>

<p align="center"><sub>The board with example threads.</sub></p>

## What It Does

Run a dozen agents at once in [T3 Code](https://github.com/pingdotgg/t3code) and the sidebar stops telling you which ones need you. This frontend sorts your threads into four columns, so finished runs, approvals and questions collect in one place while everything still working stays out of the way. Small rings at the bottom of the sidebar show how much of your Claude and Codex allowance is left, and tags let you pull one topic out of a long list.

It is a fork of [fingerless-527/t3code-kanban](https://github.com/fingerless-527/t3code-kanban), which designed and built the board, combined with five mods from other T3 Code users. T3 Code loads one custom frontend at a time, so they have to share a build. [Changes in This Fork](#changes-in-this-fork) lists what differs.

| Column | What Lands There |
| --- | --- |
| **Todo** | Tasks you have queued but not started |
| **Running** | Active threads on this machine and any linked hosts, with a live timer and what the agent is doing now, such as "Running vitest" |
| **Needs Review** | Finished runs, approvals, questions, plans and errors |
| **Viewed / Settled** | Threads you have checked, pinned ones first, with the last 7 days of settled threads a click away |

## Features

- Click a card to open its thread in the main T3 Code view. Settle, pin or rename a thread from the card itself.
- Close out a thread with the **Settle button** in its title bar. If you opened the thread from the board, settling takes you back there.
- Each card carries a coloured tile with its **thread group's** icon. A card with an amber glow is waiting for you.
- Trim the Viewed column to threads **active within 1, 12 or 48 hours**. Pinned threads and ones with an open pull request always stay.
- In the sidebar, **48h** beside Kanban hides completed threads once you have read the result and the thread has been quiet for two days. The open thread, pins, unread results, work in progress, requests for input, unsent drafts and open pull requests stay visible. Click **48h** to show **All**, then click **All** to filter again. Each device remembers its choice. This only changes the list. Search, Kanban and T3 Code settlement rules work as before.
- Add tasks from the board with `N`. Each one can start in its own Git worktree.
- **Tag threads** from the right-click menu, then click a tag to list only the threads that carry it. The same filter works in the sidebar and on the board. T3 Code's server stores the tags, so other machines running this frontend see them too.
- Give each tag a colour, and its cards on the board are tinted to match. Right-click a thread, choose **Tags…**, then **Color**. Colours are saved per machine.
- Pick a model and its effort level in one click: hover a model and click one of its bars. The five models you used most in the last two weeks sit at the top of the Favorites tab.
- The thread details card shows output speed in tokens per second and how much of the last request came from the prompt cache.
- Usage rings show each account's session limit in the top half and its weekly limit in the bottom half. They turn amber at 20% left and red at 10%. Hover for the numbers and reset time.

<p align="center">
  <img src="./assets/cards.png" width="100%" alt="Three cards on the board, each with a coloured group tile: one running with a timer, one with an amber glow and the word Answer, and one marked Done with an open pull request" />
</p>

<p align="center">
  <img src="./assets/tag-colors.png" width="100%" alt="Three cards on the board: one tinted blue with a blue Work tag, one tinted orange with an orange Home tag, and one plain card whose Misc tag has no chosen colour" />
</p>

## Install

**Requirements:** T3 Code desktop v0.1.18. Check **T3 Code → About**, because a build only fits the version it was made for.

macOS or Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/markhaines/t3code-frontend/main/scripts/install-release.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/markhaines/t3code-frontend/main/scripts/install-release.ps1 | iex
```

Either one downloads the latest release to `.t3code-frontend/dist` in your home folder and prints the full path. Run it again to update, then reload T3 Code with `Cmd+R` or `Ctrl+R`. I have tested the macOS script only.

<details>
<summary>Download by hand, or build it yourself</summary>

By hand: get `t3code-frontend-dist-v0.1.18.zip` from the [latest release](https://github.com/markhaines/t3code-frontend/releases/latest) and unzip it somewhere permanent. The unzipped folder, the one with `index.html` in it, is the one you give T3 Code.

From source, with Git, Node 26, pnpm and about 6 GB of free disk:

```bash
git clone https://github.com/markhaines/t3code-frontend.git
cd t3code-frontend
./scripts/build-from-source.sh v0.1.18
```

The script downloads the T3 Code source, applies the patches and writes the result to `dist`. Once it finishes you can delete `build-tmp`, which holds nearly all of that 6 GB.

</details>

> [!WARNING]
> T3 Code gives a custom frontend the same access it has itself, including running commands on your connected machines. Read the code before you trust it, here or anywhere else.

## Quick Start

1. In T3 Code, open **View → Use Custom Frontend…**
2. Choose the `dist` folder the installer printed, then click **Trust and Use**.
3. Click **Kanban** in the sidebar.

You should see your existing threads already sorted into columns, and a ring for each Claude or Codex account with allowance left. Press `N` to add your first task.

To go back, choose **View → Restore Bundled Frontend**. The T3 Code app itself is never modified, and your threads stay on your T3 Code server.

## Shortcuts

These work on the board.

| Shortcut | Action |
| --- | --- |
| `N` | New task |
| `/` | Search the board |
| `Enter` / `Shift+Enter` | Add the new task / new line |
| `Esc` | Close the new task box |

## Changes in This Fork

- These five community mods are built in and adapted to T3 Code v0.1.18 and to each other.

  | Mod | From |
  | --- | --- |
  | Usage rings, with the colours added here | [jcklpe](https://github.com/jcklpe/usage-rings-t3-plugin) |
  | Recent models | [nihar5hah](https://github.com/nihar5hah/t3swap) |
  | Speed and cache rate | [nihar5hah](https://github.com/nihar5hah/t3swap) |
  | Thread tags | [Guria](https://github.com/Guria/t3code) |
  | One-click model and effort picker | [Deepusleepy](https://github.com/Deepusleepy/t3code), ported by [0xVirlx](https://github.com/0xVirlx/t3code-one-click-picker) |

- Clicking a card or a notification opens the thread in the main view. The original opens it in a smaller window over the board, with its own keyboard shortcuts and file previews, and that window is gone here.
- The board has a tag filter, and you can choose tag colours.
- Cards show the thread group's icon and colour in place of the project dot. The timer no longer turns amber after 10 minutes, because amber now only means a thread is waiting for you.
- A sun or moon button next to Settings switches between light and dark mode.
- An open thread has a Settle button in its title bar. Settling a thread you opened from the board returns you to the board instead of moving on to the next thread. That works from the button, the thread menu and the keyboard shortcut.
- The picker mod also turns the permissions menu into a slider.
- About 100 labels that appeared only in Chinese now have English text. The board still follows T3 Code's language setting.
- "Archive" is now "Settle", because that is the T3 Code action those buttons perform. T3 Code's own archive is separate.
- The board no longer checks GitHub for updates.
- Each mod is one patch in [`patches/mods`](./patches/mods/README.md). They build on each other in order, so removing one can mean adjusting the ones after it.

If you only want the board, use the [original project](https://github.com/fingerless-527/t3code-kanban). `README_CN.md` came from there and describes that version.

## Updates

The [changelog](./CHANGELOG.md) lists what changed in each release. New releases come out about once a week when there is something to ship, and sooner for fixes. [RELEASING.md](./RELEASING.md) has the details.

Each release matches one T3 Code version. After T3 Code updates, choose **View → Restore Bundled Frontend** if something looks wrong, and wait for a release here with the new version number. If you build your own, the patches need moving to the new version first, and a mod that no longer fits stops the build with an error. The [mods notes](./patches/mods/README.md) explain the naming.

## Credits and License

The board is by [fingerless-527](https://github.com/fingerless-527). [jcklpe](https://github.com/jcklpe) made the rings, based on [Minimal Usage Display](https://github.com/juliobsz/minimal-usage-display) by [juliobsz](https://github.com/juliobsz). [nihar5hah](https://github.com/nihar5hah) made recent models and the speed and cache rows, [Guria](https://github.com/Guria) made thread tags, and [Deepusleepy](https://github.com/Deepusleepy) made the picker, which [0xVirlx](https://github.com/0xVirlx) brought to v0.1.17. T3 Code is by [T3 Tools](https://github.com/pingdotgg/t3code).

MIT: see [LICENSE](LICENSE), [NOTICE](NOTICE) and the mod licences in [`patches/mods`](patches/mods). This is an unofficial project, not affiliated with or endorsed by T3 Tools, Inc.

## Local server previews

[Plane in native Issues](PLANE-PREVIEW.md) requires a separate patched server and web build. It is excluded from the frontend ZIP.
