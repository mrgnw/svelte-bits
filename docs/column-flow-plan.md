# ColumnFlow build plan

Planned 2026-12-23. Nothing here is built. ColumnFlow is not in this repo yet: no existing component lays a list out in columns or moves rows between them.

ColumnFlow shows a long list as fixed-height rows that fill column 1, then column 2, and so on. Scrolling by one item moves every row up one cell, and the top row of each column goes to the bottom of the previous column. `motion` picks how it gets there: `move`, `wrap`, `shrink` or `fade`.

## Decisions for Morgan

The build uses the defaults unless Morgan says otherwise.

| # | Question | Default | Alternative |
|-|-|-|-|
| 1 | Which motion when none is set? | `shrink`, as in the approved demo | `wrap` |
| 2 | Where does scrolling stop? | As in the demo: the last item can reach the top-left cell, leaving the rest empty | Stop when the last item reaches the last cell; a list that fits does not move |
| 3 | When do arrow keys work? | Only with focus inside the list, so it can share a page with inputs or a second list | Anywhere on the page, as in the demo |
| 4 | At the first or last item, does the wheel go on to scroll the page? | Yes, like a native scroll area | No, the list always takes the wheel, as in the demo |

## Public API

New entry point `@mrgnw/svelte-bits/column-flow`. The root entry does not change.

```svelte
<script lang="ts">
	import { ColumnFlow } from '@mrgnw/svelte-bits/column-flow';

	const people = Array.from({ length: 120 }, (_, n) => ({ id: n, name: `Person ${n + 1}` }));
</script>

<div style="height: 100dvh">
	<ColumnFlow items={people} label="People" motion="wrap">
		{#snippet item(person)}
			<a href="/people/{person.id}">{person.name}</a>
		{/snippet}
	</ColumnFlow>
</div>
```

| Prop | Type | Default | Purpose |
|-|-|-|-|
| `items` | `readonly T[]`, `T extends { id: string \| number }` | required | Rows in order. Ids are unique. Same convention as TierBar and Slideshow, so there is no `key` prop. |
| `item` | `Snippet<[T, number]>` | required | Content of one row: item and its index. The component owns the `<li>`. |
| `label` | `string` | required | Accessible name of the group and the list. |
| `motion` | `ColumnFlowMotion` | `'shrink'` | Can change at any time. |
| `labels` | `{ previous: string; next: string }` | `'Previous items'`, `'Next items'` | Names of the two page buttons. |
| other attributes | `HTMLAttributes<HTMLDivElement>` | | Spread on the root before the component's own attributes. `class` merges. |

```ts
export { default as ColumnFlow } from './ColumnFlow.svelte';
export { COLUMN_FLOW_MOTIONS } from './flow.js';
export type { ColumnFlowMotion } from './flow.js';
```

`COLUMN_FLOW_MOTIONS` is `['move', 'wrap', 'shrink', 'fade'] as const`, for pickers. Motions are strings, like `SLIDESHOW_DESIGNS`. The math stays private.

Sizes are custom properties, so consumers can change them in a media query:

| Property | Default | Purpose |
|-|-|-|
| `--column-flow-row` | `56px` | Least row height. Rows stretch to fill the height. |
| `--column-flow-column` | `260px` | Least column width. Columns stretch to fill the width. |
| `--column-flow-gutter` | `24px` | Space around the list and between columns. |
| `--column-flow-paper` | `Canvas` | Background behind a row while it wraps, so crossing text stays readable. |

The parent must have a definite height. Other defaults use `:where()` so a consumer class wins.

## Files

