<script lang="ts">
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();
</script>

<DesignDemo design="grid" load={() => import('#lib/slideshow/designs/GridSlideshow.svelte')} {source}>
	{#snippet description()}
		<p class="lede">The main photo fills one side and the rest tile a strip beside it. Click a tile to promote it.</p>
		<p class="hint">Grid makes the document view-transition overlay pointer-transparent so clicks reach the tiles during a transition.</p>
		<p class="hint">Standalone, it swaps immediately unless the page supplies the container's fade keyframes.</p>
	{/snippet}
</DesignDemo>
