<script module lang="ts">
	export const viewTransitions = true
</script>

<script lang="ts">
	import type { Attachment } from 'svelte/attachments'
	import { coverSizes, mainSizes, warmPhoto } from '../internal/image.js'
	import { motionLayout, type Axis, type MotionLayout, type Tile } from './motion-layout.js'
	import { clampIndex, wrap } from '../internal/ring.js'
	import { photoAttrs } from '../internal/photo.js'
	import PhotoMorph from '../internal/PhotoMorph.svelte'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { prefersReducedMotion } from 'svelte/motion'
	import { photosOf } from '../internal/items.js'
	import type { SlideshowDesignProps } from '../types.js'

	const PROMOTION_HOLD_MS = 1000

	let { items, index: requestedIndex, onselect, reducedMotion: reducedMotionProp, paused = false }: SlideshowDesignProps = $props()
	let photos = $derived(photosOf(items))
	let index = $derived(clampIndex(requestedIndex, items.length))
	let reducedMotion = $derived(reducedMotionProp ?? prefersReducedMotion.current)

	const uid = $props.id()

	let width = $state(0)
	let height = $state(0)
	let promoting = $state(false)

	let layout = $derived(
		photos.length > 0 && width > 0 && height > 0 ? motionLayout({ width, height }, photos, index) : null,
	)

	let lastMain = -1
	let promotedFocus = false
	let named: HTMLElement[] = []
	let release: ReturnType<typeof setTimeout> | undefined

	function vtName(i: number): string {
		return `${uid}-photo-${i}`
	}

	function clearNames() {
		for (const el of named) el.style.viewTransitionName = ''
		named = []
	}

	function nameElement(el: HTMLElement, i: number) {
		el.style.viewTransitionName = vtName(i)
		named.push(el)
	}

	function settleLater() {
		clearTimeout(release)
		release = setTimeout(() => (promoting = false), PROMOTION_HOLD_MS)
	}

	function visibleArea(el: Element): number {
		const lane = el.closest('.lane')
		if (!lane) return 0
		const a = el.getBoundingClientRect()
		const b = lane.getBoundingClientRect()
		const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
		const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
		return Math.max(0, w) * Math.max(0, h)
	}

	function warmLayoutFor(i: number) {
		if (layout === null) return
		const next = motionLayout({ width, height }, photos, i)
		if (next.signature === layout.signature) return
		for (const lane of next.strips.flatMap((strip) => strip.lanes)) {
			for (const tile of lane.tiles) void warmPhoto(items[tile.i], coverSizes(photos[tile.i], tile))
		}
	}

	function promote(i: number, event: MouseEvent) {
		clearNames()
		nameElement(event.currentTarget as HTMLElement, i)
		promotedFocus = document.activeElement === event.currentTarget
		promoting = true
		warmLayoutFor(i)
		settleLater()
		onselect(i)
	}

	function followFocus(stage: HTMLElement) {
		const lost = promotedFocus && (!document.activeElement || document.activeElement === document.body)
		promotedFocus = false
		if (lost) stage.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true })
	}

	function forgetFocus(event: FocusEvent) {
		const tile = event.currentTarget as HTMLElement
		queueMicrotask(() => {
			if (tile.isConnected) promotedFocus = false
		})
	}

	function bringIntoLane(event: FocusEvent, axis: Axis, copies: number) {
		const tile = event.currentTarget as HTMLElement
		const track = tile.parentElement
		const lane = track?.parentElement
		const drift = track?.getAnimations()[0]
		if (!track || !lane || !drift || !tile.matches(':focus-visible')) return
		const [start, size] = axis === 'x' ? (['left', 'width'] as const) : (['top', 'height'] as const)
		const [tileBox, trackBox, laneBox] = [tile, track, lane].map((el) => el.getBoundingClientRect())
		const cycle = trackBox[size] / copies
		const centred = tileBox[start] - trackBox[start] - (laneBox[size] - tileBox[size]) / 2
		const shift = Math.min(Math.max(0, centred), cycle)
		drift.currentTime = (Number(drift.effect?.getComputedTiming().duration) * shift) / cycle
		tile.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
	}

	function nameBestCopy(stage: HTMLElement, i: number) {
		let best: HTMLElement | null = null
		let bestArea = -1
		for (const el of stage.querySelectorAll<HTMLElement>(`[data-i="${i}"]`)) {
			const area = visibleArea(el)
			if (area > bestArea) {
				best = el
				bestArea = area
			}
		}
		if (best) nameElement(best, i)
	}

	const nameMorphTiles =
		(main: number, current: MotionLayout | null): Attachment<HTMLElement> =>
		(stage) => {
			if (current === null) return
			const from = lastMain
			lastMain = main
			if (from !== main) followFocus(stage)
			clearNames()
			const count = photos.length
			const tiles = new Set([from, wrap(main + 1, count), wrap(main - 1, count)])
			tiles.delete(main)
			tiles.delete(-1)
			for (const i of tiles) nameBestCopy(stage, i)
		}

	function tileSizes(tile: Tile): string {
		return coverSizes(photos[tile.i], tile)
	}

	const clearReleaseOnUnmount: Attachment = () => () => clearTimeout(release)