| File | Holds |
|-|-|
| `src/lib/column-flow/flow.ts` | Pure math: types, constants, `gridSpot`, `wrapPoint`, `poses`, `windowRange`, `crossings`, `spring`, `clampStart`, `wheelItems`. No DOM. |
| `src/lib/column-flow/flow.spec.ts` | Unit tests of the above |
| `src/lib/column-flow/echoes.ts` | DOM clones for `shrink` and `fade` |
| `src/lib/column-flow/ColumnFlow.svelte` | State, markup, input, styles |
| `src/lib/column-flow/index.ts` | Exports |
| `src/tests/ColumnFlowFixture.svelte`, `src/tests/column-flow.svelte.spec.ts` | Browser tests |
| `src/routes/column-flow/+page.svelte`, `+page.server.ts` | Demo |
| `docs/column-flow.md` | Usage |
| `docs/column-flow/demo.html` | Copy of the approved demo, so the reference outlives its worktree |

Also edited: `package.json`, `scripts/packed-consumer.mjs`, `src/tests/ssr.spec.ts`, `src/tests/site-routes.spec.ts`, `src/routes/+layout.svelte`, `src/routes/+page.svelte`, `README.md`, `ROADMAP.md`.

## Scope of v1

In, ported from the demo with the same constants:

- All four motions. In `wrap`, rows keep full size and opacity 1; only the path curves. Rows that stay in their column go straight up or down.
- The critically damped spring (`SPRING` 22), interruptible at any point.
- Wheel, keyboard and touch input, settling on a whole item.
- Only the visible window is in the DOM. A row keeps its element while it moves between columns.
- In `shrink` and `fade`: the echo at the old cell, the entrance at the new one, and the second copy of a crossing row during fast scrolling.

Changed from the demo, for reuse:

| Demo | ColumnFlow | Why |
|-|-|-|
| Keys on `window` | Keys on the root | Decision 3 |
| Always cancels the wheel | Cancels only when the list can move | Decision 4 |
| Larger `deltaX` scrolls the list | Ignored | Belongs to row content |
| Captures the pointer on `pointerdown` | Captures after a 6px vertical drag | Early capture retargets the click, so a tap on a link in a row would miss it |
| Flings even if the finger stopped before lifting | No fling if the last move was over 50ms ago | Unwanted movement |
| Reduced motion fades rows for 200ms | Whole steps, no animation | Less code, no partial positions |
| CSS keyframes and class restarts | Web Animations API | No forced reflow, no global class names |

Out of v1:

- Setting or reading the scroll position (`bind:start`). Add it when an app needs back-navigation or URL sync.
- Custom motion objects, row-major layout, variable row height, right-to-left layout.
- Staying on the same item when items are inserted above. Position is an index.
- Space key, mouse dragging, a scrollbar, text announcing the visible range.
- A `<column-flow>` custom element build.

## Design

### Layout

CSS grid computes the rows and columns, and JavaScript reads them back. There is one formula, in CSS:

```css
ul {
	position: relative;
	display: grid;
	box-sizing: border-box;
	height: 100%;
	margin: 0;
	padding: var(--gutter) 0 var(--gutter) var(--gutter);
	overflow: clip;
	list-style: none;
	grid-auto-flow: column;
	grid-template-rows: repeat(auto-fill, minmax(min(var(--row), 100%), 1fr));
	grid-template-columns: repeat(auto-fill, minmax(min(var(--column) + var(--gutter), 100%), 1fr));
	grid-auto-columns: 0;
}

li {
	min-width: 0;
	min-height: 0;
	margin-inline-end: var(--gutter);
}
```

`--row`, `--column` and `--gutter` stand for the public properties with their defaults.

- Use no `column-gap`. Extra items create implicit columns, and their gaps take width from the real ones. The gutter is a margin on the row for that reason.
- Use `overflow: clip`, not `hidden`. Focus can scroll a `hidden` box and shift every row.
- Read the first track of `getComputedStyle(ul).gridTemplateColumns` and `gridTemplateRows`, then divide the padded box by it and round. Do not count the listed tracks: before hydration the list includes implicit ones. `cellW` is the column track minus the gutter.

Probed in Chromium 158 and WebKit 27.2 at six sizes from 250×200 to 1600×90: this grid gives the demo's row and column counts, and every cell is within 0.02px of the demo's position.

### Rendering

