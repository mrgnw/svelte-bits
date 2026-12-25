<script lang="ts">
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();

	let paused = $state(false);
</script>

<DesignDemo design="motion" load={() => import('#lib/slideshow/designs/MotionSlideshow.svelte')} {source} options={{ paused }}>
	{#snippet description()}
		<p class="lede">The main photo sits between bands of tiles drifting past. Click a tile to promote it.</p>
		<p class="hint">Repeated lane tiles are hidden from assistive technology, so each photo is announced once. Tab reaches each photo in the lanes and brings its tile into view.</p>
		<p class="hint">With reduced motion the lanes stay still.</p>
	{/snippet}

	{#snippet controls()}
		<button type="button" class="demo-button" aria-pressed={paused} onclick={() => (paused = !paused)}>Pause drift</button>
	{/snippet}

	{#snippet rows()}
		<tr><td><code>paused</code></td><td><code>boolean</code> / <code>false</code></td><td>Hold the lanes still.</td></tr>
	{/snippet}
</DesignDemo>

<style>
	.demo-button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent-ink);
	}
</style>