</script>

<div
	class="stage"
	bind:clientWidth={width}
	bind:clientHeight={height}
	{@attach clearReleaseOnUnmount}
	{@attach nameMorphTiles(index, layout)}
>
	{#if layout}
		{@const main = photos[index]}
		<button
			type="button"
			class="main"
			{...photoAttrs(index, true)}
			data-main=""
			style:left="{layout.main.x}px"
			style:top="{layout.main.y}px"
			style:width="{layout.main.width}px"
			style:height="{layout.main.height}px"
			style:view-transition-name={vtName(index)}
			onclick={() => onselect(index)}
		>
			{#key main.name}
				<SlideshowImage item={main.item} sizes={mainSizes(main, { width, height })} eager priority="high" fit="contain" />
			{/key}
		</button>
		{#each layout.strips as strip, side (side)}
			<div
				class="band"
				data-axis={strip.axis}
				data-still={reducedMotion || paused || promoting || undefined}
				style:left="{strip.rect.x}px"
				style:top="{strip.rect.y}px"
				style:width="{strip.rect.width}px"
				style:height="{strip.rect.height}px"
			>
				{#each strip.lanes as lane, n (n)}
					<div class="lane">
						<div
							class={['track', { reverse: lane.reverse }]}
							style:--copies={lane.copies}
							style:--seconds="{lane.seconds.toFixed(1)}s"
						>
							{#each { length: lane.copies }, copy (copy)}
								{#each lane.tiles as tile (photos[tile.i].name)}
									{@const primary = copy === 0 && tile.primary}
									<button
										type="button"
										class="tile"
										{...primary ? photoAttrs(tile.i, false) : { 'aria-hidden': 'true' as const }}
										data-i={tile.i}
										tabindex={primary ? undefined : -1}
										onfocus={primary ? (event) => bringIntoLane(event, strip.axis, lane.copies) : undefined}
										style:width="{tile.width}px"
										style:height="{tile.height}px"
										onblur={forgetFocus}
										onclick={(event) => promote(tile.i, event)}
									>
										<SlideshowImage item={items[tile.i]} sizes={tileSizes(tile)} priority="low" />
									</button>
								{/each}
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{/each}
	{/if}
</div>
<PhotoMorph />

<style>
	.stage {
		position: absolute;
		inset: 0;
	}

	button {
		display: block;
		flex: none;
		padding: 0;
		border: 0;
		background: #161616;
		cursor: pointer;
		overflow: clip;
		view-transition-class: slideshow-photo;
	}

	.main {
		position: absolute;
		background: none;
	}

	.band {
		position: absolute;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.band[data-axis='y'] {
		flex-direction: row;
	}

	.lane {
		flex: 1;
		min-width: 0;
		min-height: 0;
		overflow: clip;
		mask-image: linear-gradient(to right, transparent, #000 24px, #000 calc(100% - 24px), transparent);
	}

	.band[data-axis='y'] .lane {
		mask-image: linear-gradient(to bottom, transparent, #000 24px, #000 calc(100% - 24px), transparent);
	}

	.track {
		display: flex;
		gap: 6px;
		width: max-content;
		height: 100%;
		padding-inline-end: 6px;
		animation: drift-x var(--seconds) linear infinite;
	}

	.band[data-axis='y'] .track {
		flex-direction: column;
		width: 100%;
		height: max-content;
		padding-inline-end: 0;
		padding-block-end: 6px;
		animation-name: drift-y;
	}

	.track.reverse {
		animation-direction: reverse;
	}

	.band[data-still] .track,
	.band:focus-within .track {
		animation-play-state: paused;
	}

	.tile {
		border-radius: 3px;
	}

	.tile :global(img) {
		opacity: 0.82;
		transition:
			opacity 200ms ease,
			scale 300ms var(--slideshow-ease, cubic-bezier(0.23, 1, 0.32, 1));
	}

	.tile:focus-visible :global(img) {
		opacity: 1;
	}

	@media (hover: hover) and (pointer: fine) {
		.band:hover .track {
			animation-play-state: paused;
		}

		.tile:hover :global(img) {
			opacity: 1;
			scale: 1.04;
		}
	}

	@keyframes drift-x {
		to {
			translate: calc(-100% / var(--copies)) 0;
		}
	}

	@keyframes drift-y {
		to {
			translate: 0 calc(-100% / var(--copies));
		}
	}
</style>
