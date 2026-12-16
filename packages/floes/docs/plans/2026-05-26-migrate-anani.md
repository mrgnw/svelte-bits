# anani → floes Migration Plan

> **For agentic workers:** Re-explore anani's current components before executing (2026-05-26 snapshot). Use superpowers:subagent-driven-development or executing-plans. anani is a live app — verify by running it. Coordinate with the anahtar integration plan (anani consumes anahtar's AuthPill).

**Goal:** Replace anani's bespoke per-component islands with `@mrgnw/floes`, using multiple packs, while keeping anani's domain content (languages, page-options, auth). Migrate `--island-*` → `--floe-*` mapped onto anani's shadcn-style tokens.

**Prerequisite:** `@mrgnw/floes` installable; the anahtar integration (separate plan) should land first or in tandem since anani wraps anahtar's `AuthPill`.

## Current state (2026-05-26 snapshot)

- Bespoke islands (no shared primitives): `AuthPillWrapper.svelte` (wraps `@mrgnw/anahtar` `AuthPill`, handles CTA + export island), `DesktopIsland.svelte` (languages pill + panel), `PageOptionsIsland.svelte` (view/size/theme), `HomeContent.svelte` ("Done" pill, mobile).
- Layout-level fixed stacks in `+layout.svelte`: `.desktop-right-col` (top-right: languages + about), `.page-options-stack` (bottom-left); `AuthPillWrapper` is independently fixed (top-right desktop / bottom-center mobile).
- Tokens: `--island-*` in `app.pcss` derived from shadcn tokens (`hsl(var(--card))` etc.), real light + dark. Mid-migration from `--anahtar-pill-*`.
- Uses `MediaQuery` breakpoints store; horizontal grid `0fr→1fr` reveal for the auth CTA (this is anahtar/auth-domain — stays out of floes).

## Mapping

| anani today | floes |
|---|---|
| `.desktop-right-col` fixed stack | `<Pack id="top" position="top-right" mobilePosition="bottom-center">` |
| `.page-options-stack` fixed stack | `<Pack id="settings" position="bottom-right">` (or bottom-left preset if added) |
| `DesktopIsland` (languages) | `<Floe>` + `<FloeItem expandable>` with `{#snippet subsection()}` = `LanguagesPanel` |
| `PageOptionsIsland` | `<Floe expand="multi">` (or single) with `FloeItem`s for view/size/theme, or one toggle item + a controls subsection |
| `HomeContent` "Done" pill | a `FloeItem`/`FloePill` inside the relevant pack (fold the independent fixed element into the pack) |
| `AuthPillWrapper` (wraps anahtar AuthPill) | keep wrapping `AuthPill` (auth domain), but mount it inside `<Pack id="top">` as a floe; the horizontal CTA reveal stays in the wrapper/AuthPill, not floes |
| `--island-*` (app.pcss) | import `@mrgnw/floes/tokens.css`, then override `--floe-*` to map onto anani's shadcn tokens (see below) |

## Token strategy (anani keeps its design-system theming)

floes ships standalone `--floe-*` defaults. anani themes from shadcn tokens, so override the floes tokens to point at them, in `app.pcss`:

```css
:root {
	--floe-bg: hsl(var(--card) / 0.92);
	--floe-border: hsl(var(--border));
	--floe-fg: hsl(var(--foreground));
	--floe-muted: hsl(var(--muted-foreground));
	--floe-primary: var(--anahtar-primary);
	--floe-primary-fg: var(--anahtar-primary-fg);
}
.dark { --floe-bg: hsl(var(--card) / 0.9); }
```

This preserves anani's automatic light/dark + brand color while adopting floes structure.

## Steps

1. Add dependency; `import '@mrgnw/floes/tokens.css'` and the `--floe-*` overrides above in `app.pcss`; `createFloes()` in `+layout.svelte`.
2. Replace `.desktop-right-col` markup with `<Pack id="top" position="top-right" mobilePosition="bottom-center">` containing the auth floe + a languages `<Floe>`. Keep `AuthPillWrapper` as the auth content (it still wraps anahtar's AuthPill).
3. Replace `.page-options-stack` with `<Pack id="settings" position="bottom-right">` containing a page-options `<Floe>`. (If anani specifically needs bottom-LEFT, propose adding a `bottom-left` preset to floes — only if genuinely needed.)
4. Convert `DesktopIsland` → a `<Floe>`/`FloeItem` rendering `LanguagesPanel` as the subsection. Convert `PageOptionsIsland` → a `<Floe>`.
5. Fold the mobile "Done" pill from `HomeContent` into the appropriate pack rather than an independent `position: fixed`.
6. Remove the bespoke `.island-*`/`--island-*` CSS now superseded by floes + the `--floe-*` overrides.
7. Verify desktop (top-right auth+languages, bottom-right settings) and mobile (auth → bottom-center, settings positioning), light/dark, and that expanding pushes siblings within each pack and packs don't collide.

## Risks / decisions
- **Auth horizontal reveal** (CTA pill → email input) is out of floes scope — it stays in `AuthPillWrapper`/anahtar. The auth element lives *inside* a Pack but manages its own internal horizontal expansion.
- **One pack per anchor:** ensure auth and languages share the top pack (stacked) rather than colliding; settings gets its own anchor. On mobile, confirm auth (bottom-center) and settings don't overlap — pick non-colliding mobile anchors.
- **bottom-left**: anani's page-options is bottom-left today; floes presets are top-right/bottom-right/bottom-center. Either move it to bottom-right or add a `bottom-left` preset upstream (decide at execution).

## Verification checklist
- [ ] App builds and runs; auth, languages, page-options all work.
- [ ] Multiple packs render at distinct anchors, no collision desktop or mobile.
- [ ] Light/dark theming preserved via `--floe-*` overrides.
- [ ] anahtar AuthPill still functions (OTP/passkey/horizontal reveal) inside its pack.
- [ ] No bespoke island CSS / `--island-*` left.
