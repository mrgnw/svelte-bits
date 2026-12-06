<script lang="ts">
	import { untrack } from 'svelte';
	import {
		Slideshow,
		createDesignController,
		createGalleryController,
		type DesignLoader,
		type SlideshowLabels,
	} from '../../lib/slideshow/index.js';
	import Source from '../Source.svelte';
	import type { PageProps } from './$types';
	import StandaloneView from './StandaloneView.svelte';

	let { data }: PageProps = $props();

	const gallery = createGalleryController({ items: untrack(() => data.items), interval: 5000 });
	const design = createDesignController({ design: 'deck' });

	const labels: SlideshowLabels = {
		region: 'Demo landscapes',
		controls: { shuffle: 'Shuffle photo order' },
		designs: { picker: 'Design', shuffle: 'Shuffle designs', designs: { motion: 'moving grid' } },
	};

	const views: { name: string; blurb: string; load: DesignLoader }[] = [
		{ name: 'Grid', blurb: 'The selected photo fills one side; the rest tile the strip.', load: () => import('../../lib/slideshow/designs/GridSlideshow.svelte') },
		{ name: 'Deck', blurb: 'A tilted print on a pile. Throw it to move on.', load: () => import('../../lib/slideshow/designs/DeckSlideshow.svelte') },
		{ name: 'Voronoi', blurb: 'The other photos tessellate the leftover space.', load: () => import('../../lib/slideshow/designs/VoronoiSlideshow.svelte') },
		{ name: 'Moving Grid', blurb: 'Lanes of photos drift past the selected one.', load: () => import('../../lib/slideshow/designs/MotionSlideshow.svelte') },
		{ name: 'Coverflow', blurb: 'A snapping strip with neighbours peeking in.', load: () => import('../../lib/slideshow/designs/CoverflowSlideshow.svelte') },
		{ name: 'Slivers', blurb: 'The next photos as strips along one edge.', load: () => import('../../lib/slideshow/designs/SliversSlideshow.svelte') },
		{ name: 'Gallery', blurb: 'A justified grid that opens a full-screen viewer.', load: () => import('../../lib/slideshow/designs/GallerySlideshow.svelte') },
	];
</script>

<svelte:head>
	<title>Slideshow</title>
	<meta name="description" content="A Svelte 5 slideshow with seven designs, a gallery controller and a design controller." />
</svelte:head>

<header class="hero">
	<p class="eyebrow">Svelte 5 components</p>
	<h1>Slideshow</h1>
	<p class="lede">
		One container, seven designs. A gallery controller owns the photos and playback; a design controller owns which
		design shows. Each design also works on its own.
	</p>
	<p class="hint">
		To show the controls, press a key with the stage focused, move the pointer near its bottom edge, or tap the menu
		button on a touch screen. Left and Right step.
	</p>
</header>

<section class="demo" aria-labelledby="container-title">
	<header>
		<h2 id="container-title">Container</h2>
		<p>
			Use the overlay to pick a design or shuffle the photos. Original order uses the same gallery controller as the
			overlay.
		</p>
	</header>

	<div class="bench">
		<div class="stage">
			<Slideshow controller={gallery} designs={design} keys="stage" designPicker {labels} />
		</div>
		<div class="status-bar">
			<dl class="readout">
				<div><dt>Photo</dt><dd data-readout="photo">{gallery.index + 1} of {gallery.orderedItems.length}</dd></div>
				<div><dt>Photo order</dt><dd data-readout="order">{gallery.shuffled ? 'shuffled' : 'original'}</dd></div>
				<div><dt>Design</dt><dd data-readout="design">{design.shown}</dd></div>
				<div><dt>Design shuffle</dt><dd data-readout="design-shuffle">{design.shuffle ? 'on' : 'off'}</dd></div>
			</dl>
			<button type="button" class="restore" disabled={!gallery.shuffled} onclick={gallery.restoreOrder}>
				Original order
			</button>
		</div>
	</div>

	<h3>Plain</h3>
	<Source source={data.plain} />
	<h3>External controllers</h3>
	<Source source={data.external} />
</section>

<section class="demo" aria-labelledby="standalone-title">
	<header>
		<h2 id="standalone-title">Standing alone</h2>
		<p>Each design is its own component. Open one to load it.</p>
	</header>

	<div class="views">
		{#each views as view (view.name)}
			<StandaloneView {...view} items={data.items} />
		{/each}
	</div>
</section>

<style>
	.demo {
		display: grid;
		gap: 1.5rem;
		min-width: 0;
	}

	.demo > header {
		display: grid;
		gap: 0.375rem;
		max-width: 40rem;
	}

	h2 {
		margin: 0;
		font: 600 clamp(1.75rem, 4vw, 2.25rem) / 1.1 var(--display);
		letter-spacing: -0.02em;
	}

	h3 {
		margin: 0 0 -0.75rem;
		font: 600 1.25rem/1.2 var(--display);
	}

	.demo > header p {
		margin: 0;
	}

	.bench {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
		box-shadow: var(--shadow);
		overflow: clip;
		min-width: 0;
	}

	.stage {
		position: relative;
		height: min(70svh, 40rem);
	}

	.status-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1.5rem;
		padding: 1rem clamp(0.75rem, 4vw, 1.5rem);
		border-top: 1px solid var(--line);
	}

	.readout {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		margin: 0;
		font-size: 0.875rem;
	}

	.readout dt {
		color: var(--muted);
	}

	.readout dd {
		margin: 0;
		font: 0.8125rem/1.6 var(--mono);
	}

	.restore {
		min-height: 44px;
		padding: 0 0.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--page);
		color: inherit;
		font: inherit;
		font-size: 0.875rem;
		white-space: nowrap;
		cursor: pointer;
	}

	.restore:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.restore:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: 2px;
	}

	.views {
		display: grid;
		gap: 0.75rem;
	}
</style>
