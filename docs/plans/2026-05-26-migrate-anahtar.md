# anahtar → floes Integration Plan

> **For agentic workers:** Re-explore anahtar's current `AuthPill` before executing (2026-05-26 snapshot). This is an *integration* (token alignment), not a component rewrite. Verify by running anahtar's demo and by checking AuthPill renders consistently inside a floes `Pack` in a consuming app (anani).

**Goal:** Make anahtar's `AuthPill` visually consistent with floes by consuming `--floe-*` tokens, **without** turning anahtar into a floes component provider. anahtar keeps its auth-domain behavior (horizontal reveal, OTP, passkey flow), which is explicitly out of floes scope.

**Prerequisite:** `@mrgnw/floes` token contract (`--floe-*` names) is stable. anahtar does NOT need to depend on the floes package at runtime — it only needs to read the shared token names (with fallbacks).

## Current state (2026-05-26 snapshot)

- `@mrgnw/anahtar` is a published package providing `AuthPill.svelte` (+ `AuthFlow`, `OtpInput`, `PasskeyPrompt`). Consumed by anani.
- `AuthPill` styles itself with `--anahtar-pill-*` tokens (inline `<style>`, with hardcoded fallbacks), NOT `--island-*`/`--floe-*`.
- It owns the horizontal `0fr→1fr` reveal (pill → email input) and the OTP/passkey step machine — these stay in anahtar.

## Approach: token aliasing

anahtar should read floes tokens with its existing tokens (and hardcoded values) as fallbacks, so it looks native inside a floes `Pack` when the consuming app defines `--floe-*`, but still works standalone.

In `AuthPill.svelte` styles, change the pill capsule/panels to:
```css
background: var(--floe-bg, var(--anahtar-pill-bg, rgba(255,255,255,0.92)));
border: 1px solid var(--floe-border, var(--anahtar-pill-border, rgba(0,0,0,0.08)));
color: var(--floe-fg, var(--anahtar-pill-fg, #1f2430));
box-shadow: var(--floe-shadow, var(--anahtar-pill-shadow, 0 2px 12px rgba(0,0,0,0.08)));
border-radius: var(--floe-radius-pill, 9999px);
/* primary/error etc. similarly: --floe-primary first, then --anahtar-* fallback */
```

This is a three-tier fallback: floes token → anahtar token → hardcoded literal. No behavior change; pure styling alignment.

## Steps

1. In anahtar, update `AuthPill.svelte` (and `PasskeyPrompt`/`OtpInput` as needed) to read `--floe-*` first with `--anahtar-pill-*` and literals as fallbacks.
2. Keep the horizontal reveal and OTP/passkey logic exactly as-is.
3. Confirm AuthPill still renders correctly standalone (no `--floe-*` defined → falls back to anahtar tokens/literals).
4. Confirm AuthPill renders consistently when dropped into a floes `Pack` in anani (where `--floe-*` is defined) — same surface, border, shadow, radius as sibling floes.
5. Publish a new anahtar version; bump anani's anahtar dependency.

## Risks / decisions
- **Do not** move `AuthPill` into floes or rebuild it from `FloePill` — its multi-step morphing pill + horizontal reveal is auth-specific and out of floes scope. Integration is token-only.
- Watch the `isolation: isolate` / opaque-surface behavior anahtar uses so OTP digits don't show page content through a semi-transparent pill — the `--floe-bg` default is ~0.9 alpha; anani forces an opaque surface for the auth pill. Preserve that override.
- Versioning: this is a visual change to a published package — bump appropriately and coordinate anani's upgrade.

## Verification checklist
- [ ] AuthPill standalone (anahtar demo) unchanged in behavior and acceptable in appearance (fallbacks work).
- [ ] AuthPill inside anani's floes Pack matches sibling floes (bg/border/shadow/radius).
- [ ] OTP/passkey/horizontal-reveal flows still work.
- [ ] New anahtar version published; anani bumped.
