<script lang="ts">
	import type { Snippet } from 'svelte';
	import { FloeController, setFloeController } from './controller.svelte.js';
	import type { FloeExpand } from './types.js';

	type Props = {
		expand?: FloeExpand;
		dismissable?: boolean;
		children: Snippet;
	};

	let { expand = 'single', dismissable = true, children }: Props = $props();

	const controller = new FloeController(expand);
	setFloeController(controller);

	let el: HTMLDivElement;

	function onWindowPointerDown(event: PointerEvent) {
		if (!dismissable) return;
		const target = event.target;
		if (el && target instanceof Node && !el.contains(target)) {
			controller.closeAll();
		}
	}

	function onWindowKeyDown(event: KeyboardEvent) {
		if (dismissable && event.key === 'Escape') controller.closeAll();
	}
</script>

<svelte:window onpointerdown={onWindowPointerDown} onkeydown={onWindowKeyDown} />

<div class="floe" bind:this={el}>
	{@render children()}
</div>

<style>
	.floe {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.25rem;
		max-width: 100%;
	}
</style>
