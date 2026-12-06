<script lang="ts">
	import type { DesignLoader, SlideshowItem } from '../../lib/slideshow/index.js';

	let { name, blurb, load, items }: { name: string; blurb: string; load: DesignLoader; items: readonly SlideshowItem[] } =
		$props();

	let view: ReturnType<DesignLoader> | undefined = $state();
	let index = $state(0);

	function ontoggle(event: ToggleEvent) {
		if (event.newState === 'open') view ??= load();
	}
</script>

<details class="view" {ontoggle} data-standalone={name}>
	<summary>
		<span class="name">{name}</span>
		<span class="blurb">{blurb}</span>
	</summary>
	<div class="stage">
		{#await view}
			<p class="status">Loading {name}…</p>
		{:then module}
			{#if module}
				<module.default {items} {index} onselect={(i) => (index = i)} />
			{/if}
		{:catch}
			<p class="status">{name} failed to load.</p>
		{/await}
	</div>
</details>

<style>
	.view {
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--surface);
		box-shadow: var(--shadow);
		overflow: clip;
		min-width: 0;
	}

	summary {
		display: grid;
		gap: 0.125rem;
		padding: 0.875rem 1rem;
		cursor: pointer;
	}

	summary:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}

	.name {
		font: 600 1.25rem/1.2 var(--display);
	}

	.blurb {
		color: var(--muted);
		font-size: 0.9375rem;
	}

	.stage {
		position: relative;
		height: min(60svh, 32rem);
		border-top: 1px solid var(--line);
		background: #0a0a0a;
		overflow: clip;
	}

	.status {
		margin: 0;
		padding: 1rem;
		color: #d6d3d1;
	}
</style>
