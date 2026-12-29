# svelte-bits

Components I've found I reach for often in my Svelte projects

[![MIT license](https://img.shields.io/github/license/mrgnw/svelte-bits?style=flat)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/mrgnw/svelte-bits?style=flat)](https://github.com/mrgnw/svelte-bits/commits/main)
[![Open issues](https://img.shields.io/github/issues/mrgnw/svelte-bits?style=flat)](https://github.com/mrgnw/svelte-bits/issues)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-ff3e00?style=flat&logo=svelte&logoColor=white)](https://svelte.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-typed-3178c6?style=flat&logo=typescript&logoColor=white)](https://github.com/mrgnw/svelte-bits/tree/main/src/lib)

[![A cursor drags TierBar's width slider: the navigation bar collapses from labels to icons and folds its account links into a menu, which opens. Then SectionNav highlights the section being read while the page scrolls, and dragging the window narrower turns its sidebar into a mobile bar with a popover list.](docs/media/hero.gif)](https://svelte-bits.xces.workers.dev/)

**[Open the live demo](https://svelte-bits.xces.workers.dev/)** · [Watch in full resolution (MP4)](docs/media/hero.mp4) · [Install](#install) · [Docs](docs/usage.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

One tiny runtime dependency (`esm-env`, for the development flag). TypeScript types included. Minimal, overridable styles; TierBar renders your links and buttons through Svelte snippets.

> [!NOTE]
> This project was built with heavy LLM assistance and should be considered proof-of-concept. Contributions are welcome, but I can't guarantee the accuracy of the code or that I will continue to maintain it. If there are any mistakes in attribution or anything else, please let me know.

## Install

```sh
pnpm add @mrgnw/svelte-bits
```

The unscoped npm name `svelte-bits` belongs to a different project, so this one is `@mrgnw/svelte-bits`. Versions `0.x` are a preview: the API can change in a minor release, so pin the version.

The package has a peer dependency on Svelte `^5.29.0`. See [docs/usage.md](docs/usage.md). Import TierBar and SpatialImage from `@mrgnw/svelte-bits`, SectionNav from `@mrgnw/svelte-bits/section-nav`, ColumnFlow from `@mrgnw/svelte-bits/column-flow`, and Slideshow and its controls from `@mrgnw/svelte-bits/slideshow`. The seven standalone designs live at `@mrgnw/svelte-bits/slideshow/designs`. The examples below are complete Svelte components.

## TierBar

A navigation or toolbar row that responds to its **container**, so it also works inside a narrow panel on a wide screen. Set descending width breakpoints and choose each item's mode per tier: `inline`, `icon`, or `menu`. CSS container queries select the tier, including in server-rendered HTML.

![A cursor drags TierBar's width slider from 700px to 290px: the bar steps through tiers 0 to 3, sections shrink to icons, the account links fold into a menu that opens, and the bar expands again.](docs/media/tierbar.gif)

Full resolution: [tierbar.mp4](docs/media/tierbar.mp4)

```svelte
<script lang="ts">
	import { TierBar, type TierGroup, type TierItem } from '@mrgnw/svelte-bits';

	type Link = TierItem & { label: string; href: string; icon: string };
	const groups: TierGroup<Link>[] = [{
		id: 'main',
		label: 'More pages',
		items: [
			{ id: 'home', label: 'Home', href: '/', icon: '⌂', current: true },
			{ id: 'docs', label: 'Docs', href: '/docs', icon: '▤', at: ['inline', 'icon', 'menu'] }
		]
	}];
</script>

<TierBar as="nav" aria-label="Main" breakpoints={[480, 320]} {groups}>
	{#snippet item(link, mode, variant)}
		<a
			id="nav-{variant}"
			href={link.href}
			aria-label={mode === 'icon' ? link.label : undefined}
			aria-current={link.current ? 'page' : undefined}
		>
			<span aria-hidden="true">{link.icon}</span>
			{#if mode !== 'icon'}{link.label}{/if}
		</a>
	{/snippet}
</TierBar>
```

At 480px and wider, Docs shows its label. Between 320px and 480px it shows its icon. Below 320px it moves into the More pages menu. Home stays inline. Give the bar a parent with a defined available width, such as a block or grid cell.

### TierBar props

| Prop | Type / default | Purpose |
|-|-|-|
| `breakpoints` | Required `readonly number[]` | Positive, finite container widths in px, strictly descending. One more tier than breakpoints. |
| `groups` | Required `readonly TierGroup<T>[]` | Groups of items, in display order. |
| `item` | Required `Snippet<[T, Mode, string]>` | Render an item. Arguments: item, mode, unique `variant` for DOM ids. |
| `trigger` | Optional `Snippet<[TierGroup<T>, boolean]>` | Menu button content; boolean indicates a current item inside. Defaults to the group label. |
| `as` | `'nav'` or `'div'`; default `'div'` | Bar element. |
| HTML attributes | Optional | `class`, `role`, `aria-*`, and other attributes pass to the bar element. |

### TierBar item options

| Field | Type / default | Purpose |
|-|-|-|
| Group `id` | Required `string` | Unique group id within the bar. |
| Group `label` | Required `string` | Accessible name of its menu button. |
| Group `items` | Required `readonly T[]` | Items extending `TierItem`; add fields used by your snippet. |
| Item `id` | Required `string` | Unique item id across the bar. Group and item ids must match `/^[A-Za-z][\w-]*$/`. |
| Item `current` | Optional `boolean` | Adds `data-current` to the wrapper and any menu button holding the item, and `aria-current="true"` to that button. Your snippet sets `aria-current` or `aria-pressed` on the item. |
| Item `at` | `Mode` or `readonly Mode[]`; default `'inline'` | One mode for all tiers, or widest to narrowest. Last entry repeats. Arrays must be nonempty and no longer than the tier count. |

[Try TierBar](https://svelte-bits.xces.workers.dev/tier-bar) · [Full usage and styling hooks](docs/usage.md) · [How TierBar works](docs/how-it-works.md)

## SectionNav

A sticky page-section sidebar with active-section tracking, a remembered collapse state, and `j` / `k` navigation. Below 64rem it becomes a current-section bar with a popover list. Pass known sections for server-rendered navigation, or omit them to scan headings after mount.

![SectionNav highlights the section being read as the page scrolls. A cursor drags the window from 1100px to 620px, the sidebar becomes a current-section bar, its popover list opens, and the window widens back to the sidebar.](docs/media/section-nav.gif)

Full resolution: [section-nav.mp4](docs/media/section-nav.mp4)

```svelte
<script lang="ts">
	import SectionNav, { type Section } from '@mrgnw/svelte-bits/section-nav';

	const sections: Section[] = [
		{ id: 'install', title: 'Install' },
		{ id: 'usage', title: 'Usage' }
	];
</script>

<SectionNav {sections} label="On this page" key="guide-sections">
	<section>
		<h2 id="install">Install</h2>
		<p>Build the package and add it to your Svelte 5 app.</p>
	</section>
	<section>
		<h2 id="usage">Usage</h2>
		<p>Import the component you need.</p>
	</section>
</SectionNav>
```

### SectionNav props

| Prop | Type / default | Purpose |
|-|-|-|
| `sections` | Optional `Section[]` | Page-order entries matching content ids. Omit to scan up to 200 headings after mount. |
| `levels` | `string`; default `'h2,h3'` | Selectors to scan when `sections` is absent. With both default levels present, `h2` entries become group headings. |
| `key` | `string`; default `'sidebar'` | localStorage key for the collapsed state. |
| `label` | `string`; default `'Sections'` | Navigation and collapse-button accessible name; initial mobile bar text. |
| `children` | Optional `Snippet` | The page content to wrap. |

### Section options

| Field | Type / default | Purpose |
|-|-|-|
| `id` | Required `string` | Matches an element id in the content. |
| `title` | Required `string` | Visible link text. |
| `group` | Optional `boolean` | Group heading; excluded from active tracking and next/previous shortcuts. |

Use **one SectionNav per page**: it uses the fixed `sections-nav` id. Keep client-side rendering enabled for scroll tracking, keyboard shortcuts, and collapse behavior. Headings must exist when the component mounts; scanning does not observe later content changes.

[Try SectionNav](https://svelte-bits.xces.workers.dev/section-nav) · [Theming, behavior, and custom-element build](docs/section-nav/README.md)

## ColumnFlow

A long list in columns. Scrolling by one item moves every row up one cell, and the top row of each column goes to the bottom of the previous one. Choose how it gets there with `motion`: `move`, `wrap`, `shrink` or `fade`. The parent needs a definite height.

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

[Props, sizes, input, accessibility and limits](docs/column-flow.md)

## SpatialImage

A photo and its depth map, shown as a box you look into. The image shifts with device tilt, pointer, and scroll, and near parts move more than far ones. Without `depth` it is a plain image. It generates nothing: bring your own depth map and optional background layer.

```svelte
<script lang="ts">
	import { SpatialImage } from '@mrgnw/svelte-bits';

	const photo = '/photo.avif';
	const depthMap = '/photo-depth.avif';
	const description = 'A harbour at dusk';
</script>

<SpatialImage src={photo} depth={depthMap} alt={description} />
```

Give the root a size: the image fills it with `object-fit: cover`.

[Props, background layer, spatial fullscreen, and fallbacks](docs/spatial-image.md)

## Accessibility and browser support

- TierBar hides inactive variants with `display: none`. Its resize handling moves focus to a visible counterpart when the focused variant disappears. Menus close on Escape, outside clicks, and item activation.
- Your TierBar snippet supplies accessible names for icon-only controls and uses `variant` for unique DOM ids. Render native links or buttons and set their current/pressed state as appropriate.
- SectionNav uses a labelled navigation landmark, links, `aria-current="location"`, and `aria-expanded` on its collapse handle. `b` toggles collapse; `j` and `k` step between sections. Shortcuts are ignored in editable fields, with modifiers held, and while a dialog is open. Collapse transitions respect reduced motion.
- TierBar targets Baseline widely available features, with fallbacks for popovers and anchor positioning. SectionNav requires native Popover API support on mobile; it does **not** share TierBar's popover fallback. See [browser support](docs/browser-support.md) for TierBar's feature and fallback details.
- Automated tests run in Chromium. Cross-browser and assistive-technology coverage is incomplete; see the [open accessibility work](https://github.com/mrgnw/svelte-bits/issues?q=is%3Aissue%20state%3Aopen%20a11y).

## Try the demos locally

From a checkout of this repository:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

- [TierBar navigation and editor toolbar](http://localhost:5262/tier-bar): resize either demo with its width slider and inspect its live tier readout.
- [SectionNav](http://localhost:5262/section-nav): scroll, follow links, and narrow the browser below 64rem to try the mobile bar.
- [ColumnFlow](http://localhost:5262/column-flow): switch the motion, then scroll, drag or use the keys.
- [Slideshow](https://svelte-bits.xces.workers.dev/slideshow): every design on its own page, the design selector, the gallery controls and the full container (list under [Slideshow](#slideshow)). SpatialImage has no demo page while it is a work in progress.

The README loops and social preview in `docs/media` come from `scripts/record-demos.mjs`, which drives these demo routes with Playwright and encodes with ffmpeg:

```sh
pnpm dev --port 5290
```

```sh
node scripts/record-demos.mjs
```

## Slideshow

A photo stage with seven layouts, gallery playback and optional design controls. Use a standalone design for a single layout, or connect the container to gallery and design controllers to share state with your own controls.

[Slideshow documentation](docs/slideshow.md) · [Slideshow demo](https://svelte-bits.xces.workers.dev/slideshow)

Demo pages, one per design and control:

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

## Contributing and roadmap

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests, and component conventions. Small fixes and reproducible bug reports are welcome. Browse [good first issues](https://github.com/mrgnw/svelte-bits/issues?q=is%3Aissue%20state%3Aopen%20label%3A%22good%20first%20issue%22) or the [roadmap](ROADMAP.md) before starting a new component.

## License

[MIT](LICENSE)
