<script lang="ts">
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();
</script>

<DesignDemo design="deck" load={() => import('#lib/slideshow/designs/DeckSlideshow.svelte')} {source}>
	{#snippet description()}
		<p class="lede">A tilted print lies on top of a pile of the other photos. Click another card, or fling the top card away, to advance.</p>
		<p class="hint">Focus follows the new main photo when it was on the old one, and the click that ends a fling is ignored. Tab order follows the order the cards were first dealt, not their stacking.</p>
		<p class="hint">With reduced motion the cards lie flat and a fling selects at once.</p>
	{/snippet}
</DesignDemo>
