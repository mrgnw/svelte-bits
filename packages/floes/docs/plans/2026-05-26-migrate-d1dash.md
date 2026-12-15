# d1dash → floes Migration Plan

> **For agentic workers:** Re-explore d1dash's current island code before executing — this plan is based on a 2026-05-26 snapshot and the repo may have moved. Use superpowers:subagent-driven-development or executing-plans. TDD where the project has tests; otherwise verify by running the app.

**Goal:** Replace d1dash's hand-rolled `src/lib/islands/` with the `@mrgnw/floes` package, keeping d1dash's nav behavior identical.

**Why d1dash first:** Its primitives are the closest match to floes' API (floes was modeled on them), so it's the lowest-risk migration and validates the package against a real consumer.

**Prerequisite (shared by all four migrations):** `@mrgnw/floes` must be installable — either published to npm, or referenced as a git dependency (`npm install github:mrgnw/floes`) / `npm link`.

## Current state (2026-05-26 snapshot)

- `src/lib/islands/IslandPill.svelte`, `IslandStack.svelte`, `NavIslands.svelte`, and a `context.svelte.ts` with `IslandRegistry` + `createIslands`/`useIslands`.
- `NavIslands.svelte` composes: a Home icon pill, a Dashboards pill+panel, a Databases pill+panel. Dashboards/Databases use the split pattern (icon → page, body → expand a list of nav-links). Uses `onNavigate` to auto-open the active section.
- Tokens: `--island-*` defined in `src/routes/+layout.svelte` `:root`, dark hardcoded (no light mode).
- `IslandStack` positions `nav` (desktop top-right → mobile bottom-right via media query).

## Mapping

| d1dash today | floes |
|---|---|
| `IslandStack position="nav"` | `<Pack position="top-right" mobilePosition="bottom-right">` |
| `IslandPill` | `FloePill` (or `FloeItem` for nav segments) |
| Dashboards/Databases split pill + nav-links panel | `<FloeItem split: href + expandable>` with a `subsection` snippet of links |
| Home icon pill | `<FloeItem href="/" >` (navigate) or a compact `FloePill` |
| `createIslands`/`useIslands` + `IslandRegistry` | `createFloes`/`useFloes` + `FloesRegistry` |
| `--island-*` tokens in +layout | import `@mrgnw/floes/tokens.css`; rename remaining `--island-*` overrides to `--floe-*` |

## Steps

1. Add the dependency; `import '@mrgnw/floes/tokens.css'` in `src/routes/+layout.svelte`; call `createFloes()` in the layout script.
2. Rewrite `NavIslands.svelte` to use `<Pack id="nav">` + a `<Floe expand="single">` containing three `FloeItem`s:
   - Home: `<FloeItem id="home" href="/" />` (navigate).
   - Dashboards: `<FloeItem id="dashboards" label="Dashboards" href="/dashboards" expandable>` with `{#snippet subsection()}` rendering the dashboard nav-links.
   - Databases: same shape for databases.
3. Reproduce the `onNavigate` auto-open behavior: on navigation, call `useFloes()`-adjacent state or drive open state via the route (floes' controller is internal to a Floe; if auto-open is needed, keep a thin local wrapper that sets initial open — or accept manual toggle). Decide during execution whether auto-open is worth a small local enhancement.
4. Delete `src/lib/islands/` (Island, IslandPill, IslandStack, context) once NavIslands compiles against floes.
5. Move the `--island-*` token block out of `+layout.svelte`; rely on `@mrgnw/floes/tokens.css` and override only the `--floe-*` values d1dash wants (it's a dark app — set the `.dark`/`:root` overrides accordingly, or add `.dark` to `<html>`).
6. Verify: run the app, confirm nav pills render top-right (desktop) / bottom-right (mobile), Dashboards/Databases expand their link lists and push siblings, the icon still links to the section page, and no overlap.

## Risks / decisions
- **Auto-open on route change** is d1dash-specific; floes doesn't expose per-item open control externally. Either drop it, or add a small `bind`/prop to `FloeItem`/`Floe` upstream in floes if multiple consumers need it (don't add speculatively).
- d1dash is dark-only; confirm the `--floe-*` dark defaults match its palette or override them.

## Verification checklist
- [ ] App builds and runs.
- [ ] Nav matches previous behavior (visual + interaction).
- [ ] `src/lib/islands/` removed; no dangling imports.
- [ ] No `--island-*` references remain (renamed to `--floe-*` or removed).
