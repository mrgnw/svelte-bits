<script lang="ts">
	import type { Snippet } from 'svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { MediaQuery } from 'svelte/reactivity';

	let { children, id }: { children: Snippet; id?: string } = $props();

	const reduceMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
	const duration = $derived(reduceMotion.current ? 0 : 200);
</script>

<div class="floe-subsection" {id} transition:slide={{ duration, easing: cubicOut }}>
	{@render children()}
</div>

<style>
	.floe-subsection {
		width: 100%;
		background: var(--floe-bg);
		backdrop-filter: blur(12px);
		border: 1px solid var(--floe-border);
		border-radius: var(--floe-radius-panel);
		box-shadow: var(--floe-shadow-elevated);
		padding: 0.75rem;
		box-sizing: border-box;
	}
</style>
