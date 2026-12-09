# Releasing

The owner publishes `@mrgnw/svelte-bits` to npm by hand from their own machine. There is no CI release workflow and no provenance: the project uses no hosted CI, so evidence for a release is the local run of `scripts/release.mjs`.

## Release

Run these from the main checkout on `main`, after the changes to release have been merged and pulled.

```sh
git switch main
git pull --ff-only
npm login
```

Rehearse. This runs every guard and check and stops before publishing.

```sh
pnpm release:dry
```

Publish. It asks you to type the version, then publishes and tags locally.

```sh
pnpm release
```

Push the tag it prints (the script never pushes):

```sh
git push origin v0.1.0
```

## What `pnpm release` checks

It refuses to run, and lists every problem at once, unless:

- the branch is `main`
- the working tree is clean
- `main` equals `origin/main`
- the tag `v<version>` does not exist
- `npm whoami` succeeds (run `npm login` otherwise)
- `npm view @mrgnw/svelte-bits@<version>` finds nothing (the version is unpublished)

Then it runs, in order, and stops at the first failure:

1. `pnpm run check`
2. `pnpm run build` (packages `dist/` with `svelte-package` and runs publint)
3. `pnpm run test:packed` (packs the tarball and builds consumers on Svelte 5.29 and the installed Svelte)
4. `pnpm exec vitest run --project server --no-file-parallelism` (Node tests, including the release guards). The files run one at a time: `hydration.spec.ts` and `slideshow-page.spec.ts` each start a Vite dev server on the same dependency cache, and in parallel they fail with `ERR_OUTDATED_OPTIMIZED_DEP` right after a build.
5. `npm pack --dry-run`, which prints the file list. It should list only `package.json`, `README.md`, `LICENSE` and `dist/`, with no tests, fixtures, captures or lab files.

`pnpm release:dry` stops here. `pnpm release` goes on to `pnpm publish --access public` (pnpm's `prepack` rebuilds `dist/` and runs publint again), then `git tag v<version>`.

The script has no flag that skips a guard.

## Bump the version

Edit `version` in `package.json` on a branch, merge it, and release from `main`. The package follows semver; while the major version is `0`, a minor bump may break the API.

```sh
git switch -c chore/release-0.1.1
npm version 0.1.1 --no-git-tag-version
```

`npm version` only edits `package.json` here; it does not tag. The script tags after publishing.

## Browser tests are not part of the script

The browser project (`pnpm test` runs it in headless Chromium) is run locally before a release, but `pnpm release` does not run it: Chromium's headless shell can hang on the maintainer's Mac, and a release should not stall on it. Run `pnpm test` yourself first. For the visual project, see [Where it runs](slideshow-visual-testing.md#where-it-runs): it uses Playwright's full Chromium (`pnpm exec playwright install chromium`).

## After the first release (0.1.0)

- [x] `npm view @mrgnw/svelte-bits version` prints `0.1.0`.
- [x] Push the tag: `git push origin v0.1.0`.
- [x] README: replace the "This project is not published to npm yet..." paragraph and the clone-and-`prepack` steps under `## Install` with:

  ```sh
  pnpm add @mrgnw/svelte-bits
  ```

  and keep a line that links [docs/usage.md](usage.md) and names the subpath imports `@mrgnw/svelte-bits/section-nav`, `@mrgnw/svelte-bits/slideshow` and `@mrgnw/svelte-bits/slideshow/designs`. The README's demo Install section (`id: 'install'` in its code sample) is unrelated.
- [x] `docs/slideshow.md` line 15: change "Version 0.0.1 is a preview ... pin the checkout or tarball version" to describe the npm version (for example "0.x is a preview; pin the version").
- [x] `ROADMAP.md`: tick "Publish to npm" under the slideshow port and the npm line near the top.
- [x] Close #14.

## Renaming the package later

Issue [#18](https://github.com/mrgnw/svelte-bits/issues/18) tracks a better name. A rename means publishing a new package under the new name and running `npm deprecate @mrgnw/svelte-bits "Renamed to <new name>"` on the old one.
