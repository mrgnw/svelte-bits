<script lang="ts">
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();
</script>

<DesignDemo design="voronoi" load={() => import('#lib/slideshow/designs/VoronoiSlideshow.svelte')} {source}>
	{#snippet description()}
		<p class="lede">A rectangular main photo with the other photos as polygon neighbours that tessellate the leftover space.</p>
		<p class="hint">Click inside a polygon to select it; the cells morph into the new arrangement.</p>
		<p class="hint">With reduced motion the cells fade in place instead of morphing.</p>
	{/snippet}
</DesignDemo>
