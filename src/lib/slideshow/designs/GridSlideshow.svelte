<script module lang="ts">
	export const viewTransitions = true
</script>

<script lang="ts">
	import { gridSlots } from './grid-layout.js'
	import { coverSizes, mainSizes } from '../internal/image.js'
	import { photoAttrs } from '../internal/photo.js'
	import PhotoMorph from '../internal/PhotoMorph.svelte'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { prefersReducedMotion } from 'svelte/motion'
	import { photosOf } from '../internal/items.js'
	import { clampIndex } from '../internal/ring.js'
	import type { SlideshowDesignProps } from '../types.js'

	let { items, index: requestedIndex, onselect, reducedMotion: reducedMotionProp }: SlideshowDesignProps = $props()
	let photos = $derived(photosOf(items))
	let index = $derived(clampIndex(requestedIndex, items.length))
	let reducedMotion = $derived(reducedMotionProp ?? prefersReducedMotion.current)

	const uid = $props.id()

	let width = $state(0)
	let height = $state(0)

	let slots = $derived(gridSlots({ width, height }, photos, index))
</script>

<div class="stage" class:reduced={reducedMotion} bind:clientWidth={width} bind:clientHeight={height}>
	{#each slots as { i, rect } (i)}
		{@const main = i === index}
		<button
			type="button"
			{...photoAttrs(i, main)}
			style:view-transition-name="{uid}-photo-{i}"
			style:left="{rect.x}px"
			style:top="{rect.y}px"
			style:width="{rect.width}px"
			style:height="{rect.height}px"
			onclick={() => onselect(i)}
		>
			<SlideshowImage
				item={items[i]}
				sizes={main ? mainSizes(photos[i], { width, height }) : coverSizes(photos[i], rect)}
				eager={main}
				priority={main ? 'high' : 'low'}
				fit={main ? 'contain' : 'cover'}
			/>
		</button>
	{/each}
</div>
<PhotoMorph />

<style>
	.stage {
		position: absolute;
		inset: 0;
	}

	button {
		position: absolute;
		padding: 0;
		border: 0;
		border-radius: 2px;
		background: #17171a;
		cursor: pointer;
		overflow: clip;
		opacity: 0.72;
		transition: opacity 200ms ease;
		view-transition-class: slideshow-photo grid-photo;
	}

	button[data-main] {
		border-radius: 0;
		background: none;
		cursor: default;
		opacity: 1;
	}

	button:focus-visible {
		opacity: 1;
	}

	.reduced button[data-main] {
		animation: slideshow-fade var(--slideshow-fade) ease;
	}

	@media (hover: hover) and (pointer: fine) {
		button:hover {
			opacity: 1;
		}
	}

	:global {
		::view-transition {
			pointer-events: none;
		}

		::view-transition-image-pair(.grid-photo) {
			overflow: clip;
			border-radius: 2px;
		}
	}
</style>
