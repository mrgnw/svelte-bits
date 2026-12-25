<script lang="ts">
	import {
		CoverflowSlideshow,
		GallerySlideshow,
		SliversSlideshow,
		type Drift,
		type ShardTransition,
		type SlideshowItem
	} from '#lib/slideshow/designs/index.js';

	let {
		design,
		items,
		index,
		onselect,
		follow = false,
		instances = 1,
		width = 800,
		height = 500,
		reducedMotion,
		paused,
		drift,
		seed,
		transition,
		shards
	}: {
		design: 'coverflow' | 'slivers' | 'gallery';
		items: readonly SlideshowItem[];
		index: number;
		onselect: (index: number, instance: number) => void;
		follow?: boolean;
		instances?: number;
		width?: number;
		height?: number;
		reducedMotion?: boolean;
		paused?: boolean;
		drift?: Drift;
		seed?: number | number[];
		transition?: ShardTransition;
		shards?: boolean;
	} = $props();

	let selected = $state<number>();
	let shown = $derived(selected ?? index);
</script>

{#each { length: instances }, n (n)}
	{@const pick = (i: number) => {
		if (follow) selected = i;
		onselect(i, n);
	}}
	{@const own = Array.isArray(seed) ? seed[n] : seed}
	<div class="stage" data-testid="stage-{n}" style:width="{width}px" style:height="{height}px">
		{#if design === 'coverflow'}
			<CoverflowSlideshow {items} index={shown} onselect={pick} {reducedMotion} />
		{:else if design === 'gallery'}
			<GallerySlideshow {items} index={shown} onselect={pick} {reducedMotion} />
		{:else}
			<SliversSlideshow {items} index={shown} onselect={pick} {reducedMotion} {paused} {drift} seed={own} {transition} {shards} />
		{/if}
	</div>
{/each}

<style>
	.stage {
		position: relative;
	}
</style>
