<script lang="ts" generics="D extends string">
	import type { DesignController } from './design-controller.svelte.js'
	import { DESIGN_CONTROL_LABELS, type DesignControlLabels } from './labels.js'

	let {
		controller,
		labels,
	}: {
		controller: DesignController<D>
		labels?: Partial<DesignControlLabels<D>>
	} = $props()

	let text = $derived({ ...DESIGN_CONTROL_LABELS, ...labels })
	let names: Partial<Record<D, string>> = $derived(text.designs)
</script>

<div class="designs" role="group" aria-label={text.picker} data-design-controls>
	{#each controller.designs as name (name)}
		<button type="button" class="design" aria-pressed={controller.shown === name} onclick={() => controller.pick(name)}>
			{names[name] ?? name}
		</button>
	{/each}
	<button
		type="button"
		class="shuffle"
		aria-label={text.shuffle}
		aria-pressed={controller.shuffle}
		onclick={() => controller.toggleShuffle()}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
		</svg>
	</button>
</div>

<style>
	.designs {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 2px 4px;
	}

	button {
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	button:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: -2px;
	}

	.design {
		min-width: 44px;
		min-height: 44px;
		padding-inline: 8px;
		border-radius: 6px;
		opacity: 0.6;
	}

	.design[aria-pressed='true'],
	.design:hover {
		opacity: 1;
	}

	.shuffle {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 999px;
		opacity: 0.6;
	}

	.shuffle:hover {
		background: rgb(255 255 255 / 0.12);
	}

	.shuffle[aria-pressed='true'] {
		opacity: 1;
		background: rgb(255 255 255 / 0.2);
	}

	.shuffle[aria-pressed='true']::after {
		content: '';
		position: absolute;
		bottom: 5px;
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: currentColor;
	}

	svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
