<script lang="ts">
	import { GridSlideshow, type SlideshowItem } from '#lib/slideshow/designs/index.js';

	let {
		items,
		index,
		onselect,
		instances = 1,
		width = 800,
		height = 500,
	}: {
		items: readonly SlideshowItem[];
		index: number;
		onselect: (index: number) => void;
		instances?: number;
		width?: number;
		height?: number;
	} = $props();
</script>

{#each { length: instances }, n (n)}
	<div class="stage" data-testid="stage-{n}" style:width="{width}px" style:height="{height}px">
		<GridSlideshow {items} {index} {onselect} />
	</div>
{/each}

<style>
	.stage {
		position: relative;
	}
</style>
