<script lang="ts">
	import { DesignControls, Slideshow, createDesignController, createGalleryController } from '#lib/slideshow/index.js';
	import Source from '../../Source.svelte';
	import type { Highlighted } from '../../snippet';
	import { items } from '../demo';
	import './demo.css';

	let { source }: { source: Highlighted } = $props();

	const gallery = createGalleryController({ items });
	const design = createDesignController({ design: 'deck' });
</script>

<svelte:head>
	<title>Design selector · Slideshow</title>
	<meta name="description" content="DesignControls bound to a design controller: pick which of the seven slideshow designs a stage shows, or shuffle designs." />
</svelte:head>

<header class="hero">
	<p class="eyebrow demo-eyebrow"><a href="/slideshow">Slideshow</a> controls</p>
	<h1>Design selector</h1>
	<p class="lede">
		<code>DesignControls</code> is a named group of buttons bound to a design controller. Pick a design and the stage
		swaps to it; turn on design shuffle and each photo change draws a new design.
	</p>
	<p class="hint">
		The selector is opt-in. Here it sits beside the stage. Inside the container, set <code>designPicker</code> to put the
		same buttons in the gallery overlay.
	</p>
</header>

<section class="demo-section" aria-label="Design selector demo">
	<div class="demo-bench">
		<div class="demo-bar">
			<DesignControls controller={design} labels={{ picker: 'Design', designs: { motion: 'moving grid' } }} />
		</div>
		<div class="demo-stage">
			<Slideshow controller={gallery} designs={design} controls={false} keys="stage" labels={{ region: 'Design selector demo' }} />
		</div>
		<div class="demo-bar">
			<button type="button" class="demo-button" onclick={gallery.next}>Next photo</button>
			<dl class="demo-readout">
				<div><dt>Design</dt><dd data-readout="design">{design.shown}</dd></div>
				<div><dt>Design shuffle</dt><dd data-readout="design-shuffle">{design.shuffle ? 'on' : 'off'}</dd></div>
				<div><dt>Photo</dt><dd data-readout="photo">{gallery.index + 1} of {gallery.orderedItems.length}</dd></div>
			</dl>
		</div>
	</div>
</section>

<section class="demo-section" aria-labelledby="code-title">
	<h2 id="code-title">Code</h2>
	<p>The container lazy-loads each design the first time it shows, so the page only downloads what you pick.</p>
	<Source {source} open />
</section>
