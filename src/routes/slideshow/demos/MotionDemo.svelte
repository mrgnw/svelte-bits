<script lang="ts">
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();
</script>

<DesignDemo design="motion" load={() => import('#lib/slideshow/designs/MotionSlideshow.svelte')} {source}>
	{#snippet description()}
		<p class="lede">The main photo sits between bands of tiles drifting past. Click a tile to promote it.</p>
		<p class="hint">Repeated lane tiles are hidden from assistive technology, so each photo is announced once.</p>
		<p class="hint">With reduced motion the lanes stay still.</p>
	{/snippet}
</DesignDemo>
