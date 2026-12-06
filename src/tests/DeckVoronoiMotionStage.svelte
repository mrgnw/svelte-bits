<script lang="ts">
	import {
		DeckSlideshow,
		MotionSlideshow,
		VoronoiSlideshow,
		type SlideshowItem,
	} from '#lib/slideshow/designs/index.js';

	const designs = { deck: DeckSlideshow, voronoi: VoronoiSlideshow, motion: MotionSlideshow };

	let {
		design,
		items,
		index,
		onselect,
		reducedMotion,
		instances = 1,
		width = 800,
		height = 500,
	}: {
		design: keyof typeof designs;
		items: readonly SlideshowItem[];
		index: number;
		onselect: (index: number) => void;
		reducedMotion?: boolean;
		instances?: number;
		width?: number;
		height?: number;
	} = $props();

	const Design = $derived(designs[design]);
</script>

{#each { length: instances }, n (n)}
	<div class="stage" data-testid="stage-{n}" style:width="{width}px" style:height="{height}px">
		<Design {items} {index} {onselect} {reducedMotion} />
	</div>
{/each}

<style>
	.stage {
		position: relative;
	}
</style>
