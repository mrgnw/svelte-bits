<script lang="ts">
	import { Slideshow, type SlideshowDesign, type SlideshowItem } from '#lib/slideshow/index.js';

	let {
		items,
		width = '800px',
		height = '480px',
		design = 'grid',
		designPicker = false,
	}: {
		items: readonly SlideshowItem[];
		width?: string;
		height?: string;
		design?: SlideshowDesign;
		designPicker?: boolean;
	} = $props();
</script>

<div class="stage" data-stage style:width style:height>
	<Slideshow {items} {design} {designPicker} keys="stage" />
</div>

<style>
	.stage {
		position: relative;
		overflow: clip;
		background: #0a0a0a;
	}
</style>
