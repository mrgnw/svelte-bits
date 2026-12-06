<script lang="ts">
	import { flushSync } from 'svelte'
	import type { Attachment } from 'svelte/attachments'
	import { cubicOut } from 'svelte/easing'
	import type { TransitionConfig } from 'svelte/transition'
	import { innerHeight, innerWidth } from 'svelte/reactivity/window'
	import { justifiedRows } from './gallery-layout.js'
	import { centered, coverPose, FULL_POSE, type Pose } from './gallery-motion.js'
	import { photoAttrs } from '../internal/photo.js'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { FADE_MS } from '../internal/fade.js'
	import { swipe } from '../internal/swipe.js'
	import { prefersReducedMotion } from 'svelte/motion'
	import { photosOf } from '../internal/items.js'
	import { clampIndex, wrap } from '../internal/ring.js'
	import type { SlideshowDesignProps } from '../types.js'

	const DRAG_FOLLOW = 0.4
	const MORPH_MS = 450
	const MIN_REVERSE = 0.4
	const NAV_MS = 180
	const THUMB_WAIT_MS = 100
	const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'

	let { items, index: requestedIndex, onselect, reducedMotion: reducedMotionProp }: SlideshowDesignProps = $props()
	let photos = $derived(photosOf(items))
	let index = $derived(clampIndex(requestedIndex, items.length))
	let reducedMotion = $derived(reducedMotionProp ?? prefersReducedMotion.current)

	let width = $state(0)
	let rows = $derived(justifiedRows(width, photos))
	let tileWidths = $derived(new Map(rows.flatMap((row) => row.tiles.map((tile) => [tile.i, tile.width]))))

	let dialog: HTMLDialogElement | undefined = $state()
	let open = $state(false)
	let lifted = $state(false)
	let flight: { closing: boolean; animations: Animation[] } | undefined
	let request: { from: number; to: number } | undefined = $state()
	let arrived: typeof request
	let shown = $derived.by(() => {
		if (request && request !== arrived && request.from === index) return request.to
		arrived = request
		return index
	})
	let photo = $derived(photos[shown])

	let frame = $derived.by(() => {
		const viewW = innerWidth.current ?? 0
		const viewH = innerHeight.current ?? 0
		if (!photo) return { width: 0, height: 0 }
		const scale = Math.min(viewW / photo.w, viewH / photo.h)
		return { width: photo.w * scale, height: photo.h * scale }
	})

	let dragX = $state(0)

	function tileSizes(i: number): string {
		return `${Math.ceil(tileWidths.get(i) ?? 0)}px`
	}

	function tileFor(i: number): HTMLElement | null | undefined {
		return dialog?.parentElement?.querySelector<HTMLElement>(`[data-tile="${i}"]`)
	}

	function part(selector: string): HTMLElement | null | undefined {
		return dialog?.querySelector<HTMLElement>(selector)
	}

	function tilePose(): Pose {
		const tile = tileFor(shown)?.getBoundingClientRect()
		if (!tile || !dialog || !photo) return FULL_POSE
		const box = centered({ width: dialog.clientWidth, height: dialog.clientHeight }, frame)
		return coverPose(tile, box, photo.focus)
	}

	function settle(closing: boolean) {
		for (const animation of flight?.animations ?? []) animation.cancel()
		flight = undefined
		if (!closing) return
		dialog?.close()
		finishClose()
	}

	function tracks(closing: boolean): [HTMLElement, Keyframe[]][] {
		const target = part(`[data-frame="${shown}"]`)
		const shade = part('.shade')
		const chrome = part('.chrome')
		const fade = [{ opacity: closing ? 1 : 0 }, { opacity: closing ? 0 : 1 }]
		if (reducedMotion) return dialog ? [[dialog, fade]] : []
		if (!target || !shade || !chrome) return []
		const poses = closing ? [FULL_POSE, tilePose()] : [tilePose(), FULL_POSE]
		return [
			[target, poses],
			[shade, [...fade]],
			[chrome, [...fade]],
		]
	}

	function currentFrame(node: HTMLElement, like: Keyframe): Keyframe {
		const style = getComputedStyle(node)
		return Object.fromEntries(Object.keys(like).map((key) => [key, style[key as keyof CSSStyleDeclaration] as string]))
	}

	function fly(closing: boolean) {
		const previous = flight
		const progress = previous?.animations[0]?.effect?.getComputedTiming().progress ?? 1
		const plan = tracks(closing)
		if (plan.length === 0) return settle(closing)
		if (previous) for (const [node, frames] of plan) frames[0] = currentFrame(node, frames[1])
		for (const animation of previous?.animations ?? []) animation.cancel()
		const options: KeyframeAnimationOptions = {
			duration: reducedMotion ? FADE_MS : MORPH_MS * Math.max(MIN_REVERSE, progress),
			easing: reducedMotion ? 'ease-out' : getComputedStyle(plan[0][0]).getPropertyValue('--slideshow-ease').trim() || EASE,
			fill: 'both',
		}
		const animations = plan.map(([node, frames]) => node.animate(frames, options))
		if (!previous) requestAnimationFrame(() => animations.forEach((animation) => (animation.currentTime = 0)))
		const mine = { closing, animations }
		flight = mine
		void Promise.all(animations.map((animation) => animation.finished)).then(
			() => flight === mine && settle(closing),
			() => {},
		)
	}

	async function thumbReady() {
		const img = part(`[data-frame="${shown}"] img`) as HTMLImageElement | null | undefined
		if (!img) return
		const wait = new Promise((resolve) => setTimeout(resolve, THUMB_WAIT_MS))
		await Promise.race([img.decode().catch(() => {}), wait])
	}

	async function openAt(i: number) {
		if (!dialog || open) return
		choose(i)
		flushSync(() => (open = true))
		await thumbReady()
		if (!open || dialog.open) return
		flushSync(() => (lifted = true))
		dialog.showModal()
		fly(false)
	}

	function finishClose() {
		flight = undefined
		flushSync(() => {
			open = false
			lifted = false
			dragX = 0
		})
		tileFor(shown)?.focus({ preventScroll: true })
	}

	function close() {
		if (!dialog?.open || flight?.closing) return
		if (!flight) tileFor(shown)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
		fly(true)
	}

	function choose(to: number) {
		request = to === index ? undefined : { from: index, to }
		onselect(to)
	}

	function step(by: number) {
		choose(wrap(shown + by, photos.length))
	}

	function navFade(_: Element): TransitionConfig {
		if (!dialog?.open || flight || reducedMotion) return { duration: 0 }
		return { duration: NAV_MS, easing: cubicOut, css: (t) => `opacity: ${t}` }
	}

	function oncancel(event: Event) {
		event.preventDefault()
		close()
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
		if (event.key === 'Escape') {
			event.preventDefault()
			close()
		} else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
			event.preventDefault()
			step(event.key === 'ArrowRight' ? 1 : -1)
		}
	}

	function onclose() {
		if (!open) return
		for (const animation of flight?.animations ?? []) animation.cancel()
		finishClose()
	}

	function onstageclick(event: MouseEvent) {
		if (event.target === event.currentTarget) close()
	}

	const followIndex: Attachment<HTMLElement> = (stage) => {
		const i = index
		if (width === 0 || dialog?.open) return
		stage.querySelector(`[data-tile="${i}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
	}
</script>

<div class="stage" bind:clientWidth={width} {@attach followIndex}>
	<div class="rows" role="list" aria-label="Photos">
		{#each rows as row (row.tiles[0].i)}
			<div class="row" style:height="{row.height}px" style:contain-intrinsic-size="auto {row.height}px">
				{#each row.tiles as tile (tile.i)}
					{@const current = tile.i === shown}
					<div class="cell" role="listitem" style:width="{tile.width}px">
						<button
							type="button"
							{...photoAttrs(tile.i, current, 'Open', { shown: false })}
							data-tile={tile.i}
							style:opacity={lifted && !reducedMotion && current ? 0 : undefined}
							onclick={() => openAt(tile.i)}
						>
							<SlideshowImage item={items[tile.i]} sizes={tileSizes(tile.i)} />
						</button>
					</div>
				{/each}
			</div>
		{/each}
	</div>

	<dialog bind:this={dialog} aria-label="Photo viewer" {oncancel} {onkeydown} {onclose}>
		{#if open && photo}
			<div
				class="viewer"
				role="presentation"
				onclick={onstageclick}
				{@attach swipe({ onstep: step, onmove: (dx) => (dragX = dx), distance: 48, slow: true, ignore: 'button' })}
			>
				<div class="shade"></div>
				{#key shown}
					<div
						class="frame"
						class:dragging={dragX !== 0}
						data-frame={shown}
						style:width="{frame.width}px"
						style:height="{frame.height}px"
						style:translate="{dragX * DRAG_FOLLOW}px 0"
						transition:navFade
					>
						<SlideshowImage item={photo.item} sizes={tileSizes(shown)} eager decorative />
						<div class="full">
							<SlideshowImage
								item={{ ...photo.item, placeholder: undefined }}
								sizes="{Math.ceil(frame.width)}px"
								eager
								priority="high"
								fallbackAlt="Photo {shown + 1} of {photos.length}"
							/>
						</div>
					</div>
				{/key}
				<div class="chrome">
					<button type="button" class="close" aria-label="Close" onclick={() => close()}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
					</button>
					<button type="button" class="prev" aria-label="Previous photo" onclick={() => step(-1)}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
					</button>
					<button type="button" class="next" aria-label="Next photo" onclick={() => step(1)}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
					</button>
					<p class="position" aria-live="polite">{shown + 1} / {photos.length}</p>
				</div>
			</div>
		{/if}
	</dialog>
</div>

<style>
	.stage {
		position: absolute;
		inset: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-gutter: stable;
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding-block-end: 80px;
	}

	.row {
		display: flex;
		gap: 2px;
		content-visibility: auto;
	}

	.cell {
		flex: none;
		height: 100%;
	}

	.cell button {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0;
		border: 0;
		background: #17171a;
		cursor: zoom-in;
		overflow: clip;
	}

	.cell button[data-main] {
		outline: 2px solid rgb(245 245 245 / 0.85);
		outline-offset: -2px;
	}

	.cell button:focus-visible {
		outline: 2px solid #f5f5f5;
		outline-offset: -4px;
		box-shadow: inset 0 0 0 4px rgb(10 10 10 / 0.6);
	}

	dialog {
		width: 100%;
		height: 100%;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: #f5f5f5;
		overflow: hidden;
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		background: none;
		overflow: hidden;
		overscroll-behavior: contain;
	}

	.shade {
		position: absolute;
		inset: 0;
		background: #050505;
		pointer-events: none;
	}

	.chrome {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.chrome button {
		pointer-events: auto;
	}

	.viewer {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		touch-action: pan-y pinch-zoom;
		user-select: none;
	}

	.frame {
		position: relative;
		grid-area: 1 / 1;
		transform-origin: 0 0;
		transition: translate 320ms var(--slideshow-ease, cubic-bezier(0.23, 1, 0.32, 1));
	}

	.frame.dragging {
		transition: none;
	}

	.full {
		position: absolute;
		inset: 0;
	}

	.viewer button {
		position: absolute;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 0;
		border-radius: 999px;
		background: rgb(10 10 10 / 0.5);
		backdrop-filter: blur(12px);
		color: inherit;
		cursor: pointer;
		opacity: 0.7;
		transition: opacity 200ms ease;
	}

	.viewer button:hover,
	.viewer button:focus-visible {
		opacity: 1;
	}

	.viewer button:focus-visible {
		outline: 2px solid #f5f5f5;
		outline-offset: -2px;
	}

	.close {
		top: max(12px, env(safe-area-inset-top));
		right: max(12px, env(safe-area-inset-right));
	}

	.prev,
	.next {
		top: 50%;
		translate: 0 -50%;
	}

	.prev {
		left: max(12px, env(safe-area-inset-left));
	}

	.next {
		right: max(12px, env(safe-area-inset-right));
	}

	@media (hover: none) {
		.prev,
		.next {
			display: none;
		}
	}

	.position {
		position: absolute;
		left: 50%;
		bottom: max(16px, env(safe-area-inset-bottom));
		translate: -50% 0;
		margin: 0;
		padding: 8px 12px;
		border-radius: 999px;
		background: rgb(10 10 10 / 0.86);
		font: 500 13px/1 system-ui, sans-serif;
		font-variant-numeric: tabular-nums;
		pointer-events: none;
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
