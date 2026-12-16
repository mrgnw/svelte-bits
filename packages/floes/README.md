# floes

Compact floating action surfaces for Svelte 5 — an *island / archipelago* UI pattern. Small capsule **pills** that expand into panels and stack in a column, where expanding one pushes its neighbors instead of overlapping them.

> [!NOTE]
> This project was built with heavy LLM assistance and should be considered proof-of-concept. Contributions are welcome, but I can't guarantee the accuracy of the code or that I will continue to maintain it. If there are any mistakes in attribution or anything else, please let me know.

## Concepts

- **Pack** — a page-level field of floating units, anchored to a corner (`top-right`, `bottom-right`, `bottom-center`). Owns positioning. A page can have several independent packs.
- **Floe** — one floating unit: a head-row of one or more items, each able to expand a subsection below it. Per-floe expansion policy: `single` (accordion, default) or `multi`.
- **FloeItem** — a head segment with one of three affordances: **navigate** (a link), **toggle** (expand a subsection), or **split** (an icon that links to a page + a label that toggles children).
- **FloeSubsection** — the slide-down panel an item reveals (arbitrary content).
- **FloePill** — the visual capsule primitive (button or link).

The invariant everywhere: **expansion pushes siblings; nothing overlaps.** It's pure flexbox reflow — no z-index games.

## Install

```sh
npm install @mrgnw/floes
```

Until it's published to npm, install from git:

```sh
npm install github:mrgnw/floes
```

## Usage

Import the token stylesheet once (it ships self-contained light + dark themes), and call `createFloes()` once in your root layout so packs can host runtime floes.

```svelte
<!-- src/routes/+layout.svelte -->
<script>
	import '@mrgnw/floes/tokens.css';
	import { createFloes } from '@mrgnw/floes';

	createFloes();
	let { children } = $props();
</script>

{@render children()}
```

Then place packs anywhere. Each gets a unique `id` and a position:

```svelte
<script>
	import { Pack, Floe, FloeItem } from '@mrgnw/floes';
</script>

<Pack id="nav" position="top-right" mobilePosition="bottom-center">
	<Floe expand="single">
		<FloeItem id="dash" label="Dashboards" href="/dashboards" expandable>
			{#snippet subsection()}
				<a href="/dashboards/sales">Sales</a>
				<a href="/dashboards/ops">Ops</a>
			{/snippet}
		</FloeItem>

		<FloeItem id="db" label="Databases" href="/databases" expandable>
			{#snippet subsection()}
				<a href="/databases/users">users</a>
				<a href="/databases/events">events</a>
			{/snippet}
		</FloeItem>
	</Floe>
</Pack>
```

- **Split** item (`href` + `expandable`): the icon links to the page, the label toggles the children.
- **Toggle** item (`expandable`, no `href`): the whole pill toggles its subsection.
- **Navigate** item (`href`, not `expandable`): a plain link.

Open subsections dismiss on outside-click or Escape. On viewports ≤640px a pack moves to its `mobilePosition` (CSS only — no JS breakpoint).

### Theming

Override any `--floe-*` custom property (e.g. in your `app.css`) to restyle every floe:

```css
:root {
	--floe-primary: #0ea5e9;
	--floe-radius-panel: 0.75rem;
}
```

### Runtime floes

A component deep in the tree can push a temporary floe into a pack by id:

```svelte
<script>
	import { useFloes } from '@mrgnw/floes';
	const floes = useFloes();
	// floes.push('nav', 'alert', someSnippet);
	// floes.remove('nav', 'alert');
</script>
```

## Development

```sh
npm run dev        # demo sandbox at http://localhost:5183
npm test           # vitest
npm run check      # svelte-check
npx svelte-package # build dist/
```

## License

[MIT](LICENSE)
