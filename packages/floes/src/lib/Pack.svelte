<!-- src/lib/Pack.svelte -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DEV } from 'esm-env';
	import { getFloesOptional } from './registry.svelte.js';
	import type { PackPosition } from './types.js';

	type Props = {
		id?: string;
		position?: PackPosition;
		mobilePosition?: PackPosition;
		children?: Snippet;
	};

	let { id = 'default', position = 'top-right', mobilePosition, children }: Props = $props();

	const registry = getFloesOptional();
	const dynamic = $derived(registry?.forPack(id) ?? []);

	$effect(() => {
		if (!DEV) return;
		const claimed = ((globalThis as Record<string, unknown>).__floePackIds ??=
			new Set<string>()) as Set<string>;
		if (claimed.has(id)) {
			console.error(`[floes] duplicate Pack id "${id}" — each pack must have a unique id.`);
		}
		claimed.add(id);
		return () => claimed.delete(id);
	});
</script>

<div
	class="floe-pack floe-pack--{position}"
	class:floe-pack--m={mobilePosition}
	data-mobile={mobilePosition}
>
	{@render children?.()}
	{#each dynamic as floe (floe.id)}
		{@render floe.snippet()}
	{/each}
</div>

<style>
	.floe-pack {
		position: fixed;
		z-index: 30;
		display: flex;
		flex-direction: column;
		gap: var(--floe-gap);
		pointer-events: none;
	}
	.floe-pack > :global(*) {
		pointer-events: auto;
		max-width: calc(100vw - 2.5rem);
	}
	.floe-pack--top-right {
		top: 1rem;
		right: 1.25rem;
		align-items: flex-end;
	}
	.floe-pack--bottom-right {
		bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
		right: 0.75rem;
		align-items: flex-end;
		flex-direction: column-reverse;
	}
	.floe-pack--bottom-center {
		bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
		left: 50%;
		translate: -50% 0;
		align-items: center;
		flex-direction: column-reverse;
	}
	.floe-pack--top-left {
		top: 1rem;
		left: 1.25rem;
		align-items: flex-start;
	}
	.floe-pack--bottom-left {
		bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
		left: 0.75rem;
		align-items: flex-start;
		flex-direction: column-reverse;
	}

	/* Responsive auto-reposition: CSS-only, SSR-safe. Mobile anchor via data-mobile. */
	@media (max-width: 640px) {
		.floe-pack--m[data-mobile='top-right'] {
			inset: 1rem 1.25rem auto auto;
			align-items: flex-end;
			flex-direction: column;
			translate: none;
		}
		.floe-pack--m[data-mobile='bottom-right'] {
			inset: auto 0.75rem calc(0.75rem + env(safe-area-inset-bottom, 0px)) auto;
			align-items: flex-end;
			flex-direction: column-reverse;
			translate: none;
		}
		.floe-pack--m[data-mobile='bottom-center'] {
			inset: auto auto calc(0.75rem + env(safe-area-inset-bottom, 0px)) 50%;
			align-items: center;
			flex-direction: column-reverse;
			translate: -50% 0;
		}
		.floe-pack--m[data-mobile='top-left'] {
			inset: 1rem auto auto 1.25rem;
			align-items: flex-start;
			flex-direction: column;
			translate: none;
		}
		.floe-pack--m[data-mobile='bottom-left'] {
			inset: auto auto calc(0.75rem + env(safe-area-inset-bottom, 0px)) 0.75rem;
			align-items: flex-start;
			flex-direction: column-reverse;
			translate: none;
		}
	}
</style>
