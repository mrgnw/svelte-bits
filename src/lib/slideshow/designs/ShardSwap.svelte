<script module lang="ts">
	export const SHARD_MS = 520
	export type SwapPart = 'shards' | 'backstop' | 'morph'
</script>

<script lang="ts">
	import type { Attachment } from 'svelte/attachments'
	import { mainSizes } from '../internal/image.js'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { FADE_MS } from '../internal/fade.js'
	import { rng, type Size } from '../internal/geometry.js'
	import { boundsOf, polygon, shardsOf, type Shard } from './shards-geometry.js'
	import type { SlideshowPhoto } from '../internal/items.js'

	const STAGGER_MS = 280
	const IN_DELAY_MS = 80
	const HOLD_EXTRA_MS = 150

	interface Tile {
		i: number
		box: Size
	}

	interface Layer extends Tile {
		kind: 'out' | 'in' | 'hold'
		shards: Shard[]
	}

	let {
		from,
		to,
		part,
		seed,
		morphMs,
		size,
		photos,
		reducedMotion,
		ondone,
	}: {
		from: Tile
		to: Tile
		part: SwapPart
		seed: number
		morphMs: number
		size: Size
		photos: readonly SlideshowPhoto[]
		reducedMotion: boolean
		ondone: () => void
	} = $props()

	const { layers, ms } = plan()

	function whole(box: Size): Shard[] {
		const points: Shard['points'] = [[0, 0], [box.width, 0], [box.width, box.height], [0, box.height]]
		return [{ points, bounds: boundsOf(points), centre: [0, 0], dx: 0, dy: 0, turn: 0, order: 0 }]
	}

	function layer(kind: Layer['kind'], { i, box }: Tile, shards = whole(box)): Layer {
		return { kind, i, box, shards }
	}

	function plan(): { layers: Layer[]; ms: number } {
		const shatterMs = reducedMotion ? FADE_MS : IN_DELAY_MS + STAGGER_MS + SHARD_MS
		if (part === 'morph') return { layers: [layer('hold', to), layer('hold', from)], ms: (reducedMotion ? FADE_MS : morphMs) + HOLD_EXTRA_MS }
		if (part === 'backstop') return { layers: [layer('hold', from)], ms: shatterMs + HOLD_EXTRA_MS }
		if (reducedMotion) return { layers: [layer('out', from)], ms: shatterMs }
		const rand = rng(seed)
		return { layers: [layer('out', from, shardsOf(from.box, rand)), layer('in', to, shardsOf(to.box, rand))], ms: shatterMs }
	}

	const settle: Attachment = () => {
		const timer = setTimeout(() => ondone(), ms)
		return () => clearTimeout(timer)
	}
</script>

<div class="swap" data-shard-swap data-hold={part !== 'shards' || undefined} {@attach settle}>
	{#each layers as layer, k (k)}
		{#each layer.shards as shard, n (n)}
			{@const { x, y, width: w, height: h } = shard.bounds}
			<span
				class="shard {layer.kind}"
				data-shard-layer={layer.kind}
				style:left="{x}px"
				style:top="{y}px"
				style:width="{w}px"
				style:height="{h}px"
				style:transform-origin="{shard.centre[0] - x}px {shard.centre[1] - y}px"
				style:--dx="{shard.dx}px"
				style:--dy="{shard.dy}px"
				style:--turn="{shard.turn}deg"
				style:--delay="{(layer.kind === 'in' ? IN_DELAY_MS : 0) + shard.order * STAGGER_MS}ms"
				style:--shard-ms="{reducedMotion ? FADE_MS : SHARD_MS}ms"
			>
				<span class="cut" style:clip-path={polygon(shard.points, [x, y])}>
					<span class="photo" style:width="{layer.box.width}px" style:height="{layer.box.height}px" style:translate="{-x}px {-y}px">
						<SlideshowImage item={photos[layer.i].item} sizes={mainSizes(photos[layer.i], size)} eager />
					</span>
				</span>
			</span>
		{/each}
	{/each}
</div>

<style>
	.swap {
		position: absolute;
		inset: 0;
		z-index: 5;
		pointer-events: none;
	}

	.shard {
		position: absolute;
		overflow: hidden;
		contain: paint;
		animation: var(--shard-ms) cubic-bezier(0.65, 0, 0.35, 1) var(--delay) both;
	}

	.swap[data-hold] {
		z-index: 0;
	}

	.cut {
		position: absolute;
		inset: 0;
	}

	.photo {
		position: absolute;
		top: 0;
		left: 0;
	}

	.shard.hold {
		animation: none;
	}

	.shard.out {
		animation-name: shard-out;
	}

	.shard.in {
		animation-name: shard-in;
		animation-timing-function: var(--slideshow-ease, cubic-bezier(0.23, 1, 0.32, 1));
	}

	@keyframes shard-out {
		to {
			opacity: 0;
			translate: var(--dx) var(--dy);
			rotate: var(--turn);
		}
	}

	@keyframes shard-in {
		from {
			opacity: 0;
			translate: calc(-1 * var(--dx)) calc(-1 * var(--dy));
			rotate: calc(-1 * var(--turn));
		}
	}
</style>
