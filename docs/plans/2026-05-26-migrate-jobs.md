# jobs → floes Migration Plan

> **For agentic workers:** Re-explore jobs' current island code before executing (2026-05-26 snapshot). Use superpowers:subagent-driven-development or executing-plans. Verify by running the app — jobs has rich interactive floaters.

**Goal:** Replace jobs' own `src/lib/components/islands/` primitives with `@mrgnw/floes`, port the app-level floaters onto floes, and keep modals/popovers as a separate (non-floe) tier.

**Prerequisite:** `@mrgnw/floes` installable (npm publish or `github:mrgnw/floes`).

## Current state (2026-05-26 snapshot)

- Own island set: `src/lib/components/islands/` — `Island.svelte`, `IslandPill.svelte`, `IslandPanel.svelte`, `IslandStack.svelte`, `islands.css` (the richest of the four projects on panel content).
- App floaters built on them: `NavIsland` (top-left nav), `JobContext` (pill → rich panel: markdown job detail, inline URL edit, links), `CvStatus` (status picker), `CvOverflow` (overflow menu with section labels + dividers + loading actions), `CvActions` (side-by-side action pill + ModelPicker — a compound row), `NewJobInput` (desktop inline / mobile FAB+popover).
- **Not floes (keep as-is):** `CommandBar` (full-screen modal command palette, own z-index tier) and `ModelPicker` (dropdown popover anchored to a trigger). These deliberately overlap and are NOT pack members.
- Tokens: `--island-*` in `src/routes/layout.css`.

## Mapping

| jobs today | floes |
|---|---|
| `islands/IslandStack` | `<Pack>` (choose position per current anchor) |
| `islands/IslandPill` | `FloePill` |
| `islands/IslandPanel` | `FloeSubsection` (slide panel; arbitrary content) |
| `NavIsland` | `<Pack><Floe>` with `FloeItem`s |
| `JobContext` pill+panel | `<FloeItem expandable>` with `{#snippet subsection()}` = existing job-detail markup (markdown render, inline edit, links all live inside the subsection unchanged) |
| `CvStatus`, `CvOverflow` | `FloeItem` (toggle) + `FloeSubsection` content (status list, dividers, section labels, loading buttons — all just subsection content) |
| `CvActions` (action + ModelPicker side-by-side) | a `<Floe>` with multiple head `FloeItem`s (the "compound" = N head items) |
| `CommandBar`, `ModelPicker` | unchanged — separate modal/popover tier, NOT floes |
| `--island-*` (layout.css) | `@mrgnw/floes/tokens.css` + rename overrides to `--floe-*` |

## Steps

1. Add dependency; `import '@mrgnw/floes/tokens.css'` in the root layout; `createFloes()` in the layout script.
2. Port `NavIsland` first (simplest) to `<Pack>` + `<Floe>` + `FloeItem`s. Verify.
3. Port `JobContext`: replace its bespoke pill+IslandPanel with `<FloeItem id="job" expandable>` and move the entire existing panel body into `{#snippet subsection()}`. The rich content (markdown, inline-edit field, links, loading "Load description"/"Rescrape" buttons) is just subsection content — keep it.
4. Port `CvStatus` and `CvOverflow` similarly (toggle item + subsection holding the status grid / dividers / actions). Preserve loading/disabled states (FloeItem supports `loading`/`disabled`; for in-subsection buttons keep their existing handling).
5. Port `CvActions` to a `<Floe>` whose head has the action item plus the model-picker control as sibling head items (compound). The ModelPicker itself stays a popover (separate tier) if it overlaps.
6. Leave `CommandBar` and `ModelPicker` untouched. Document that they are intentionally not floes (they occupy a higher z-index tier and may overlap).
7. Delete `src/lib/components/islands/` once all app floaters compile against floes.
8. Rename `--island-*` → `--floe-*` in `layout.css` (or override floes tokens to match jobs' dark palette).

## Risks / decisions
- jobs is the most content-rich consumer — the value is that floes only owns layout/expansion while jobs' existing panel content drops into `FloeSubsection` largely unchanged. Watch subsection width on mobile (jobs panels are ~320px).
- Confirm the compound `CvActions` row reads well as multiple head items vs. its current flex row.
- `tinted` pills: jobs colors pills by status. floes has no `--floe-tint-*` feature (out of scope). Reproduce via app-level token overrides or local classes on the pill content — not via the package.

## Verification checklist
- [ ] App builds and runs; CV editor + job list floaters work.
- [ ] JobContext panel (markdown, inline edit, actions) intact inside FloeSubsection.
- [ ] CommandBar/ModelPicker still overlap correctly (separate tier).
- [ ] `src/lib/components/islands/` removed; no `--island-*` left.
