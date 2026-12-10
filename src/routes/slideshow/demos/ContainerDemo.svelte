<script lang="ts">
	import { Slideshow, createDesignController, createGalleryController, type SlideshowLabels } from '#lib/slideshow/index.js';
	import Source from '../../Source.svelte';
	import type { Highlighted } from '../../snippet';
	import { items } from '../demo';
	import './demo.css';

	let { source }: { source: Highlighted } = $props();

	const gallery = createGalleryController({ items, interval: 5000 });
	const design = createDesignController({ design: 'deck' });

	const labels: SlideshowLabels = {
		region: 'Demo landscapes',
		controls: { shuffle: 'Shuffle photo order' },
		designs: { picker: 'Design', shuffle: 'Shuffle designs', designs: { motion: 'moving grid' } },
	};
</script>

<svelte:head>
	<title>Container · Slideshow</title>
	<meta name="description" content="The full Svelte 5 Slideshow container with the gallery overlay and the design picker, sharing external controllers." />
</svelte:head>

<header class="hero">
	<p class="eyebrow demo-eyebrow"><a href="/slideshow">Slideshow</a> container</p>
	<h1>Container</h1>
	<p class="lede">
		<code>Slideshow</code> puts it together: the gallery overlay, the design picker and lazy-loaded designs on one stage,
		sharing external gallery and design controllers with the rest of the page.
	</p>
	<p class="hint">
		To show the controls, press a key with the stage focused, move the pointer near its bottom edge, or tap the menu
		button on a touch screen. Left and Right step.
	</p>
</header>

<section class="demo-section" aria-label="Container demo">
	<div class="demo-bench">
		<div class="demo-stage">
			<Slideshow controller={gallery} designs={design} keys="stage" designPicker {labels} />
		</div>
		<div class="demo-bar">
			<dl class="demo-readout">
				<div><dt>Photo</dt><dd data-readout="photo">{gallery.index + 1} of {gallery.orderedItems.length}</dd></div>
				<div><dt>Photo order</dt><dd data-readout="order">{gallery.shuffled ? 'shuffled' : 'original'}</dd></div>
				<div><dt>Design</dt><dd data-readout="design">{design.shown}</dd></div>
				<div><dt>Design shuffle</dt><dd data-readout="design-shuffle">{design.shuffle ? 'on' : 'off'}</dd></div>
			</dl>
			<button type="button" class="demo-button" disabled={!gallery.shuffled} onclick={gallery.restoreOrder}>Original order</button>
		</div>
	</div>
</section>

<section class="demo-section" aria-labelledby="code-title">
	<h2 id="code-title">Code</h2>
	<p>This is the shared-controllers example from the guide, checked against the packed package.</p>
	<Source {source} open />
</section>
