<script lang="ts">
	import { flushSync, tick, untrack } from 'svelte'
	import type { Attachment } from 'svelte/attachments'
	import type { Size } from '../internal/geometry.js'
	import { fitMain } from '../internal/layout.js'
	import { clampIndex, shortest, wrap } from '../internal/ring.js'
	import { glideStep } from './coverflow-glide.js'
	import { mainSizes } from '../internal/image.js'
	import { photoAttrs } from '../internal/photo.js'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { prefersReducedMotion } from 'svelte/motion'
	import { photosOf } from '../internal/items.js'
	import type { SlideshowDesignProps } from '../types.js'

	const REACH = 7
	const LOADED_REACH = 2
	const NEIGHBOR_SCALE = 0.8
	const SETTLE_MS = 150
	const ASKED_LIMIT = 8
	const SETTLE_EVENTS = ['scrollend', 'scrollsnapchange']
	const OMEGA = 15
	const MAX_STEP_S = 0.05
	const LAND_PX = 0.5
	const LAND_SPEED = 20

	let { items, index: requestedIndex, onselect, reducedMotion: reducedMotionProp }: SlideshowDesignProps = $props()
	let photos = $derived(photosOf(items))
	let index = $derived(clampIndex(requestedIndex, items.length))
	let reducedMotion = $derived(reducedMotionProp ?? prefersReducedMotion.current)

	let width = $state(0)
	let height = $state(0)
	let center = $state(untrack(() => index))
	let main = $state(untrack(() => index))
	let asked: number[] = []
	let strip: HTMLElement | undefined
	let gliding = $state(false)
	let inPage = $state(false)
	let glide: { slot: number; x: number; v: number; last: number; frame: number } | null = null

	let count = $derived(photos.length)
	let box: Size = $derived(
		height > width && !inPage
			? { width: Math.max(1, width), height: Math.max(1, height - 2 * peek(height)) }
			: { width: Math.max(1, width - 2 * peek(width)), height: Math.max(1, height) },
	)
	let slots = $derived(count === 0 ? [] : Array.from({ length: 2 * REACH + 1 }, (_, k) => center - REACH + k))

	function peek(length: number): number {
		return Math.min(72, Math.max(24, length * 0.05))
	}

	function vertical(node: HTMLElement): boolean {
		return !inPage && node.clientHeight > node.clientWidth
	}

	function pageScrolls(node: HTMLElement): boolean {
		for (let el = node.parentElement; el; el = el.parentElement) {
			const { overflowY, position } = getComputedStyle(el)
			const taller = el.scrollHeight > el.clientHeight
			if (el === document.scrollingElement) {
				const page = overflowY === 'visible' ? getComputedStyle(document.body).overflowY : overflowY
				return taller && page !== 'hidden' && page !== 'clip'
			}
			if (taller && (overflowY === 'auto' || overflowY === 'scroll')) return true
			if (position === 'fixed') return false
		}
		return false
	}

	function start(node: HTMLElement, slide: HTMLElement): number {
		return vertical(node) ? slide.offsetTop : slide.offsetLeft
	}

	function middleOf(node: HTMLElement, slide: HTMLElement): number {
		return start(node, slide) + (vertical(node) ? slide.offsetHeight : slide.offsetWidth) / 2
	}

	function scrolled(node: HTMLElement): number {
		return vertical(node) ? node.scrollTop : node.scrollLeft
	}

	function viewMiddle(node: HTMLElement): number {
		return scrolled(node) + (vertical(node) ? node.clientHeight : node.clientWidth) / 2
	}

	function scrollAxis(node: HTMLElement, position: number) {
		node.scrollTo(vertical(node) ? { top: position, behavior: 'instant' } : { left: position, behavior: 'instant' })
	}

	function slideOf(slot: number): HTMLElement | null {
		return strip?.querySelector<HTMLElement>(`[data-slot="${slot}"]`) ?? null
	}

	function positionOf(node: HTMLElement, slot: number): number | null {
		const slide = slideOf(slot)
		if (!slide) return null
		return middleOf(node, slide) - (vertical(node) ? node.clientHeight : node.clientWidth) / 2
	}

	function scrollToSlot(slot: number) {
		const position = strip ? positionOf(strip, slot) : null
		if (strip && position !== null) scrollAxis(strip, position)
	}

	function centeredSlot(node: HTMLElement): number | null {
		const middle = viewMiddle(node)
		let best: number | null = null
		let distance = Infinity
		for (const slide of node.querySelectorAll<HTMLElement>('[data-slot]')) {
			const offset = Math.abs(middleOf(node, slide) - middle)
			if (offset < distance) {
				best = Number(slide.dataset.slot)
				distance = offset
			}
		}
		return best
	}

	async function recenter(anchor: number) {
		const slide = slideOf(anchor)
		const before = slide && strip ? start(strip, slide) : null
		const from = strip ? scrolled(strip) : 0
		center = anchor
		await tick()
		if (!strip || !slide || before === null) return
		const shift = start(strip, slide) - before
		scrollAxis(strip, from + shift)
		if (glide) glide.x += shift
	}

	async function jump(slot: number) {
		stopGlide()
		center = slot
		await tick()
		scrollToSlot(slot)
	}

	function glideTo(slot: number) {
		if (!strip || reducedMotion) {
			stopGlide()
			scrollToSlot(slot)
			return
		}
		if (glide) {
			glide.slot = slot
			return
		}
		gliding = true
		glide = { slot, x: scrolled(strip), v: 0, last: performance.now(), frame: requestAnimationFrame(step) }
	}

	function step(now: number) {
		const target = glide && strip ? positionOf(strip, glide.slot) : null
		if (!glide || !strip || target === null) return stopGlide()
		const next = glideStep(glide, target, Math.min(MAX_STEP_S, (now - glide.last) / 1000), OMEGA)
		glide.x = next.x
		glide.v = next.v
		glide.last = now
		if (Math.abs(target - next.x) < LAND_PX && Math.abs(next.v) < LAND_SPEED) {
			const slot = glide.slot
			stopGlide()
			scrollAxis(strip, target)
			settle(slot)
			return
		}
		scrollAxis(strip, next.x)
		glide.frame = requestAnimationFrame(step)
	}

	function stopGlide() {
		if (glide) cancelAnimationFrame(glide.frame)
		glide = null
		gliding = false
	}

	function expected(): number {
		return asked.at(-1) ?? index
	}

	function ask(photo: number) {
		asked.push(photo)
		if (asked.length > ASKED_LIMIT) asked.shift()
		onselect(photo)
	}

	function settle(slot: number) {
		main = slot
		const photo = wrap(slot, count)
		if (photo !== expected()) ask(photo)
		if (slot !== center) void recenter(slot)
	}

	function show(slot: number) {
		if (slot === main) return
		main = slot
		ask(wrap(slot, count))
		glideTo(slot)
	}

	function follow(target: number) {
		const seen = asked.indexOf(target)
		if (seen !== -1) {
			asked.splice(0, seen + 1)
			return
		}
		asked = []
		if (count === 0 || target === wrap(main, count)) return
		const slot = main + shortest(wrap(main, count), target, count)
		main = slot
		const anchor = strip ? (centeredSlot(strip) ?? center) : center
		if (Math.abs(slot - anchor) > REACH - 1) void jump(slot)
		else if (Math.abs(slot - center) > REACH - 1) void recenter(anchor).then(() => glideTo(slot))
		else glideTo(slot)
	}

	const followIndex: Attachment = () => {
		const target = index
		untrack(() => follow(target))
	}

	const track: Attachment<HTMLElement> = (node) => untrack(() => watch(node))

	function watch(node: HTMLElement) {
		strip = node
		scrollToSlot(main)
		const resize = new ResizeObserver(() => {
			stopGlide()
			scrollToSlot(main)
		})
		resize.observe(node)
		const checkPage = () => {
			const next = pageScrolls(node)
			if (next === inPage) return
			stopGlide()
			inPage = next
			flushSync()
			scrollToSlot(main)
		}
		const page = new ResizeObserver(checkPage)
		page.observe(node)
		page.observe(document.body)
		let timer: ReturnType<typeof setTimeout> | undefined
		const onsettle = () => {
			const slot = glide ? null : centeredSlot(node)
			if (slot !== null) settle(slot)
		}
		const onscroll = () => {
			clearTimeout(timer)
			timer = setTimeout(onsettle, SETTLE_MS)
		}
		const event = SETTLE_EVENTS.find((name) => `on${name}` in HTMLElement.prototype)
		if (event) node.addEventListener(event, onsettle)
		else node.addEventListener('scroll', onscroll, { passive: true })
		let touched = { x: 0, y: 0 }
		const onwheel = (event: WheelEvent) => {
			checkPage()
			if (!inPage || Math.abs(event.deltaX) > Math.abs(event.deltaY)) stopGlide()
		}
		const ontouchstart = (event: TouchEvent) => {
			checkPage()
			if (!inPage) return stopGlide()
			touched = { x: event.touches[0].clientX, y: event.touches[0].clientY }
		}
		const ontouchmove = (event: TouchEvent) => {
			const { clientX, clientY } = event.touches[0]
			if (inPage && Math.abs(clientX - touched.x) > Math.abs(clientY - touched.y)) stopGlide()
		}
		node.addEventListener('wheel', onwheel, { passive: true })
		node.addEventListener('touchstart', ontouchstart, { passive: true })
		node.addEventListener('touchmove', ontouchmove, { passive: true })
		return () => {
			clearTimeout(timer)
			stopGlide()
			resize.disconnect()
			page.disconnect()
			if (event) node.removeEventListener(event, onsettle)
			node.removeEventListener('scroll', onscroll)
			node.removeEventListener('wheel', onwheel)
			node.removeEventListener('touchstart', ontouchstart)
			node.removeEventListener('touchmove', ontouchmove)
			strip = undefined
		}
	}
