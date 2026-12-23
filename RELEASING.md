# Releasing

## Version Numbers

A version is the T3 Code version plus a release number: `v0.1.17-frontend.5` is the fifth release for T3 Code v0.1.17. The number starts again at 1 when `VERSION` moves to a new T3 Code version.

## When to Release

- Changes collect under **Unreleased** in [CHANGELOG.md](./CHANGELOG.md) and go out together, about once a week. A week with no changes has no release.
- A fix for something broken goes out as soon as it is tested.
- A new T3 Code version gets its own release once the patches fit it.

## With Every Change

Add a line under **Unreleased** in the same commit, below **Added**, **Changed** or **Fixed**. Write it for someone who uses the board: what they will see, in plain words. The release notes are copied from there. Leave out changes that only affect the code.

## Publishing

You need Git, Node 26, pnpm, `gh` signed in, and about 6 GB of free disk.

```bash
./scripts/release.sh --dry-run
./scripts/release.sh
```

The script builds from a fresh copy of T3 Code and runs the board's checks and tests. If they pass, it dates the changelog entry, commits, tags, pushes and publishes the release with the build attached. The dry run stops before the commit.
