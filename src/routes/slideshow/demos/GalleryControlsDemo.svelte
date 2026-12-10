<script lang="ts">
	import { GalleryControls, createGalleryController, galleryKeys, galleryPlayback } from '#lib/slideshow/index.js';
	import Source from '../../Source.svelte';
	import type { Highlighted } from '../../snippet';
	import { items } from '../demo';
	import './demo.css';

	let { source }: { source: Highlighted } = $props();

	const gallery = createGalleryController({ items, interval: 4000 });
	const view = import('#lib/slideshow/designs/GridSlideshow.svelte');
</script>

<svelte:head>
	<title>Gallery controls · Slideshow</title>
	<meta name="description" content="GalleryControls bound to a gallery controller: play, pause, step and shuffle the photos of a single slideshow design." />
</svelte:head>

<header class="hero">
	<p class="eyebrow demo-eyebrow"><a href="/slideshow">Slideshow</a> controls</p>
	<h1>Gallery controls</h1>
	<p class="lede">
		<code>GalleryControls</code> drives a gallery controller: play and pause, previous and next, and photo-order
		shuffle. Here it overlays a single Grid design on a custom stage.
	</p>
	<p class="hint">
		Move the pointer near the bottom of the stage, press a key after clicking a photo, or tap the menu button on a touch screen to
		show the controls. The stage attaches <code>galleryKeys</code> and <code>galleryPlayback</code>.
	</p>
</header>

<section class="demo-section" aria-label="Gallery controls demo">
	<div class="demo-bench">
		<div
			class="demo-stage"
			role="region"
			aria-label="Gallery controls demo"
			tabindex="-1"
			{@attach galleryKeys(gallery)}
			{@attach galleryPlayback(gallery)}
		>
			{#await view}
				<p class="demo-status">Loading Grid…</p>
			{:then module}
				<module.default items={gallery.orderedItems} index={gallery.index} onselect={gallery.select} />
			{:catch}
				<p class="demo-status">Grid failed to load.</p>
			{/await}
			<GalleryControls controller={gallery} />
		</div>
		<div class="demo-bar">
			<dl class="demo-readout">
				<div><dt>Photo</dt><dd data-readout="photo">{gallery.index + 1} of {gallery.orderedItems.length}</dd></div>
				<div><dt>Playback</dt><dd data-readout="playing">{gallery.playing ? 'playing' : 'paused'}</dd></div>
				<div><dt>Photo order</dt><dd data-readout="order">{gallery.shuffled ? 'shuffled' : 'original'}</dd></div>
			</dl>
			<button type="button" class="demo-button" disabled={!gallery.shuffled} onclick={gallery.restoreOrder}>Original order</button>
		</div>
	</div>
</section>

<section class="demo-section" aria-labelledby="code-title">
	<h2 id="code-title">Code</h2>
	<p>Mount one stage driver per gallery controller. Custom buttons can call the same controller.</p>
	<Source {source} open />
</section>
