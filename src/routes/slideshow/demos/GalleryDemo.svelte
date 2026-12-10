<script lang="ts">
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();
</script>

<DesignDemo design="gallery" load={() => import('#lib/slideshow/designs/GallerySlideshow.svelte')} {source}>
	{#snippet description()}
		<p class="lede">A scrolling justified grid. Open a tile to see it in a native dialog viewer, where Left and Right wrap and a swipe steps.</p>
		<p class="hint">Escape or Close returns focus to the shown tile. Keep the parent's index in sync from onselect.</p>
		<p class="hint">With reduced motion the viewer fades instead of moving from and to the tile.</p>
	{/snippet}
</DesignDemo>
