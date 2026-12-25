<script lang="ts">
	import { quintOut } from 'svelte/easing'
	import type { Attachment } from 'svelte/attachments'
	import { coverSizes, mainSizes } from '../internal/image.js'
	import { photoAttrs } from '../internal/photo.js'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { FADE_MS } from '../internal/fade.js'
	import { rng, type Size } from '../internal/geometry.js'
	import { createRotation, ease, step, type Drift, type Rotation } from './slivers-drift.js'
	import { crossed, lanesOf, limitsOf, lineCount, peekOf, toLocal, windowOf, type Lane } from './slivers-geometry.js'
	import { sliversLayout, type Placed, type Sliver, type SliversLayout } from './slivers-layout.js'
	import type { ShardTransition } from './shards-geometry.js'
	import ShardSwap, { SHARD_MS, type SwapPart } from './ShardSwap.svelte'
	import { prefersReducedMotion } from 'svelte/motion'
	import { photosOf } from '../internal/items.js'
	import { clampIndex } from '../internal/ring.js'
	import type { SlideshowDesignProps } from '../types.js'

	const MOVE_MS = 450
	const FRAME_MAX_MS = 100
	const HELD = '.sliver:hover, .sliver:focus-visible'
	const KEPT_SWAPS = 2

	interface Swap {
		id: number
		from: Placed
		to: Placed
		part: SwapPart
		seed: number
	}

	interface Cell {
		p: Placed
		lanes: Lane[]
		stacked: boolean
		rotation: Rotation | null
	}

	let {
		items,
		index: requestedIndex,
		onselect,
		reducedMotion: reducedMotionProp,
		paused = false,
		drift = 'off',
		seed,
		shards = false,
		transition = 'morph',
	}: SlideshowDesignProps & { drift?: Drift; seed?: number; shards?: boolean; transition?: ShardTransition } = $props()
	let photos = $derived(photosOf(items))
	let index = $derived(clampIndex(requestedIndex, items.length))
	let reducedMotion = $derived(reducedMotionProp ?? prefersReducedMotion.current)

	const base = Math.floor(Math.random() * 2 ** 31)
	let clicked: number | null = null
	let last: SliversLayout | null = null
	let history: Swap[] = []
	let count = 0

	let width = $state(0)
	let height = $state(0)
	let moved = $state.raw<{ layout: NonNullable<typeof layout>; angles: number[] } | null>(null)

	let layout = $derived(
		photos.length > 0 && width > 0 && height > 0 ? sliversLayout({ width, height }, photos, index) : null,
	)
	let lanes = $derived(layout ? lanesOf(layout) : [])
	let salt = $derived(
		(seed ?? base) + index * 7919 + (layout?.slivers.length ?? 0) * 31 + Math.round(width) * 3 + Math.round(height),
	)
	let rotation = $derived(
		layout && !layout.edge && layout.perLane >= 2 && (shards || drift !== 'off')
			? createRotation(limitsOf(lanes), layout.perLane - 1, salt, shards ? (drift === 'sync' ? 'sync' : 'random') : 'rest')
			: null,
	)
	let cells: Cell[] = $derived(layout ? layout.placed.map((p) => ({ p, lanes, stacked: layout.stacked, rotation })) : [])
	let live = $derived(moved && moved.layout === layout ? moved : null)
	let angles = $derived(live?.angles ?? rotation?.start ?? Array(layout ? lineCount(layout) : 0).fill(0))
	let swaps = $derived.by(() => track(layout))
	let done = $state.raw<number[]>([])
	let visible = $derived(swaps.filter((swap) => !done.includes(swap.id)))
	let snapTo = $derived(visible.findLast((swap) => swap.part === 'shards')?.to.i ?? null)

	function kindOf(target: number): 'morph' | 'shards' {
		if (transition !== 'auto') return transition
		return clicked === target ? 'morph' : 'shards'
	}

	function track(next: SliversLayout | null): Swap[] {
		const before = last
		last = next
		if (!before || !next || before.main.i === next.main.i) return history
		const kind = kindOf(next.main.i)
		clicked = null
		const added =
			kind === 'morph'
				? [swapOf('morph', before.main, next.main)]
				: [swapOf('shards', before.main, next.main), swapOf('backstop', before.main, next.main)]
		history = [...history, ...added].slice(-2 * KEPT_SWAPS)
		return history
	}

	function swapOf(part: SwapPart, from: Placed, to: Placed): Swap {
		count += 1
		return { id: count, from, to, part, seed: salt + count * 104729 }
	}

	function finish(id: number) {
		done = [...done.slice(1 - 4 * KEPT_SWAPS), id]
	}

	function select(i: number) {
		clicked = i
		onselect(i)
	}

	function rect(box: Size): string {
		return `polygon(0px 0px, ${box.width}px 0px, ${box.width}px ${box.height}px, 0px ${box.height}px)`
	}

	function viewOf(p: Placed): { clip: string; peek: string; crossed: boolean } {
		if (p.main || !layout) return { clip: rect(p.box), peek: rect(p.box), crossed: false }
		const s = p as Sliver
		return {
			clip: toLocal(s, windowOf(lanes, s, layout.stacked, angles)),
			peek: toLocal(s, peekOf(lanes, s, layout.stacked, angles)),
			crossed: crossed(lanes, s, angles),
		}
	}

	function sizesOf(p: Placed): string {
		if (p.main) return mainSizes(photos[p.i], { width, height })
		return coverSizes(photos[p.i], (p as Sliver).reach)
	}

	function rotateWith(target: SliversLayout, rot: Rotation | null, mode: Drift, still: boolean): Attachment<HTMLElement> {
		return (node) => {
			if (mode === 'off' || still || !rot) return
			let clock = 0
			let last = performance.now()
			let held = false
			let dirty = false
			const mark = () => (dirty = true)
			const loop = (now: number) => {
				frame = requestAnimationFrame(loop)
				const dt = Math.min(now - last, FRAME_MAX_MS)
				last = now
				if (dirty) held = node.querySelector(HELD) !== null
				dirty = false
				if (held || paused) return
				clock += dt
				if (step(rot, mode, clock)) moved = { layout: target, angles: [...rot.angles] }
			}
			let frame = requestAnimationFrame(loop)
			const events = ['pointerover', 'pointerout', 'focusin', 'focusout']
			for (const name of events) node.addEventListener(name, mark)
			return () => {
				cancelAnimationFrame(frame)
				for (const name of events) node.removeEventListener(name, mark)
			}
		}
	}

	function edge(_node: HTMLElement, { x, y, main }: { x: number; y: number; main: boolean }) {
		if (reducedMotion) return { duration: FADE_MS, css: (t: number) => `opacity: ${t}` }
		if (shards && !main) return { duration: 0 }
		return {
			duration: MOVE_MS,
			easing: quintOut,
			css: (t: number, u: number) => `opacity: ${t}; translate: ${u * x}px ${u * y}px`,
		}
	}

	function leave(node: HTMLElement, params: { x: number; y: number; main: boolean }) {
		if (!params.main) return edge(node, params)
		node.removeAttribute('data-main')
		node.removeAttribute('aria-current')
		const ms = reducedMotion ? FADE_MS : MOVE_MS
		return { duration: ms, css: (t: number) => `z-index: 3; opacity: ${Math.min(1, t * 3)}` }
	}

	function hidden(p: Placed): boolean {
		if (!layout || snapTo !== layout.main.i) return false
		const { width: w, height: h } = layout.main.box
		return p.frame.x + p.frame.width <= w && p.frame.y + p.frame.height <= h
	}

	function assemble(_node: HTMLElement, { p, lanes, stacked, rotation }: Cell) {
		if (!shards || reducedMotion || p.main || !rotation || hidden(p)) return { duration: 0 }
		const s = p as Sliver
		const now = [...rotation.angles]
		const rand = rng(salt + p.i * 7)
		const from = rotation.limits.map((limit) => (rand() * 2 - 1) * limit)
		return {
			duration: SHARD_MS,
			easing: ease,
			css: (t: number) => {
				const at = from.map((a, k) => a + (now[k] - a) * t)
				return `opacity: ${Math.min(1, t * 2)}; clip-path: ${toLocal(s, windowOf(lanes, s, stacked, at))}`
			},
		}
	}
