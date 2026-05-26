# Floes — Design Spec

- Status: draft, pending user review
- Date: 2026-05-26
- Scope: define *what we want* (needs/wants). Implementation details (package name aside, repo, build, exact prop names) are deferred.

## 1. Purpose

Floes codifies the island/archipelago floating-UI pattern as a reusable **Svelte** package, so projects stop re-deriving it by hand. It is the source of truth for the *behavior and structure* of floating capsules; an accompanying skill keeps the conceptual "why/when."

Today the pattern is hand-rolled and divergent across **four** projects (see §11). Floes converges them on shared primitives and tokens.

## 2. Vocabulary

- **Pack** — the page-level field of floating units. Owns positioning. Was "archipelago/stack."
- **Floe** — one floating unit. A **head-row of 1…N items**; each item may own one subsection. Was "island."
- **Item** — a unit inside a floe head, carrying one **affordance**.
- **Subsection** — the leaf content an item reveals when expanded (links, controls, arbitrary content).

Metaphor mirrors behavior: floes drift in a pack; expanding one shifts the others.

## 3. Anatomy & structure

- **Floe = head-row of 1…N items; each item may own exactly one subsection.**
  - 1 item → reads as a classic pill (toolbar floe, section floe).
  - N items → a segmented pill `[a][b][c]`; each segment optionally expandable. A non-expanding cluster of related items (e.g. action + picker) is just a multi-item head — this is the "compound" case, not a separate concept.