```svelte
<div role="group" aria-label={label} tabindex="0" data-moving={…}>
	<button type="button">{labels.previous}</button>
	<ul role="list" aria-label={label}>
		{#each visible as entry, n (entry.id)}
			<li aria-setsize={items.length} aria-posinset={first + n + 1} inert={…} data-wrapping={…}
				style:translate style:opacity style:clip-path style:z-index>
				{@render item(entry, first + n)}
			</li>
		{/each}
	</ul>
	<ul class="echoes" aria-hidden="true" inert></ul>
	<button type="button">{labels.next}</button>
</div>
```

- State, all `$state.raw`: `grid` (undefined until measured), `pos` (shown position), `target` (where it is going), `direction`. `visible` and each row's pose are `$derived` or computed in the markup. No `$effect`.
- Once `grid` is set, rows are absolute at the padding-box corner and get their pose from `poses(motion, index - pos, grid, near, direction)`. `near` is `Math.abs(target - pos) <= 1`.
- A `ResizeObserver` in an attachment on the `ul` sets `grid`. The attachment's cleanup cancels the animation frame and the wheel timer.
- Clamp the position where it is read, not only where it is set. `items` can shrink at any time, including to zero.

One function, `advance(next)`, changes `pos`. Order matters:

1. If focus is in a row that will leave the window, focus the root with `preventScroll`.
2. For `shrink` and `fade`, call `echo()` for each of `crossings(pos, next, target)`, while the old positions are still in the DOM.
3. Set `pos`.
4. For `shrink` and `fade`, call `flushSync()`, then give each row whose `poses()` returns two entries a synced clone at the second pose. Remove the other synced clones.

`crossings` replaces the demo's `lastFloor` and `lastCeil`: they always equal the floor and ceiling of the previous `pos`. Keep the demo's condition that a crossing counts only within 1 item of the target.

### Clones

`shrink` and `fade` show one row in two places. Clone the DOM; do not render the snippet twice, which would mount the consumer's components twice.

- Remove `id` and `name` from the clone and its descendants before inserting it. A cloned checked radio button with the same `name` would uncheck the original.
- At most 16 echoes. A new echo replaces one for the same item or the same cell. Remove each on `onfinish`.
- Animate `transform`, `opacity` and `filter` with `element.animate()`. Position uses the separate `translate` property, so they do not conflict. Copy the demo's keyframes, durations, delays and easings.
- Known limit for the docs: canvas, video and iframe content is not copied faithfully. `move` and `wrap` make no clones.

### Input

| Input | Behavior |
|-|-|
| Wheel | Ignore if `defaultPrevented`, `ctrlKey` (pinch zoom) or `Math.abs(deltaX) > Math.abs(deltaY)`. Otherwise 60px per item, at most 3 items per event, settle after 140ms idle. `preventDefault` only if `target` changed. |
| ArrowDown, ArrowUp | One item |
| PageDown, PageUp, page buttons | `rows * cols` items |
| Home, End | First item, last item |
| Touch and pen | Primary pointer only. After 6px, a mostly vertical drag is captured: 48px per item, then a fling of speed × 220ms. A mostly horizontal drag is dropped. `pointercancel` settles without a fling. |

- Ignore keys with Alt, Ctrl or Meta, when `defaultPrevented`, or from `input, textarea, select, [contenteditable]`.
- `touch-action: pan-x pinch-zoom` on the root. `pan-x` alone would block pinch zoom.
- A row with its own horizontal scroller needs the same `touch-action` on that scroller, because the browser stops looking at the nearest scroll container. Put this in the docs.
- `onwheel` as a Svelte attribute can cancel: Svelte makes only `touchstart` and `touchmove` passive.

### Accessibility

- Real `ul` and `li`, with `aria-setsize` and `aria-posinset` because only part of the list is in the DOM.
- Rows outside the window are `inert`. Tab goes through the visible rows' own controls.
- Two real page buttons, visually hidden until focused. Screen reader swipes and browse mode do not send the wheel, drag or key events above, so without them the rest of the list is unreachable. At an end, set `aria-disabled` and keep the button focusable.
- A visible `:focus-visible` outline on the root, inset so it is not clipped.
- Not verified with a screen reader. The docs say so.