</script>

<div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
	<div
		class={['strip', { still: reducedMotion, gliding, 'in-page': inPage }]}
		role="group"
		aria-label="Photo strip"
		{@attach track}
		{@attach followIndex}
	>
		{#each slots as slot (slot)}
			{@const i = wrap(slot, count)}
			{@const photo = photos[i]}
			{@const isMain = slot === main}
			<button
				type="button"
				class="slide"
				data-slot={slot}
				{...photoAttrs(i, isMain)}
				style:--ar={photo.w / photo.h}
				onclick={() => show(slot)}
			>
				<SlideshowImage
					item={photo.item}
					sizes={isMain
						? mainSizes(photo, box)
						: `${Math.ceil(fitMain(box, photo.w, photo.h).width * NEIGHBOR_SCALE)}px`}
					eager={Math.abs(slot - main) <= LOADED_REACH}
					priority={isMain ? 'high' : 'low'}
					fit="contain"
				/>
			</button>
		{/each}
	</div>
</div>

<style>
	.stage {
		position: absolute;
		inset: 0;
		container-type: size;
	}

	.strip {
		--peek: clamp(24px, 5cqw, 72px);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: clamp(4px, 0.8cqw, 12px);
		height: 100%;
		padding-inline: 50cqw;
		overflow-x: auto;
		overflow-y: hidden;
		overscroll-behavior: contain auto;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
		touch-action: pan-x pan-y pinch-zoom;
	}

	.strip::-webkit-scrollbar {
		display: none;
	}

	.strip.gliding {
		scroll-snap-type: none;
	}

	.slide {
		flex: none;
		width: min(100cqw - 2 * var(--peek), 100cqh * var(--ar));
		aspect-ratio: var(--ar);
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		scroll-snap-align: center;
		-webkit-tap-highlight-color: transparent;
	}

	@container (orientation: portrait) {
		.strip:not(.in-page) {
			--peek: clamp(24px, 5cqh, 72px);
			flex-direction: column;
			gap: clamp(4px, 0.8cqh, 12px);
			padding-inline: 0;
			padding-block: 50cqh;
			overflow-x: hidden;
			overflow-y: auto;
			overscroll-behavior: auto contain;
			scroll-snap-type: y mandatory;
			touch-action: pan-y pinch-zoom;
		}

		.strip:not(.in-page) .slide {
			width: min(100cqw, (100cqh - 2 * var(--peek)) * var(--ar));
		}
	}

	.slide[data-main] {
		cursor: default;
	}

	@keyframes recede {
		0% {
			transform: perspective(1600px) translateX(-50%) rotateY(22deg) translateX(50%);
			opacity: 0.5;
		}
		50% {
			transform: perspective(1600px) translateX(-50%) rotateY(0deg) translateX(50%);
			opacity: 1;
		}
		50.01% {
			transform: perspective(1600px) translateX(50%) rotateY(0deg) translateX(-50%);
		}
		100% {
			transform: perspective(1600px) translateX(50%) rotateY(-22deg) translateX(-50%);
			opacity: 0.5;
		}
	}

	@keyframes recede-block {
		0% {
			transform: perspective(1600px) translateY(-50%) rotateX(-22deg) translateY(50%);
			opacity: 0.5;
		}
		50% {
			transform: perspective(1600px) translateY(-50%) rotateX(0deg) translateY(50%);
			opacity: 1;
		}
		50.01% {
			transform: perspective(1600px) translateY(50%) rotateX(0deg) translateY(-50%);
		}
		100% {
			transform: perspective(1600px) translateY(50%) rotateX(22deg) translateY(-50%);
			opacity: 0.5;
		}
	}

	@keyframes dim {
		0%,
		100% {
			opacity: 0.5;
		}
		50% {
			opacity: 1;
		}
	}

	@supports ((animation-timeline: view()) and (animation-range: entry)) {
		.slide :global(img) {
			animation: recede linear both;
			animation-timeline: view(inline);
		}

		.still .slide :global(img) {
			animation: dim linear both;
			animation-timeline: view(inline);
		}

		@container (orientation: portrait) {
			.strip:not(.in-page) .slide :global(img) {
				animation: recede-block linear both;
				animation-timeline: view(block);
			}

			.strip.still:not(.in-page) .slide :global(img) {
				animation: dim linear both;
				animation-timeline: view(block);
			}
		}
	}
</style>