</script>

<div
	class="stage"
	data-reduced={reducedMotion || undefined}
	style:--ms="{MOVE_MS}ms"
	bind:clientWidth={width}
	bind:clientHeight={height}
>
	{#if layout}
		{@const { stacked, pitch } = layout}
		<div class="strip" {@attach rotateWith(layout, rotation, drift, reducedMotion)}>
			{#each cells as cell (photos[cell.p.i].name)}
				{@const p = cell.p}
				{@const { i, main, box, frame, shift, scale } = p}
				{@const view = viewOf(p)}
				<button
					type="button"
					class={main ? 'main' : 'sliver'}
					{...photoAttrs(i, main)}
					data-crossed={view.crossed || undefined}
					data-snap={(main && snapTo === i) || undefined}
					style:width="{frame.width}px"
					style:height="{frame.height}px"
					style:transform="translate({frame.x}px, {frame.y}px)"
					in:edge={{ x: main || stacked ? 0 : pitch, y: main || !stacked ? 0 : pitch, main }}
					out:leave={{ x: main || stacked ? 0 : pitch, y: main || !stacked ? 0 : pitch, main }}
					onclick={() => select(i)}
				>
					<span
						class="slice"
						transition:assemble={cell}
						style:width="{box.width}px"
						style:height="{box.height}px"
						style:transform="translate({shift.x}px, {shift.y}px) scale({scale})"
						style:--clip={view.clip}
						style:--peek={view.peek}
						style:--clip-t={live ? '0s' : undefined}
					>
						<SlideshowImage
							item={items[i]}
							sizes={sizesOf(p)}
							eager={main}
							priority={main ? 'high' : 'auto'}
						/>
					</span>
				</button>
			{/each}
		</div>
		{#each visible.toReversed() as swap (swap.id)}
			<ShardSwap
				from={swap.from}
				to={swap.to}
				part={swap.part}
				seed={swap.seed}
				morphMs={shards ? Math.max(MOVE_MS, SHARD_MS) : MOVE_MS}
				size={{ width, height }}
				{photos}
				{reducedMotion}
				ondone={() => finish(swap.id)}
			/>
		{/each}
	{/if}
</div>

<style>
	.stage {
		--move: var(--ms) var(--slideshow-ease, cubic-bezier(0.23, 1, 0.32, 1));
		--hover: 160ms ease;
		position: absolute;
		inset: 0;
		isolation: isolate;
	}

	.strip {
		display: contents;
	}

	button {
		position: absolute;
		top: 0;
		left: 0;
		padding: 0;
		border: 0;
		background: none;
		pointer-events: none;
		transition:
			transform var(--move),
			z-index var(--settle, 0s) steps(2, jump-both);
		-webkit-tap-highlight-color: transparent;
	}

	button:global([inert]) {
		z-index: 0;
	}

	.main {
		z-index: 4;
		cursor: default;
	}

	.sliver {
		--settle: var(--ms);
		z-index: 1;
		cursor: pointer;
	}

	.sliver[data-crossed] {
		--settle: 0s;
		z-index: 2;
	}

	.slice {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: 0 0;
		clip-path: var(--clip);
		pointer-events: auto;
		transition:
			transform var(--move),
			clip-path var(--clip-t, var(--move)),
			filter var(--move);
	}

	.sliver .slice {
		filter: brightness(0.75);
	}

	.stage[data-reduced] button,
	.stage[data-reduced] .slice,
	button[data-snap],
	button[data-snap] .slice {
		transition: none;
	}

	.stage[data-reduced] .main {
		animation: slideshow-fade var(--slideshow-fade) ease;
	}

	@media (hover: hover) and (pointer: fine) {
		.sliver:hover {
			--settle: 0s;
			z-index: 3;
		}

		.sliver:hover .slice {
			clip-path: var(--peek);
			filter: none;
			transition:
				transform var(--move),
				clip-path var(--move),
				filter var(--hover);
		}
	}

	button:focus-visible {
		outline: none;
		filter: drop-shadow(2px 0 0 #f5f5f5) drop-shadow(-2px 0 0 #f5f5f5) drop-shadow(0 2px 0 #f5f5f5)
			drop-shadow(0 -2px 0 #f5f5f5);
	}

	.sliver:focus-visible {
		z-index: 3;
	}

	.sliver:focus-visible .slice {
		filter: none;
	}
</style>