- **Fixed 2 levels.** A subsection contains leaf content only; it never contains further expandable items. (Rich HTML/markdown, inline-edit fields, and native `<details>` inside a subsection are *content*, not structure — they don't count as a third level.)
- A floe's "body" is not a separate concept — it is the union of its currently-open subsections.

## 4. Item affordances

- **navigate** — go to a page; no expansion.
- **toggle** — expand/collapse a subsection in place.
- **split** — two targets in one item: `{icon → links to the full page}` + `{label/body → toggles children}`. This is the canonical "section floe" affordance (e.g. d1dash dashboards/databases).

## 5. Behavioral model

- **Universal invariant:** *expansion pushes siblings; nothing overlaps.* Applied identically to floes-within-a-pack and subsections-within-a-floe — one vertical-reflow mechanic at both scales.
- **Expansion policy:** a per-floe property. **Default `single`** (accordion within the floe — opening one item's subsection closes its siblings). `multi` allowed (several subsections open at once; they push, never overlap). **Floes never close each other.**
- **Subsection placement:** stacked full-width **below the head**, in order. In `multi` mode, multiple open subsections stack below the head as a vertical column.
- **Dismissal:** first-class. Clicking outside an open floe collapses it (desktop), complemented by the mobile tap-to-dismiss backdrop. Both are part of the package's close story.
- **Item state:** an item may render a **loading/disabled** state during async work (spinner + disabled), then resolve. Behavioral, minimal structure.
- **Collapsed badge/count:** a collapsed floe head may carry a small badge/count indicator (e.g. unread count, status dot) for scannability without expanding.

### Multiple packs

A page may hold any number of packs (anani: auth+languages top-right/bottom-center, page-settings bottom-left).

- **Packs are independent, flat siblings.** No higher container is needed.
- **The invariant is intra-pack only.** Expansion reflow applies within a pack; packs never push each other (different screen regions).
- **One pack per anchor, per breakpoint.** Prevents collisions; the app assigns distinct anchors and the package asserts uniqueness in dev.
- **Responsive is per-pack.** Each pack maps its own desktop→mobile anchor; the app picks non-colliding mobile anchors (the package will not auto-merge packs).
- **Runtime floes target a pack by id** via the root registry (see §5 dismissal model and §8). The registry is a single root-level reactive service, so any component can address any pack regardless of DOM position.

## 6. Capabilities

**In scope**

- Runtime/dynamic floes via a context registry (a deep component can push a temporary floe into the pack).
- Mobile backdrop — transparent tap-to-dismiss; no visual dimming.
- Dismiss-on-outside-click (desktop), §5.
- Responsive auto-reposition — the pack flips its own position desktop↔mobile (e.g. top-right → bottom-center) by breakpoint.
- Position presets: top-right / bottom-right / bottom-center.
- `column-reverse` on bottom anchors so subsections grow upward; `safe-area-inset` padding.
- Self-contained light + dark theming via `--floe-*` tokens.
- Collapsed badge/count and loading/disabled item state, §5.

**Out of scope**

- **Horizontal reveal** (sideways pill→input expansion). Stays in app/auth domain (anahtar `AuthPill`).
- **Semantic tint as a feature.** Apps may override tokens to tint a floe, but Floes ships no dedicated `--floe-tint-*` status system.
- **Modals / command palettes.** These deliberately overlap and live above the pack; they are *not* floes (see §10).

## 7. Theming

Floes ships self-contained default `--floe-*` token values with a working light + dark pairing (`:root` + `.dark`), so it looks right with zero configuration in any project. Apps customize by overriding the `--floe-*` tokens. The token/CSS layer is framework-agnostic and usable without the Svelte components.

## 8. Conceptual API surface (shape, not implementation)

- `Pack` — positioning + responsive flip + registry host; holds static and dynamic floes.
- `Floe` — head-row container; carries the expansion policy (`single`/`multi`).
- `FloeItem` — one head segment; affordance navigate | toggle | split; supports loading/disabled and badge/count.
- `FloeSubsection` — the slide-down content block; accepts arbitrary content.
- `FloePill` — the visual capsule primitive (also usable standalone, e.g. a compact icon button).
- `createFloes()` / `useFloes()` — a `$state`-backed registry **class** shared via `setContext` at the root layout (not a module-level global — SSR-safe). `createFloes()` runs once in root `+layout`; `useFloes()` is `getContext` and throws if absent. The registry holds a reactive map `packId → dynamic floes`. Components push/remove runtime floes by pack id: `useFloes().push('bottom-left', floe)`.
- `Pack` registers its `id` with the registry on mount and renders its own dynamic floes; dev-asserts id uniqueness.
- Token/CSS layer — Floes design tokens (`--floe-*`), framework-agnostic.

(Exact names are illustrative; final names are an implementation decision.)

## 9. Requirements

- **Responsive:** position presets above; bottom anchors use `column-reverse`; `safe-area-inset` padding; pack may auto-reposition by breakpoint.
- **Accessibility:** items are real buttons/links; `aria-expanded` on toggles; keyboard-operable; focus remains sane across open/close; outside-click and backdrop dismissal are keyboard/escape friendly.
- **Motion:** vertical slide ~180–200ms, `cubicOut`. (Scale-in is an acceptable alternative for panels; slide is the default.)

## 10. Scope boundary

- Pack members (floes) **never overlap** — they reflow.
- **Modals, command palettes, and dropdown popovers anchored to a trigger are not floes.** They occupy a higher z-index tier, may overlap, and do not participate in the no-overlap invariant. Floes does not own them. (jobs' `CommandBar`/`ModelPicker` are examples of this separate tier.)

## 11. Existing consumers & migration

Four projects currently hand-roll the pattern. All converge on Floes; each keeps its own *domain content*.

- **d1dash** — cleanest existing primitives (`IslandPill`/`IslandStack` + a context registry). Natural API base. Adopts a real subsection component, light mode, and the backdrop.
- **jobs** — a full, separately-evolved `islands/` set (`Island`, `IslandPill`, `IslandPanel`, `IslandStack`, `islands.css`) with the richest subsection content (markdown, inline-edit, dividers, loading states, side-by-side compound items). Best reference for "what goes inside a floe." Fourth migration target.
- **anani** — best theming today (`--island-*` derived from shadcn-style tokens, real light/dark). Replaces its bespoke per-component islands; keeps domain content (languages, page-options). Migrates its existing `--island-*` tokens to `--floe-*`.
- **anahtar** — special case. `AuthPill` stays auth-domain (it owns the out-of-scope horizontal reveal and OTP/passkey flow). It only *consumes* `--floe-*` tokens (alias from its `--anahtar-pill-*` during transition); it is not a component provider.

> **Token rename note:** anani, d1dash, and jobs currently use `--island-*`. Floes standardizes on `--floe-*`; migration includes a token rename (a compatibility alias layer can ease the transition).

## 12. Skill relationship

Keep the skill, **renamed `floes`** (matching the project), as a thin conceptual companion that points at the package as the implementation, rather than restating CSS. Skill = "why/when"; package = "how."

## 13. Framework

Svelte 5 components + a framework-agnostic CSS token layer. Components lean on Svelte transitions/snippets/context; the `--floe-*` token/CSS layer works anywhere. Keeps the door open to other frameworks without committing to a multi-framework build now.

## 14. Deferred to implementation

Package name/scope, repo location, monorepo vs standalone, publishing, build tooling, exact component/prop names, registry mechanics.

## 15. Resolved decisions

1. Skill — kept, renamed `floes`, as a conceptual companion (§12).
2. Framework — Svelte 5 components + framework-agnostic CSS layer (§13).
3. Token prefix — `--floe-*` (rename from `--island-*`; alias layer eases migration) (§7, §11).
4. Multiple packs — independent, intra-pack invariant, one-per-anchor; runtime floes target a pack by id via a root context registry (§5, §8).