### Server rendering

The server renders the first 120 items in the grid above, with no inline positions. On hydration the same markup is measured and switched to positioned rows before paint. Items past 120 need JavaScript. A screen with more than 120 cells fills up on hydration.

### Reduced motion

When `prefersReducedMotion.current` (`svelte/motion`) is true, `advance(Math.round(target))` runs directly: no spring, no clones, no partial positions. All four motions then look the same. Check it on every input and every frame, so a change mid-glide applies.

## Corrections made while building

- The echo layer is a `ul`, not a `div`: it holds cloned `li` elements, and consumer selectors such as `ul li a` still match them.

## Build steps

One commit per step, on `main`, with the attribution trailer. Do not push or deploy.

Failures that exist before this work, on `f315085` (2026-12-23). `pnpm check` has 0 errors and 1 warning. A step passes when it adds none:

- `src/tests/hydration.spec.ts`: "hydrates the server-rendered demo without mismatch and keeps menus working".
- `src/tests/spatial-image.svelte.spec.ts`: "hides the motion button under reduced motion". It fails after clearing the emulated media feature, so ColumnFlow tests should set `no-preference` explicitly instead of clearing.
- One more test failed in the full run but not when the projects ran separately. It was not identified.

1. **Math.** Copy `/Volumes/wd/paseo-worktrees/07uv9z11/alert-moth/mockups/scroll-flow-demo.html` to `docs/column-flow/demo.html`. Write `flow.ts` and `flow.spec.ts`. With 3 rows and 2 columns, test:
	- `gridSpot(3)` is column 1 row 0, `gridSpot(2)` is column 0 row 2, `gridSpot(-1)` is column 0 row -1.
	- At a whole slot, all four motions give one pose at the cell with opacity 1.
	- `wrap` at slots 2.25, 2.5 and 2.75 has opacity 1 and no clip. `wrapPoint(0)` is `0, 0`; `wrapPoint(1)` is one column left and two rows down.
	- `shrink` at slot 2.5 gives two poses when far from the target and one when near.
	- `crossings` reports each crossed step once in both directions, and nothing far from the target.
	- `spring` settles on the target without passing it from rest; `clampStart` handles 0 items; `wheelItems` handles all three `deltaMode` values and the cap.

	```sh
	pnpm test:unit --run src/lib/column-flow/flow.spec.ts
	```

	Commit: `feat(column-flow): add the layout and motion math`

2. **Component with `move` and `wrap`.** `ColumnFlow.svelte`, `index.ts`, the fixture, all input, accessibility, reduced motion and server rendering. Browser tests, at a fixed size with at least 2 columns:
	- A row that crosses columns is the same element before and after.
	- While a row crosses in `wrap`, its opacity stays 1 and its size does not change. Early in the crossing its `y` is above the top row.
	- Vertical wheel moves and is cancelled. Horizontal wheel, Ctrl+wheel and wheel up at the start are not cancelled.
	- Every key in the table works. Keys typed in an `input` inside a row do not move the list.
	- A vertical touch drag moves. A horizontal one does not. A tap on a link in a row fires its click.
	- Focus in a leaving row goes to the root. Page buttons work. No axe violations.
	- Shrinking `items` while scrolled down, and to zero, does not throw.
	- With reduced motion emulated, one key press gives a whole position in the next frame.
	- In `ssr.spec.ts`: 120 of 200 rows, `aria-setsize="200"`, no `translate`.

	```sh
	pnpm test:unit --run src/tests/column-flow.svelte.spec.ts src/tests/ssr.spec.ts && pnpm check
	```

	Commit: `feat(column-flow): add ColumnFlow with move and wrap`

