<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { DesignLoader, SlideshowDesign } from '#lib/slideshow/index.js';
	import Source from '../../Source.svelte';
	import type { Highlighted } from '../../snippet';
	import { designPage, items } from '../demo';
	import './demo.css';

	let {
		design,
		load,
		source,
		description,
		controls,
		rows,
		options = {},
	}: {
		design: SlideshowDesign;
		load: DesignLoader;
		source: Highlighted;
		description: Snippet;
		controls?: Snippet;
		rows?: Snippet;
		options?: Record<string, unknown>;
	} = $props();

	const page = $derived(designPage(design));
	const view = untrack(() => load());
	let index = $state(0);

	function morphTo(next: number) {
		if (!document.startViewTransition || prefersReducedMotion.current) {
			index = next;
			return;
		}
		document.startViewTransition(async () => {
			index = next;
			await tick();
		});
	}
</script>

<svelte:head>
	<title>{page.name} · Slideshow</title>
	<meta name="description" content="{page.name}, a Svelte 5 slideshow design: {page.summary}" />
</svelte:head>

<header class="hero">
	<p class="eyebrow demo-eyebrow"><a href="/slideshow">Slideshow</a> design</p>
	<h1>{page.name}</h1>
	{@render description()}
</header>

<section class="demo-section" aria-label="{page.name} demo">
	<div class="demo-bench">
		{#if controls}
			<div class="demo-bar">{@render controls()}</div>
		{/if}
		<div class="demo-stage" data-design-stage={design}>
			{#await view}
				<p class="demo-status">Loading {page.name}…</p>
			{:then module}
				<module.default {items} {index} onselect={module.viewTransitions ? morphTo : (next: number) => (index = next)} {...options} />
			{:catch}
				<p class="demo-status">{page.name} failed to load.</p>
			{/await}
		</div>
	</div>
</section>

<section class="demo-section" aria-labelledby="props-title">
	<h2 id="props-title">Props</h2>
	<table class="demo-props">
		<thead>
			<tr><th scope="col">Prop</th><th scope="col">Type / default</th><th scope="col">Purpose</th></tr>
		</thead>
		<tbody>
			<tr><td><code>items</code></td><td><code>readonly SlideshowItem[]</code></td><td>Already ordered photos. An empty list draws no photos.</td></tr>
			<tr><td><code>index</code></td><td><code>number</code></td><td>Selected index. Out-of-range values clamp for rendering without a write-back.</td></tr>
			<tr><td><code>onselect</code></td><td><code>(index: number) =&gt; void</code></td><td>Receives a valid zero-based index after a design interaction.</td></tr>
			<tr><td><code>reducedMotion</code></td><td>optional <code>boolean</code></td><td>Override the system preference.</td></tr>
			{@render rows?.()}
		</tbody>
	</table>
</section>

<section class="demo-section" aria-labelledby="code-title">
	<h2 id="code-title">Code</h2>
	<p>Give the design a positioned parent with a definite width and height, and own the index in the parent.</p>
	<Source {source} open />
</section>
