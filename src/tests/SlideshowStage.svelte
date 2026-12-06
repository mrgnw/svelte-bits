<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Slideshow } from '#lib/slideshow/index.js';

	let {
		instances = 1,
		width = 800,
		height = 500,
		...props
	}: Record<string, unknown> & { instances?: number; width?: number; height?: number } = $props();
	let slideshow = $derived(props as ComponentProps<typeof Slideshow>);
</script>

{#each { length: instances }, n (n)}
	<div class="stage" data-testid="stage-{n}" style:width="{width}px" style:height="{height}px">
		<Slideshow {...slideshow} />
	</div>
{/each}

<style>
	.stage {
		position: relative;
	}
</style>