3. **`shrink` and `fade`.** `echoes.ts`, steps 2 and 4 of `advance`. Tests:
	- One step leaves one echo per column boundary, and none after 600ms.
	- Twenty fast steps never exceed 16 echoes, and leave no clones at rest.
	- Clones have no `id` or `name`; a checked radio button in a crossing row stays checked.
	- The consumer's row component mounts once per row.
	- `move`, `wrap` and reduced motion create no clones.

	```sh
	pnpm test:unit --run src/tests/column-flow.svelte.spec.ts && pnpm check
	```

	Commit: `feat(column-flow): add shrink and fade`

4. **Package entry.** Add `./column-flow` to `exports` with `types` and `svelte`, like `./section-nav`. Update `description` and `keywords`. In `packed-consumer.mjs`:
	- Add a `column-flow` scenario using the example above. `allowed` is `/^column-flow\//`; `required` lists the component, `flow.js` and `echoes.js`. Include a `@ts-expect-error` for an unknown motion.
	- Exclude `column-flow/` from the `legacy-entries` scenario.
	- Render the scenario in `checkServer` and match `aria-setsize`.

	```sh
	pnpm test:packed
	```

	Commit: `feat(column-flow): export ColumnFlow from the package`

5. **Demo route.** See below. Add ColumnFlow to the sidebar and the index page, and the route to `site-routes.spec.ts` (title, description, `aria-current`).

	```sh
	pnpm test:unit --run src/tests/site-routes.spec.ts && pnpm build
	```

	Commit: `feat(demo): add the ColumnFlow page`

6. **Docs.** `docs/column-flow.md` (props, properties, input, accessibility, limits), a README section with the example, and a ROADMAP line. Delete this plan; git keeps it.

	```sh
	pnpm test; pnpm check && pnpm build
	```

	Commit: `docs(column-flow): document ColumnFlow`

## Demo route

`/column-flow`, on the existing dev port 5262.

- A box `min(70dvh, 40rem)` high with 120 invented people from the demo's name lists, plus two header rows to show mixed content. Each row has an avatar with initials, a name link and a time label.
- `--column-flow-column` is `200px`, and `140px` below 40rem. A single column has no crossings, so all four motions would look the same on a phone.
- A radio group for the motion. `?motion=wrap` selects one on load. Read it in `onMount` from `location.search`: the page is prerendered, so `page.url.searchParams` is not available on the server.
- The highlighted usage snippet and the props table, laid out like `/section-nav`.

## Review checklist

- [ ] Side by side with `docs/column-flow/demo.html?motion=…`, each motion matches at one step, a fast wheel burst, and a reversal mid-crossing.
- [ ] In `wrap`, no row shrinks or fades while crossing.
- [ ] No jump on hydration at 390, 730 and 1280px wide, in Chromium and WebKit.
- [ ] On a real phone: vertical drag scrolls, tap opens a link, pinch zooms, a horizontal scroller in a row still works.
- [ ] VoiceOver: the list reads its position and total, and the page buttons reach later items.
- [ ] Wheel at either end continues to the page.
- [ ] Two ColumnFlows on one page do not affect each other.
- [ ] Unmounting mid-glide leaves no animation frame, timer or clone.
- [ ] `rg '\$effect|\$lib|#lib' src/lib/column-flow` prints nothing.
- [ ] `esm-env` is still the only dependency, and the root entry does not import ColumnFlow.
- [ ] Every name in the demo and fixtures is invented.

## The earlier study, checked

`column-flow-reuse.md` in the alert-moth worktree was written for another app. Kept: one component over pure math, a keyed window, DOM clones for echoes, no `$effect`, no view transitions or `animate:flip`. Its frame-cost numbers were not measured again. Changed:

| Study | Here |
|-|-|
| Folder in one app | Package entry, as asked |
| Server layout from container units and `round()` | Plain `auto-fill` tracks, measured above |
| Row and column size as number props, with a matching JS formula | Custom properties, read back from CSS |
| Consumer supplies `role="listitem"`, so the total is lost | Component owns the `li`, so the total is announced |
| Motion objects | Strings, as in Slideshow |
| `key` and `start` props | `id` on items; `start` left out |
| `touch-action: pan-x` | Adds `pinch-zoom` |
| `node:assert` check file | Vitest, already used here |
