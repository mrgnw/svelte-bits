# Using the slideshow (preview)

The slideshow is being ported from Galerina in parts ([#23](https://github.com/mrgnw/svelte-bits/issues/23)). This page covers the item type, the seven designs, the `Slideshow` container, the gallery and design controllers and their two controls.

## Imports

| Subpath | Exports |
|-|-|
| `@mrgnw/svelte-bits/slideshow` | Components `Slideshow`, `GalleryControls`, `DesignControls`; factories `createGalleryController`, `createDesignController`; attachments `galleryKeys`, `galleryPlayback`; label defaults `GALLERY_CONTROL_LABELS`, `DESIGN_CONTROL_LABELS`; `SLIDESHOW_DESIGNS`; types `SlideshowItem`, `SlideshowSource`, `SlideshowDesignProps`, `StageOptions`, `SlideshowDesign`, `GalleryController`, `GalleryControllerOptions`, `DesignController`, `DesignControllerOptions`, `DesignSelection`, `DesignRegistry`, `DesignLoader`, `DesignModule`, `DesignWeights`, `GalleryControlLabels`, `DesignControlLabels`, `SlideshowLabels`, `GalleryKeysOptions`, `GalleryKeyAction`, `GalleryExtraKeys` |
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

## Container

`Slideshow` fills its parent, which must be positioned and have a definite size. It owns one gallery controller and one design controller, shows the active design, crossfades between designs and draws the gallery controls over the photos.

```svelte
<script lang="ts">
	import { Slideshow, type SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

	const items: readonly SlideshowItem[] = [
		{ id: 'dune', src: '/photos/dune.jpg', width: 1200, height: 800, alt: 'Dune at dusk' },
		{ id: 'tide', src: '/photos/tide.jpg', width: 1200, height: 800, alt: 'Tide pools' },
	];
</script>

<div class="stage">
	<Slideshow {items} keys="stage" />
</div>

<style>
	.stage {
		position: relative;
		height: min(70svh, 40rem);
	}
</style>
```

| Prop | Default | Meaning |
|-|-|-|
| `items` | | The photos. Pass `items` or `controller`, never both and never neither; either mistake throws. |
| `controller` | | A gallery controller that owns the items, order, index and playback. |
| `designs` | own controller | A design controller. Without one the container makes its own from `design` and `shuffle`. |
| `design` | `'deck'` | Bindable. The selected design when the container owns its design controller. |
| `shuffle` | `false` | Bindable. Design shuffle when the container owns its design controller. |
| `keys` | off | `'stage'` handles keys while focus is inside the slideshow; `'document'` handles them anywhere on the page. |
| `autoplay` | `false` | Start playing. Used only with `items`. |
| `interval` | `4000` | Milliseconds between photos. Used only with `items`. |
| `resumeAfter` | `0` | Milliseconds autoplay waits after a user action before it resumes. |
| `controls` | `true` | Show the gallery controls overlay. |
| `designPicker` | `false` | Add the design picker to the overlay. |
| `labels` | English | `{ region, controls, designs }`: the region name, `GalleryControlLabels` and `DesignControlLabels` overrides. |
| `label` | | A snippet rendered inside the overlay; it receives `{ design, shuffle }`. |

Designs load on demand: the container imports each one by its own dynamic import, so a page that uses only the container downloads the shown design first. While design shuffle is on, the other designs with a positive weight preload when the browser is idle. If a design fails to load, the stage keeps the design it has; if the first one fails, the container tries the next one in the registry. During a crossfade the outgoing layer is `inert` and `aria-hidden`. The container also defines `--slideshow-ease`, `--slideshow-fade` and the `slideshow-fade` keyframes the designs use for reduced-motion fades, the photo view transitions and a focus ring for photos.

Keys: Left and Right step and wrap, Home and End jump, Space plays and pauses. Keys are ignored with Alt, Ctrl or Meta, while typing in a field or `role="textbox"`, and when another handler already called `preventDefault` (the Gallery viewer does). Space on a focused button or link keeps its own action.

## Gallery controller

```ts
import { createGalleryController } from '@mrgnw/svelte-bits/slideshow';

const gallery = createGalleryController({ items, index: 0, playing: false, interval: 4000, onchange: (index) => {} });
```

- `items` (assignable), `order` (source offsets in display order), `orderedItems`, `index` (assignable), `playing` (assignable), `interval` (assignable, positive), `shuffled`.
- `next()`, `previous()`, `first()`, `last()`, `select(index | id)`, `play()`, `pause()`, `toggle()`, `shuffleOrder(seed?)`, `restoreOrder()`.
- Navigation wraps and is a no-op on empty and single-item lists. Assigning `index` clamps it; assigning `items` keeps the numeric index in range and does not follow the old photo.
- `onchange(index)` fires once after a user change commits: keys, a click in a design, autoplay, the controls or a method call. Assigning `items` or `index`, and shuffling or restoring the order, never fire it.
- A newer selection supersedes an older one that is still loading; an assignment, a list change or unmounting the stage cancels it.
- `shuffleOrder(seed)` reorders the photos and keeps the current photo current; the same seed gives the same order. `restoreOrder()` returns to source order on the same photo.
- One stage drives a controller at a time. Controls and observers can share it.

`galleryKeys(controller, { scope })` and `galleryPlayback(controller, { resumeAfter })` are the attachments the container uses. Put them on your own stage to give a design keys or autoplay without the container. Playback ticks only while the stage is on screen and the page is visible, and stops when the element unmounts.

## Design controller

```ts
import { createDesignController } from '@mrgnw/svelte-bits/slideshow';

const design = createDesignController({ design: 'grid', shuffle: false, weights: { deck: 5, grid: 1 }, onchange: ({ design, shuffle }) => {} });
```

- `design` (assignable; shows it at once), `shown`, `displayed`, `loading`, `failed`, `shuffle` (assignable), `weights` (assignable), `designs`.
- `pick(design)` and `toggleShuffle()` are the picker's actions; they call `onchange` with the settled `{ design, shuffle }`. Assignments never call it, so a URL written from `onchange` is never written back on autoplay or incoming navigation.
- Default weights: Deck 5, Voronoi 4, Moving Grid 3, Grid, Coverflow and Slivers 1, Gallery 0. A custom map replaces them. Unknown names, negative or non-finite weights and a zero total throw.
- While shuffle is on, the controller draws a new design once per committed photo change, never the one shown when another is possible, and never one with weight 0. A weight-0 design can still be picked. Assigning `index` or `items` on the gallery controller, reordering and play or pause never draw. Turning shuffle off keeps the shown design selected.
- `seed` makes the draws repeatable.

## Gallery controls

`GalleryControls` is the overlay: Previous, Play/Pause, photo-order Shuffle, Next, a position readout and a polite live region ("Photo 2 of 12"). It needs only a gallery controller and positions itself over the nearest positioned ancestor.

| Prop | Meaning |
|-|-|
| `controller` | The gallery controller. |
| `labels` | `Partial<GalleryControlLabels>`: `previous`, `next`, `play`, `pause`, `shuffle`, `show`, `hide`, `position(index, count)`, `empty`. |
| `label` | A snippet with no arguments, rendered at the start of the overlay. |
| `reducedMotion` | Override the OS setting for the overlay's slide. |

The overlay appears on any key press, on focus, and when the mouse moves within 112 px of the stage bottom; it hides 2.5 s later unless focus is inside it. Escape hides it and moves focus out. On touch screens (`hover: none`) a toggle button shows and hides it, with `aria-expanded`. Every button is at least 44 px and keeps 4.5:1 contrast over a white photo.

## Design controls

`DesignControls` is a group of design buttons (`aria-pressed` on the shown design) and a design shuffle toggle. It needs only a design controller and touches no URL; use the controller's `onchange` for that.

| Prop | Meaning |
|-|-|
| `controller` | The design controller. |
| `labels` | `Partial<DesignControlLabels>`: `picker` (group name), `shuffle`, `designs` (button text per design). |

Photo-order shuffle and design shuffle are independent: one reorders photos, the other changes designs.

## Two compositions

A plain page passes `items` and gets the overlay; see [Container](#container).

With external controllers and the design picker, for example to keep the selection in the URL:

```svelte
<script lang="ts">
	import { untrack } from 'svelte';
	import {
		DesignControls,
		Slideshow,
		createDesignController,
		createGalleryController,
		type SlideshowItem,
	} from '@mrgnw/svelte-bits/slideshow';

	let { items }: { items: readonly SlideshowItem[] } = $props();

	const gallery = createGalleryController({ items: untrack(() => items), interval: 5000 });
	const design = createDesignController({
		design: 'grid',
		onchange: ({ design, shuffle }) => {
			const url = new URL(location.href);
			url.searchParams.set('design', design);
			url.searchParams.set('shuffle', shuffle ? '1' : '0');
			history.pushState(history.state, '', url);
		},
	});
</script>

<div class="stage">
	<Slideshow controller={gallery} designs={design} keys="stage" />
</div>
<DesignControls controller={design} />

<style>
	.stage {
		position: relative;
		height: min(75svh, 48rem);
	}
</style>
```

To show the picker inside the overlay instead, pass `designPicker` to `Slideshow`. Assign `gallery.items` when the list changes; the assignment is silent.

## Standing alone

Each design is a component that knows nothing about the others. Without the container, three small things differ: the reduced-motion fade uses keyframes the container defines, so reduced motion switches photos without a fade; Slivers and Gallery use the container's easing curve (`--slideshow-ease`) when it is set and a built-in copy of it otherwise; and no design handles keyboard navigation of the photo list itself, only focus and activation of its own buttons (plus the viewer's keys above).

## Packed check

`pnpm test:packed` packs the library, installs the tarball in a temporary Vite + Svelte app at the repo's Svelte version and at 5.29, type-checks and builds it, and fails if the bundle of any one design contains package modules outside that design's entry (each of the seven designs gets its own scenario). A designs-only consumer bundles no container, controller or loader. A container-only consumer bundles the seven designs as lazy chunks outside its entry chunk. No bundle and no tarball file may match Filmstrip, Shards or a lab path. Pass `current` or `floor` to run one.
