<script lang="ts">
	import type { Snippet } from 'svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	let { children, id }: { children: Snippet; id?: string } = $props();
</script>

<div class="floe-subsection" {id} transition:slide={{ duration: 200, easing: cubicOut }}>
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
