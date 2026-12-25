# Using Slideshow

Slideshow shows an ordered set of photos in seven interchangeable designs. The container supplies photo navigation and playback controls. Use a standalone design when you only need one layout. [Open the slideshow demo](https://svelte-bits.xces.workers.dev/slideshow).

## Demo pages

The [demo index](https://svelte-bits.xces.workers.dev/slideshow) links one page per design and per control. Each design page shows that design alone, its props and a snippet to copy.

- [Deck](https://svelte-bits.xces.workers.dev/slideshow/deck)
- [Voronoi](https://svelte-bits.xces.workers.dev/slideshow/voronoi)
- [Moving Grid](https://svelte-bits.xces.workers.dev/slideshow/motion)
- [Grid](https://svelte-bits.xces.workers.dev/slideshow/grid)
- [Coverflow](https://svelte-bits.xces.workers.dev/slideshow/coverflow)
- [Slivers, with drift, transition and seed switches](https://svelte-bits.xces.workers.dev/slideshow/slivers)
- [Gallery](https://svelte-bits.xces.workers.dev/slideshow/gallery)
- [Design selector: `DesignControls` driving a stage](https://svelte-bits.xces.workers.dev/slideshow/design-controls)
- [Gallery controls: `GalleryControls` with one design](https://svelte-bits.xces.workers.dev/slideshow/gallery-controls)
- [Container: the full `Slideshow` with the overlay and picker](https://svelte-bits.xces.workers.dev/slideshow/container)

## Install and import

[Install the package from npm](../README.md#install). Svelte `^5.29.0` is required because the slideshow uses [attachments](https://svelte.dev/docs/svelte/@attach), introduced in 5.29.

```ts
import { TierBar } from '@mrgnw/svelte-bits';
import { Slideshow } from '@mrgnw/svelte-bits/slideshow';
import { DeckSlideshow } from '@mrgnw/svelte-bits/slideshow/designs';
```

The root and slideshow subpaths have separate entry points. SectionNav also keeps its existing dedicated entry point. Versions `0.x` on npm are a preview and the API can change before a stable release. Use the documented exports and pin the version.

### Exports

| Package path | Exports |
|-|-|
| `@mrgnw/svelte-bits` | `TierBar`, `SpatialImage`, and their types. |
| `@mrgnw/svelte-bits/section-nav` | Default `SectionNav` and type `Section`. |
| `@mrgnw/svelte-bits/slideshow` | `Slideshow`, `GalleryControls`, `DesignControls`, `createGalleryController`, `createDesignController`, `galleryKeys`, `galleryPlayback`, `SLIDESHOW_DESIGNS`, `GALLERY_CONTROL_LABELS`, `DESIGN_CONTROL_LABELS`. |
| Slideshow types | `SlideshowItem`, `SlideshowSource`, `SlideshowDesignProps`, `StageOptions`, `SlideshowDesign`, `GalleryController`, `GalleryControllerOptions`, `DesignController`, `DesignControllerOptions`, `DesignSelection`, `DesignRegistry`, `DesignLoader`, `DesignModule`, `DesignWeights`, `GalleryControlLabels`, `DesignControlLabels`, `SlideshowLabels`, `GalleryKeysOptions`, `GalleryKeyAction`, `GalleryExtraKeys`. |
| `@mrgnw/svelte-bits/slideshow/designs` | The seven components in [Standalone designs](#standalone-designs). Types `SlideshowItem`, `SlideshowSource`, `SlideshowDesignProps`, `StageOptions`, `Drift`, `ShardTransition`. |

Each path declares a `types` entry for TypeScript and a `svelte` entry for a Svelte-aware bundler.

## Items

| Field | Type | Purpose |
|-|-|-|
| `id` | `string` | Stable and unique within the list. |
| `src` | `string` | Fallback image URL. |
| `width`, `height` | `number` | Finite positive intrinsic dimensions in pixels. |
| `alt` | optional `string` | Describe the image when it conveys content. Use `''` for a decorative image. Omitted alt gives the Gallery viewer a “Photo N of M” fallback. Other images use an empty alt when omitted. |
| `srcset` | optional `string` | Responsive candidates on the fallback image. |
| `sources` | optional `readonly SlideshowSource[]` | Ordered picture sources. Each has a required `srcset` and optional MIME `type`. Put the preferred source first. |
| `placeholder` | optional `string` | CSS background-image value displayed while the image loads. |
| `focus` | optional `readonly [number, number]` | The crop focus in percent, default `[50, 50]`. Each coordinate is clamped to 0–100 where used. |

A duplicate ID throws with the ID in the message at list ingestion and when rendering a direct design, in development only. The guard reads `DEV` from [`esm-env`](https://github.com/benmccann/esm-env), the flag Svelte itself uses. Bundlers resolve it through the `development` and `production` export conditions: Vite sets `development` for `vite dev` and `production` for `vite build`, so the check and its error string are removed from production bundles. Without a bundler (plain Node, SSR run directly), `DEV` is true when `NODE_ENV` is set to anything except `production`, and false when it is unset. Vitest sets `NODE_ENV=test`, so tests throw. Production builds skip the check, so ensure IDs are unique at the source.

## Container

Give `Slideshow` a positioned parent with a definite width and height. It fills that stage, attaches playback, and overlays gallery controls by default. Set `designPicker` to add design controls to that overlay.

| Prop | Type / default | Purpose |
|-|-|-|
| `items` | `readonly SlideshowItem[]` | Supply exactly one of `items` and `controller`. With `items`, the container creates the gallery controller. |
| `controller` | `GalleryController` | Supplied gallery controller owns the items, order, index and playback. |
| `designs` | `DesignController<string>` / internal | Supply a design controller to share layout state and actions. |
| `design` | `SlideshowDesign` / `'deck'` | Bindable starting or selected design for an internal controller. |
| `shuffle` | `boolean` / `false` | Bindable design shuffle for an internal controller. |
| `keys` | `'stage' \| 'document'` / off | Scope photo navigation to stage focus or opt into page-wide handling. |
| `autoplay` | `boolean` / `false` | Initial playing state for the internal gallery controller. |
| `interval` | `number` / `4000` | Milliseconds between photos for the internal gallery controller. |
| `resumeAfter` | `number` / `0` | Additional autoplay hold in milliseconds after manual navigation. |
| `controls` | `boolean` / `true` | Enable the gallery overlay. |
| `designPicker` | `boolean` / `false` | Include the design controls when the gallery overlay is enabled. |
| `labels` | `SlideshowLabels` / English | Override the region name and the two controls using `region`, `controls` and `designs`. |
| `label` | `Snippet<[DesignSelection<string>]>` | Add content to the overlay. Receives the requested `{ design, shuffle }`. |

During shuffle crossfades, the outgoing layer is inert and hidden from assistive technology. If a design fails to load, the stage keeps its current design or tries the next candidate if this was the first load. The container uses the operating system's reduced-motion preference. It defines `--slideshow-ease`, `--slideshow-fade`, the `slideshow-fade` keyframes, view-transition styles and a focus ring for design tiles. For a standalone stage, supply the matching easing variable or fade keyframes on the page if you want those styles.

### Keyboard and playback

Left and Right step and wrap. Home and End jump to the first and last photos. Space toggles playback once per press. The key handler ignores Alt, Ctrl and Meta combinations, consumed events, fields, editable content and elements with `role="textbox"`. Space keeps its native action on buttons, links and summaries. The Gallery viewer handles its own Left and Right keys and consumes them. Use stage scope when several slideshows share a page. The GalleryControls reveal listener runs on the window independently of the navigation scope.

Use `galleryKeys(controller, { scope, extraKeys })` and `galleryPlayback(controller, { resumeAfter })` as attachments on a custom stage. Key scope defaults to `'stage'`. The optional `extraKeys` callback can provide a key-to-`'next'` or `'previous'` map. Playback advances only with at least two photos, while playing, and while the stage intersects the viewport and the document is visible. Manual navigation restarts or delays the timer. Pause and unmount clear the timer. Mount one stage driver per gallery controller. Custom controls and observers can share it.

## Gallery controller

Create it with `createGalleryController({ items, index, playing, interval, onchange })`. Every option is optional. Defaults are an empty list, index 0, paused, and a 4,000 ms interval.

| Member | Type / behavior |
|-|-|
| `items` | Writable source list. Assign an immutable snapshot to replace it. The ordered index stays in range by numeric position. |
| `order`, `orderedItems` | Readonly display order. `order[i]` is the source offset of `orderedItems[i]`. |
| `index` | Writable zero-based display index. Direct writes truncate and clamp. |
| `shuffled` | Readonly boolean for photo-order shuffle. |
| `playing`, `interval` | Writable playback state and positive finite interval in milliseconds. |
| `onchange` | Writable `(index: number) => void` callback, or `undefined`. |
| `next()`, `previous()`, `first()`, `last()` | Navigate in display order. |
| `select(indexOrId)` | Navigate by numeric display index or item ID. Numeric navigation wraps. An unknown ID throws. |
| `play()`, `pause()`, `toggle()` | Set or toggle playback. |
| `shuffleOrder(seed?)`, `restoreOrder()` | Reorder the photos or restore source order while keeping the current photo. Pass a numeric seed for repeatable shuffle. |

`onchange` fires once when a different index commits through a design click, navigation method, key, autoplay or control. Initialization, direct writes, clamping, shuffle and restore are silent. A newer request can supersede a pending decode. Replacing the list, assigning the index, reordering or unmounting cancels pending navigation. Empty and single-item lists have no index changes through normal navigation.

## Design controller

Create it with `createDesignController({ design, shuffle, weights, seed, designs, onchange })`. Every option is optional. The built-in registry starts at Deck with shuffle off. Use a numeric `seed` for repeatable draws.

| Member | Type / behavior |
|-|-|
| `designs` | Readonly design names in registry order. |
| `design` | Writable selected design. Assignment requests it immediately and keeps the shuffle setting. |
| `shown` | Readonly requested design, used by the picker. |
| `displayed` | Readonly loaded design, or `undefined` before a successful load. |
| `loading`, `failed` | Readonly pending and failed design names, or `undefined`. |
| `shuffle` | Writable boolean. Turning it on keeps the current view. Turning it off keeps the shown design selected. |
| `weights` | Writable `DesignWeights`. Assign a new map to replace the weights. |
| `pick(design)` | Select a design and call the factory's `onchange`. |
| `toggleShuffle()` | Toggle design shuffle and call the factory's `onchange`. |
| `drawNext()` | Draw and request a weighted design. Returns its name. |

The optional registry maps names to async `DesignLoader` functions. Each returns a `DesignModule` with a default component accepting `SlideshowDesignProps` and optional `viewTransitions` and `keys`. A custom registry uses its first name as the initial design unless you supply one.

The design `onchange` receives `{ design, shuffle }` after `pick` or `toggleShuffle` updates selection state. The callback can precede the lazy load. Draws and parent assignments are silent. Use the callback to persist picker changes and apply incoming state by property assignment.

In a container, design shuffle draws once per committed photo navigation. Parent index or list writes, reorders and playback toggles do not draw. A draw excludes the current design when another eligible one exists. The default weights are Deck 5, Voronoi 4, Moving Grid 3, Grid, Coverflow and Slivers 1, and Gallery 0. A custom map replaces these defaults. Missing entries act like zero. A zero-weight design stays manually selectable and is excluded from draws and idle preload. Unknown names, negative or non-finite weights and non-positive or non-finite totals throw.

Photo-order shuffle changes the order of photos. Design shuffle changes which layout presents them.

## Controls

| Component | Prop | Type / purpose |
|-|-|-|
| `GalleryControls` | `controller` | Required `GalleryController`. |
| | `labels` | `Partial<GalleryControlLabels>`. Override `previous`, `next`, `play`, `pause`, `shuffle`, `show`, `hide`, `position(index, count)` and `empty`. The position callback receives a zero-based index and the item count. |
| | `label` | A `Snippet` with no arguments. Close over controller state for custom overlay content. |
| | `reducedMotion` | Optional boolean overriding the system setting for overlay motion. |
| `DesignControls` | `controller` | Required `DesignController<string>`. |
| | `labels` | `Partial<DesignControlLabels>`. Override the `picker` group name, the `shuffle` name and button text in a `designs` map. |

The gallery overlay uses its immediate parent for the mouse reveal area and positions itself over the nearest positioned ancestor. Moving the mouse within 112 px of the stage bottom, pressing a key or focusing a control reveals it. It hides after 2.5 seconds of inactivity unless focus is inside. Escape hides it and moves focus out. Devices reporting `hover: none` get a show/hide button with `aria-expanded`. The position is announced by a polite live region. Playback and shuffle expose their toggle state with `aria-pressed`.

The picker is a named group of native buttons. The button for the requested design and the design shuffle toggle expose their state with `aria-pressed`. Both controls use English defaults and take typed partial overrides. Tile, strip and viewer strings belong to the designs and currently have fixed names.

## Standalone designs

All seven take the same base props. Put the component in a positioned parent with a definite width and height so it can measure the stage. Own the index in the parent and update it from `onselect`. Standalone layouts handle their own button activation and gestures. Add the gallery attachments if you need stage-wide navigation or autoplay.

| Prop | Type | Purpose |
|-|-|-|
| `items` | `readonly SlideshowItem[]` | Already ordered photos. An empty list draws no photos. |
| `index` | `number` | Selected index. Out-of-range values clamp for rendering without a write-back. |
| `onselect` | `(index: number) => void` | Receives a valid zero-based index after a design interaction. |
| `reducedMotion` | optional `boolean` | Override the system preference. |
| `paused` | optional `boolean` | Hold continuous motion still: the Moving Grid lanes and the Slivers drift. The container sets it once playback has run and is then paused. |

| Component / key | Layout and interaction | Reduced motion |
|-|-|-|
| `DeckSlideshow` / `deck` | A tilted print above a pile. Click another card or fling the selected card to advance. Focus follows the new main photo when it was on the old one, and the click that ends a fling is ignored. Tab order follows the order the cards were first dealt, not their stacking. | Cards lie flat and fling selection happens immediately. |
| `VoronoiSlideshow` / `voronoi` | A rectangular main photo with polygon neighbours. Click inside a polygon to select it. | Cells fade in place instead of morphing. |
| `MotionSlideshow` / `motion` | A main photo between bands of drifting tiles. Click a tile to promote it. Tab reaches each photo in the lanes once, up to 24 around the main one, and brings its tile into view. Repeated lane tiles are hidden from assistive technology. | The lanes stay still. |
| `GridSlideshow` / `grid` | A main photo beside a tiled strip. Grid makes the document view-transition overlay pointer-transparent so clicks can reach the tiles during a transition. | Deck and Grid use the container's shared fade styling. Standalone stages without those keyframes swap immediately. |
| `CoverflowSlideshow` / `coverflow` | A centred photo with peeking neighbours. Click, scroll or swipe to change the centre along the longer stage axis. On a tall stage inside a scrolling page, the strip runs sideways instead, so vertical scrolling stays with the page. The strip supplies its own size query container. | The strip jumps to the selection. |
| `SliversSlideshow` / `slivers` | Edge strips expand as you hover or focus them. Pick a strip to promote it. | Drift and geometry motion stop. Swaps use opacity. |
| `GallerySlideshow` / `gallery` | A scrolling justified grid with a native dialog viewer. Left and Right wrap in the viewer. Swipe also steps. Escape or Close returns focus to the shown tile. Keep the parent's index in sync from `onselect`. | The viewer fades in and out instead of moving from and to the tile. |

Grid and Moving Grid morph through a view transition. The container starts one for you. Standing alone, start it from `onselect`, with `tick` from `svelte` and `prefersReducedMotion` from `svelte/motion`:

```ts
function select(next: number) {
	if (!document.startViewTransition || prefersReducedMotion.current) {
		index = next;
		return;
	}
	document.startViewTransition(async () => {
		index = next;
		await tick();
	});
}
```

Slivers adds these props. The other six use the base props only.

| Prop | Type / default | Purpose |
|-|-|-|
| `drift` | `Drift` / `'off'` | Use `'sync'` for parallel rotation or `'random'` to rotate strips independently. |
| `seed` | `number` / random per instance | Set a repeatable starting arrangement and shard geometry. |
| `transition` | `ShardTransition` / `'morph'` | `'morph'` moves strips. `'shards'` breaks the previous photo into pieces. `'auto'` morphs on clicks and uses shards for other selections. |
| `shards` | `boolean` / `false` | Start with random drift angles and assemble the strips from pieces. |

The package catalog has seven designs. Filmstrip and the separate Shards preset remain experiments outside the package.

## Plain page

Use `items` to let the stage own playback and selection. The example uses the demo assets. Copy [the demo images](../static/slideshow) into your app's public directory or update the URLs to your own images.

```svelte
<script lang="ts">
	import { Slideshow, type SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

	const items: readonly SlideshowItem[] = [
		{ id: 'glacier', src: '/slideshow/glacier.webp', width: 1600, height: 1429, alt: 'A snow-covered peak above a glacier' },
		{ id: 'palms', src: '/slideshow/palms.webp', width: 1600, height: 1000, alt: 'Palm trees against a sunset sky' }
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

## Shared controllers and picker

Share the gallery controller with custom UI and supply a design controller for layout state. Enable the overlay picker or place a standalone `DesignControls` beside the stage.

```svelte
<script lang="ts">
	import {
		Slideshow,
		createDesignController,
		createGalleryController,
		type SlideshowItem,
		type SlideshowLabels
	} from '@mrgnw/svelte-bits/slideshow';

	const items: readonly SlideshowItem[] = [
		{ id: 'glacier', src: '/slideshow/glacier.webp', width: 1600, height: 1429, alt: 'A snow-covered peak above a glacier' },
		{ id: 'palms', src: '/slideshow/palms.webp', width: 1600, height: 1000, alt: 'Palm trees against a sunset sky' }
	];
	const gallery = createGalleryController({ items, interval: 5000 });
	const designs = createDesignController({ design: 'grid' });
	const labels: SlideshowLabels = {
		region: 'Travel photos',
		designs: { picker: 'Photo layout' }
	};
</script>

<div class="stage">
	<Slideshow controller={gallery} {designs} {labels} keys="stage" designPicker />
</div>

<button type="button" onclick={gallery.next}>Advance to the next photo</button>
<p>Selected layout: {designs.shown}</p>

<style>
	.stage {
		position: relative;
		height: min(70svh, 40rem);
	}
</style>
```

## Bundle size and code splitting

The container loads designs with dynamic imports. Enabling design shuffle schedules positive-weight designs for idle preload. A named direct design import bundles only that design and its shared helpers.

One run of the packed check measured these minified JavaScript sizes in bytes (raw / gzip). The entry figures include the example and any Svelte runtime code bundled into that chunk. CSS, source maps and images are excluded. Generated names can vary with the temporary consumer path.

| Chunk | Svelte 5.57.3 | Svelte 5.29.0 |
|-|-|-|
| Container entry | 22,686 / 8,801 | 54,748 / 21,857 |
| Shared lazy image helper | 1,788 / 1,028 | 1,777 / 1,016 |
| Lazy Deck | 8,298 / 3,673 | 11,643 / 5,072 |
| Lazy Voronoi | 7,286 / 3,318 | 7,518 / 3,497 |
| Lazy Moving Grid | 6,510 / 2,890 | 6,695 / 3,064 |
| Lazy Grid | 2,315 / 1,194 | 2,338 / 1,222 |
| Lazy Coverflow | 4,298 / 2,119 | 4,427 / 2,179 |
| Lazy Slivers | 14,371 / 5,962 | 15,140 / 6,465 |
| Lazy Gallery | 9,835 / 4,133 | 9,699 / 4,296 |
| Standalone Deck entry | 57,592 / 22,540 | 41,788 / 16,986 |

`pnpm test:packed` checks the installed tarball on both toolchains, including conditional entry resolution, both examples verbatim, bundle isolation and a Vite server build and render.

## Known limits

The container can be built for server rendering. See [#33](https://github.com/mrgnw/svelte-bits/issues/33) for the first-photo fallback, hydration and accessibility audit. Visual regression is tracked in [#32](https://github.com/mrgnw/svelte-bits/issues/32).
