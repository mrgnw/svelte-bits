<script lang="ts">
	import { Slideshow, type SlideshowDesign, type SlideshowItem } from '#lib/slideshow/index.js';
	import {
		CoverflowSlideshow,
		DeckSlideshow,
		GallerySlideshow,
		GridSlideshow,
		MotionSlideshow,
		SliversSlideshow,
		VoronoiSlideshow,
	} from '#lib/slideshow/designs/index.js';

	const DESIGNS = {
		coverflow: CoverflowSlideshow,
		deck: DeckSlideshow,
		gallery: GallerySlideshow,
		grid: GridSlideshow,
		motion: MotionSlideshow,
		slivers: SliversSlideshow,
		voronoi: VoronoiSlideshow,
	};

	let {
		view,
		items,
		index = 0,
		width = '800px',
		height = '480px',
		design = 'grid',
		designPicker = false,
	}: {
		view: 'container' | SlideshowDesign;
		items: readonly SlideshowItem[];
		index?: number;
		width?: string;
		height?: string;
		design?: SlideshowDesign;
		designPicker?: boolean;
	} = $props();

	let current = $derived(index);
	let Design = $derived(view === 'container' ? undefined : DESIGNS[view]);
</script>

<div class="stage" data-stage style:width style:height>
	{#if Design}
		<Design {items} index={current} onselect={(i) => (current = i)} />
	{:else}
		<Slideshow {items} {design} {designPicker} keys="stage" />
	{/if}
</div>

<style>
	.stage {
		position: relative;
		overflow: clip;
		background: #0a0a0a;
	}
</style>
