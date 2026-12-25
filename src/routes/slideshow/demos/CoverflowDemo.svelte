<script lang="ts">
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();
</script>

<DesignDemo design="coverflow" load={() => import('#lib/slideshow/designs/CoverflowSlideshow.svelte')} {source}>
	{#snippet description()}
		<p class="lede">A centred photo with its neighbours peeking in. Click, scroll or swipe to change the centre. The strip follows the longer stage axis, and runs sideways when the page itself scrolls.</p>
		<p class="hint">The strip supplies its own size query container, so it adapts to wide and tall stages.</p>
		<p class="hint">With reduced motion the strip jumps to the selection.</p>
	{/snippet}
</DesignDemo>
