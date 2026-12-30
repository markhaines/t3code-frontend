# Mods

Extra T3 frontend mods, layered on the Kanban patch. One patch per mod,
named `<t3 tag>-<order>-<name>.patch`; `scripts/build-from-source.sh <tag>` applies
every patch for that tag in filename order.

After `t3 update`: copy each patch, and `patches/t3code-<tag>-sidebar.patch`, to the new tag name, build, and fix or drop any that fail.

| Mod | Source | Notes |
|---|---|---|
| `10-usage-rings` | [jcklpe/usage-rings-t3-plugin](https://github.com/jcklpe/usage-rings-t3-plugin) | MIT, see [LICENSE-usage-rings](LICENSE-usage-rings). Usage rings in the sidebar utility bar. Adapted to v0.1.17, rebased onto the Kanban button. |
| `20-usage-rings-colour` | ours | Colours each ring half by what is left: green, amber at 20%, red at 10% (T3's own `limitTone` thresholds). Needs `10-usage-rings`. |
| `30-recent-models` | [nihar5hah/t3swap](https://github.com/nihar5hah/t3swap) | MIT, see [LICENSE-t3swap](LICENSE-t3swap). Your five most-used models of the last 14 days lead the model picker's Favorites tab. |
| `40-speed-and-cache` | [nihar5hah/t3swap](https://github.com/nihar5hah/t3swap) | MIT, as above. Output tokens per second and cache rate in the thread details card. |
| `50-thread-tags` | [Guria/t3code](https://github.com/Guria/t3code) | MIT, see [LICENSE-t3code-forks](LICENSE-t3code-forks). Tags on threads, stored by the T3 server, and a tag filter shared by the sidebar and the board. Choosing tag colours is ours; they are saved per machine. The Kanban overlay needs this mod. A saved sidebar row layout keeps tags hidden until you place them in Settings. |
| `60-one-click-picker` | [0xVirlx/t3code-one-click-picker](https://github.com/0xVirlx/t3code-one-click-picker), from [Deepusleepy/t3code](https://github.com/Deepusleepy/t3code) | MIT, as above. Effort bars on each model row and sliders for effort and permissions. The Kanban overlay's model picker needs this mod. |
| `70-settle-button` | ours | A Settle button in the thread title bar, and settling a thread opened from the board returns there. The button and its logic are in the Kanban overlay. |
| `80-theme-button` | ours | A button next to Settings that switches between light and dark mode, using T3's own appearance setting. |
| `90-sidebar-48h` | ours | The 48h switch beside Kanban hides old, read completions in the sidebar. It defaults to on and remembers the choice on each device. The filter leaves search, Kanban, snoozing and settlement alone. |

All of these are adapted to v0.1.18 and to each other, so a patch may not apply without the ones before it.
