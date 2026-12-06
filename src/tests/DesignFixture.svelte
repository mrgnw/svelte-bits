<script lang="ts">
	import type { SlideshowDesign, SlideshowItem } from '#lib/slideshow/index.js';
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
	}: {
		view: SlideshowDesign;
		items: readonly SlideshowItem[];
		index?: number;
		width?: string;
		height?: string;
	} = $props();

	let current = $derived(index);
	let Design = $derived(DESIGNS[view]);
</script>

<div class="stage" data-stage style:width style:height>
	<Design {items} index={current} onselect={(i) => (current = i)} />
</div>

<style>
	.stage {
		position: relative;
		overflow: clip;
		background: #0a0a0a;
	}
</style>
