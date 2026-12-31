# Changelog

Version numbers are the T3 Code version followed by this frontend's own release number, so `v0.1.17-frontend.4` is the fourth release for T3 Code v0.1.17. [RELEASING.md](./RELEASING.md) explains how releases are made.

## Unreleased

### Added

- The **48h** switch beside Kanban hides read, finished threads after two days of inactivity. Click it to show **All**. Search and the board still include those threads.

## [v0.1.18-frontend.1](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.18-frontend.1) - 2026-12-26

### Added

- A sun or moon button next to Settings switches between light and dark mode.

### Changed

- Works with T3 Code v0.1.18. For v0.1.17, stay on [v0.1.17-frontend.8](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.8).

## [v0.1.17-frontend.8](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.8) - 2026-12-23

### Fixed

- Cards in the Running column no longer swap places while agents work. The newest run is at the top, and pinned threads stay first.

## [v0.1.17-frontend.7](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.7) - 2026-12-23

### Added

- Running cards say what the agent is doing now, such as **Running vitest** or **Editing search.ts**, or show what it is writing. The board loads the feed of each running thread for this while it is open.

### Fixed

- The README picture no longer shows the agent's last message on finished cards. T3 Code stopped sending that text to the board, so the real cards never had it.

## [v0.1.17-frontend.6](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.6) - 2026-12-23

### Changed

- The main picture in the README is the current board.

### Fixed

- Waiting, finished and failed cards show how long ago the thread was last active again. That went missing in the last release.
- Cards show the project's name after the group's again when there is room.
- A thread that is running again after an error shows its timer instead of **Failed**.

## [v0.1.17-frontend.5](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.5) - 2026-12-23

### Added

- Each card starts with a tile in its thread group's icon and colour. Set a group's icon in the T3 Code sidebar and the board uses the same one. A thread with no group gets a grey tile.
- A card that is waiting for you has an amber glow and says **Answer**, **Approve** or **Review plan**.
- The Viewed column can be limited to threads active within 1, 12 or 48 hours. Before, 48 was the only choice. The board remembers your setting, and an existing 48h setting carries over. Pinned threads and threads with an open pull request always stay.

### Changed

- The project and status dots on the cards are gone, along with the coloured left edges.
- Cards show the thread group's name, or the project's name if there is no group. They name the machine only when the thread runs on another one.
- The running timer stays blue. It used to turn amber after 10 minutes, and amber now means a thread is waiting for you.

### Fixed

- Names at the bottom of a card no longer shrink to nothing when the machine and time take up the row.
- In a wide window, a card's status sits at the right edge again instead of leaving a gap.

## [v0.1.17-frontend.4](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.4) - 2026-12-22

### Changed

- The Settle button in the thread title bar is smaller, the same size as the board's New task button.

## [v0.1.17-frontend.3](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.3) - 2026-12-22

### Added

- An open thread has a Settle button in its title bar.
- If you opened the thread from the board, settling it takes you back to the board. Otherwise T3 Code moves on to the next thread, as before.

## [v0.1.17-frontend.2](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.2) - 2026-12-22

### Added

- The board has a tag filter. It is the same filter as the sidebar, and you can click a tag on a card to set it.
- You can give a tag a colour: right-click a thread, choose **Tags…**, then **Color**. Its cards on the board are tinted to match. Colours are saved per machine.

### Changed

- Clicking a card or a notification opens the thread in the main T3 Code view. The smaller window over the board, its keyboard shortcuts and the Open button are gone.

## [v0.1.17-frontend.1](https://github.com/markhaines/t3code-frontend/releases/tag/v0.1.17-frontend.1) - 2026-12-22

First release under this name.

### Added

- Kanban board, from [fingerless-527/t3code-kanban](https://github.com/fingerless-527/t3code-kanban), with full English text.
- Usage rings, coloured by what is left.
- Thread tags, with a sidebar filter.
- One-click model and effort picker, with your five most-used models at the top.
- Output speed and cache rate in the thread details card.
