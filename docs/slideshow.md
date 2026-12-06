# Using the slideshow (preview)

The slideshow is being ported from Galerina in parts ([#23](https://github.com/mrgnw/svelte-bits/issues/23)). This page covers what exists so far: the item type and the Grid, Deck, Voronoi, Moving Grid, Coverflow, Slivers and Gallery designs. Full docs, the container, controllers and controls come later.

## Imports

| Subpath | Exports |
|-|-|
| `@mrgnw/svelte-bits/slideshow` | Types: `SlideshowItem`, `SlideshowSource`, `SlideshowDesignProps`, `StageOptions` |
| `@mrgnw/svelte-bits/slideshow/designs` | `GridSlideshow`, `DeckSlideshow`, `VoronoiSlideshow`, `MotionSlideshow`, `CoverflowSlideshow`, `SliversSlideshow`, `GallerySlideshow`, the types `Drift` and `ShardTransition`, plus the same four types |

Svelte `^5.29.0` is required.

## Items

```ts
import type { SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

const items: readonly SlideshowItem[] = [
	{ id: 'dune', src: '/photos/dune.jpg', width: 1200, height: 800, alt: 'Dune at dusk' },
	{
		id: 'tide',
		src: '/photos/tide.jpg',
		srcset: '/photos/tide-800.jpg 800w, /photos/tide-1600.jpg 1600w',
		sources: [{ type: 'image/avif', srcset: '/photos/tide-800.avif 800w, /photos/tide-1600.avif 1600w' }],
		width: 1600,
		height: 1067,
		focus: [50, 30],
	},
];
```

- `id` is required and unique within the list.
- `width` and `height` are the intrinsic size, finite and positive.
- `src` is the fallback image; `srcset` adds fallback candidates; `sources` render as `<source>` elements in the order given.
- `alt` is optional. Omitted alt renders an empty `alt` attribute, so supply it where you can.
- `placeholder` is an optional CSS `background-image` value shown until the image loads.
- `focus` is `[x, y]` in percent, default `[50, 50]`, clamped to 0–100 where used.

### Duplicate ids

In development a duplicate `id` throws with the id in the message. The check reads `import.meta.env?.DEV`: Vite, SvelteKit and Vitest set it, so it runs in their dev and test modes and is off in production builds (the check function stays in the bundle but is never called). Bundlers that do not define `import.meta.env` skip the check without error. Production trusts the input.

## Grid

```svelte
<script lang="ts">
	import { GridSlideshow, type SlideshowItem } from '@mrgnw/svelte-bits/slideshow/designs';

	let { items }: { items: readonly SlideshowItem[] } = $props();
	let index = $state(0);
</script>

<div class="stage">
	<GridSlideshow {items} {index} onselect={(i) => (index = i)} />
</div>

<style>
	.stage {
		position: relative;
		height: min(70svh, 40rem);
	}
</style>
```

The selected photo fills one side of the stage; the rest tile the leftover strip. Give the parent a position and a definite size.

| Prop | Type | Notes |
|-|-|-|
| `items` | `readonly SlideshowItem[]` | Rendered in the given order. |
| `index` | `number` | Zero-based selected item. Out-of-range values are clamped for rendering; the prop is not written back. |
| `onselect` | `(index: number) => void` | Called with a valid index when a tile is clicked. Assign it to `index` to follow the selection. |
| `reducedMotion` | `boolean` | Optional. Omitted follows the operating system setting. |

Each instance scopes its view-transition names, so several can share a page. Tiles carry `data-slideshow-photo`; the selected one also carries `data-main` and `aria-current="true"`.

## Deck, Voronoi and Moving Grid

All three take the props in the Grid table above (`items`, `index`, `onselect`, optional `reducedMotion`) and add none. Mount them like Grid, in a positioned parent with a definite size.

```svelte
<script lang="ts">
	import { DeckSlideshow, type SlideshowItem } from '@mrgnw/svelte-bits/slideshow/designs';

	let { items }: { items: readonly SlideshowItem[] } = $props();
	let index = $state(0);
</script>

<div class="stage">
	<DeckSlideshow {items} {index} onselect={(i) => (index = i)} />
</div>

<style>
	.stage {
		position: relative;
		height: min(70svh, 40rem);
	}
</style>
```

Swap `DeckSlideshow` for `VoronoiSlideshow` or `MotionSlideshow`; the props are the same.

| Design | Layout | Interaction | Reduced motion |
|-|-|-|-|
| `DeckSlideshow` | The selected photo is a tilted print on top of a pile that fills the leftover strips. | Click a pile card to select it. Drag the selected card: a short or slow drag returns it, a fast throw flings it and calls `onselect` with the next index, wrapping from the last photo to `0`. | Cards sit flat, there is no flight, and a throw selects immediately. |
| `VoronoiSlideshow` | The selected photo keeps its rectangle; the other photos are convex polygons that tessellate the leftover, seeded by the index. | Click inside a polygon to select it. Only the polygon is clickable, not its bounding box. | Cells cross-fade in place instead of morphing. |
| `MotionSlideshow` | The selected photo is centred between two bands (or one band when the stage is nearly the photo's shape) of lanes drifting in alternating directions. Every other photo appears once per lane. | Click a tile to select it. The lanes pause until the move settles. | Lanes stay paused. |

- Each instance scopes its view-transition names. `MotionSlideshow` names the clicked tile and its neighbours for the move; `DeckSlideshow` and `VoronoiSlideshow` set none.
- `MotionSlideshow` repeats tiles to fill each lane. The repeats are `aria-hidden`; only one tile per photo carries `data-slideshow-photo`.
- `DeckSlideshow` clears its flight timer when it unmounts, so no selection fires after teardown.
- Reduced-motion fades use the `slideshow-fade` keyframes and `--slideshow-fade` variable that the container will define; standing alone, `DeckSlideshow` (like Grid) gets no fade. Voronoi's morph easing falls back to `cubic-bezier(0.23, 1, 0.32, 1)` when `--slideshow-ease` is not set.

## Coverflow

```svelte
<CoverflowSlideshow {items} {index} onselect={(i) => (index = i)} />
```

A strip of photos with the selected one centred and its neighbours peeking in from both sides. It scrolls along the longer axis of its stage and snaps to a photo. It takes the same props as Grid and nothing else.

- It sets its own size container, so it needs only a positioned parent with a definite size.
- Clicking a photo glides to it and emits its index. Scrolling or swiping the strip emits the photo it settles on.
- A parent `index` change scrolls the strip to that photo and is not written back through `onselect`.
- With reduced motion the strip jumps instead of gliding.
- Neighbouring slides repeat the list in both directions, so a list shorter than the visible window shows the same photo more than once. Only the centred one is `data-main`.

## Slivers

```svelte
<SliversSlideshow {items} {index} onselect={(i) => (index = i)} />
```

The selected photo fills most of the stage and the next photos are cut into strips along one edge. Hovering or focusing a strip shows more of its photo. Clicking a strip swaps it with the main photo.

| Prop | Type | Default | Notes |
|-|-|-|-|
| `drift` | `'off' \| 'sync' \| 'random'` | `'off'` | Slowly rotates the lines between strips. `'sync'` keeps the lines parallel; `'random'` moves a few at a time. `'off'` leaves them still. |
| `seed` | `number` | random per instance | Seeds the drift and the shard shapes. The same seed on the same stage size and index gives the same shapes and the same starting angles. |
| `transition` | `'morph' \| 'shards' \| 'auto'` | `'morph'` | How the main photo changes. `'morph'` slides the strips into the main photo. `'shards'` breaks the old photo into shards that give way to the new one. `'auto'` morphs when the swap came from a click and uses shards otherwise. |
| `shards` | `boolean` | `false` | Also starts the drift from random angles and assembles the strips from shards when they appear. galerina's Shards preset is `drift="random" transition="auto" shards`. Not needed for `transition="shards"`. |

`Drift` and `ShardTransition` are exported from `@mrgnw/svelte-bits/slideshow/designs`. The main photo stays covered during every swap, including interrupted ones: at most two swaps are kept, and a new swap hands over from the last.

## Gallery

```svelte
<GallerySlideshow {items} {index} onselect={(i) => (index = i)} />
```

A justified grid of tiles that opens a full-screen viewer in a native `<dialog>`. The stage scrolls vertically; give it a positioned parent with a definite size.

- Clicking a tile opens the viewer from that tile and emits its index. The tile marks the shown photo with `aria-current="true"`.
- Inside the viewer, Left and Right step through the photos and wrap at both ends. The key is consumed (`preventDefault`), so an outer key handler that honours consumed events yields. Escape and the Close button close it. A horizontal swipe also steps: a quick flick, or a slow drag past 48 px; a drag that starts on a button is ignored.
- Closing returns focus to the tile of the photo being shown and scrolls it into view. The viewer opens and closes from and to its tile unless reduced motion is on, which fades instead.
- The viewer image is named by the item's `alt`. Only when `alt` is `undefined` is it named "Photo N of M". An explicit empty `alt` keeps the image decorative. The thumbnail inside the viewer is always decorative, and the dialog is named "Photo viewer".
- The viewer follows the photo it shows, so arrow keys work even if the parent does not write `index` back. Assign `onselect` to `index` to keep them in step.

## Standing alone

Each design is a component that knows nothing about the others. Without the container (a later part), three small things differ: the reduced-motion fade uses keyframes the container defines, so reduced motion switches photos without a fade; Slivers and Gallery use the container's easing curve (`--slideshow-ease`) when it is set and a built-in copy of it otherwise; and no design handles keyboard navigation of the photo list itself, only focus and activation of its own buttons (plus the viewer's keys above).

## Packed check

`pnpm test:packed` packs the library, installs the tarball in a temporary Vite + Svelte app at the repo's Svelte version and at 5.29, type-checks and builds it, and fails if the bundle of any one design contains package modules outside that design's entry (each of the seven designs gets its own scenario). Pass `current` or `floor` to run one.
