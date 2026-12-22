# Mods

Mark's own T3 frontend mods, layered on the Kanban patch. One patch per mod,
named `<t3 tag>-<order>-<name>.patch`; `scripts/build-from-source.sh <tag>` applies
every patch for that tag in filename order.

After `t3 update`: copy each patch to the new tag name, build, and fix or drop any that fail.

| Mod | Source | Notes |
|---|---|---|
| `10-usage-rings` | [jcklpe/usage-rings-t3-plugin](https://github.com/jcklpe/usage-rings-t3-plugin) | Usage rings in the sidebar utility bar. Adapted to v0.1.17, rebased onto the Kanban button. |
