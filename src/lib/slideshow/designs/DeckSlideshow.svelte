<script lang="ts">
	import { untrack } from 'svelte'
	import type { Attachment } from 'svelte/attachments'
	import { prefersReducedMotion, Spring } from 'svelte/motion'
	import { deal, type DealtCard, type DeckMemory, type Pose } from './deck-layout.js'
	import { coverSizes, mainSizes } from '../internal/image.js'
	import { photoAttrs } from '../internal/photo.js'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { photosOf } from '../internal/items.js'
	import { clampIndex, wrap } from '../internal/ring.js'
	import type { SlideshowDesignProps } from '../types.js'

	const FOLLOW = { stiffness: 1, damping: 1 }
	const SETTLE = { stiffness: 0.13, damping: 0.65 }
	const FLING = { stiffness: 0.012, damping: 0.35 }
	const PRECISION = 0.002
	const FLIGHT_MS = 700
	const PROJECTION_S = 0.499
	const SAMPLE_WINDOW_MS = 100
	const MAX_SAMPLES = 12
	const MIN_THROW = 110
	const THROW_SHARE = 0.4
	const MAX_DRAG_TILT = 16
	const DRAG_TILT = 0.05

	let { items, index: requestedIndex, onselect, reducedMotion: reducedMotionProp }: SlideshowDesignProps = $props()
	let photos = $derived(photosOf(items))
	let index = $derived(clampIndex(requestedIndex, items.length))
	let reducedMotion = $derived(reducedMotionProp ?? prefersReducedMotion.current)

	let width = $state(0)
	let height = $state(0)
	let flying = $state<string | null>(null)
	let dragging = $state<string | null>(null)
	let memory: DeckMemory = { main: null, anchor: null, pile: [] }
	let order: string[] = []
	let mainNode: HTMLElement | null = null
	let mainHidFocus = false
	let thrown: string | null = null
	const springs = new Map<string, Spring<Pose>>()
	const flights = new Map<string, ReturnType<typeof setTimeout>>()

	interface Drag {
		card: DealtCard
		id: number
		ox: number
		oy: number
		grip: number
		samples: [number, number, number][]
	}
	let drag: Drag | null = null

	let cards = $derived.by(() => {
		if (photos.length === 0 || width === 0 || height === 0) return []
		const dealt = deal({ width, height }, photos, index, memory, untrack(() => flying), reducedMotion)
		memory = dealt.memory
		const names = new Set(dealt.cards.map((card) => card.name))
		for (const name of springs.keys()) if (!names.has(name)) springs.delete(name)
		return inFirstSeenOrder(dealt.cards)
	})

	function inFirstSeenOrder(dealt: DealtCard[]): DealtCard[] {
		const byName = new Map(dealt.map((card) => [card.name, card]))
		const kept = order.filter((name) => byName.has(name))
		const known = new Set(kept)
		order = [...kept, ...dealt.map((card) => card.name).filter((name) => !known.has(name))]
		return order.map((name) => byName.get(name) as DealtCard)
	}

	function noteHiddenMain(event: FocusEvent) {
		mainHidFocus = event.target === mainNode && event.relatedTarget === null && !!mainNode?.matches('[hidden], [inert]')
	}

	function followMain(node: HTMLElement) {
		const previous = mainNode
		const hid = mainHidFocus
		mainNode = node
		mainHidFocus = false
		if (!previous || previous === node) return
		const active = document.activeElement
		if (active === previous || (hid && (!active || active === document.body))) node.focus({ preventScroll: true })
	}

	function springFor(card: DealtCard): Spring<Pose> {
		let spring = springs.get(card.name)
		if (!spring) {
			spring = new Spring(card.pose, { ...SETTLE, precision: PRECISION })
			springs.set(card.name, spring)
		}
		return spring
	}

	function tune(spring: Spring<Pose>, options: { stiffness: number; damping: number }) {
		spring.stiffness = options.stiffness
		spring.damping = options.damping
	}

	function rest(spring: Spring<Pose>, pose: Pose) {
		tune(spring, SETTLE)
		void spring.set(pose, { instant: reducedMotion })
	}

	function place(name: string): Attachment<HTMLElement> {
		return (node) => {
			const card = cards.find((c) => c.name === name)
			if (!card) return
			untrack(() => {
				if (card.role === 'main') followMain(node)
				const spring = springs.get(name)
				if (!spring || dragging === name) return
				if (flying === name) {
					if (card.role !== 'main') return
					flying = null
				}
				rest(spring, card.pose)
			})
		}
	}

	function land(name: string) {
		flights.delete(name)
		if (flying !== name) return
		flying = null
		const card = cards.find((c) => c.name === name)
		const spring = springs.get(name)
		if (!card || !spring) return
		if (card.role === 'main') rest(spring, card.pose)
		else void spring.set(card.pose, { instant: true })
	}

	function fling(card: DealtCard, spring: Spring<Pose>, dx: number, dy: number) {
		onselect(wrap(card.i + 1, items.length))
		if (reducedMotion) {
			void spring.set(card.pose, { instant: true })
			return
		}
		flying = card.name
		tune(spring, FLING)
		const reach = Math.hypot(width, height) * 1.5
		const from = spring.current
		void spring.set({ x: from.x + dx * reach, y: from.y + dy * reach, r: from.r + dx * 24, s: from.s })
		clearTimeout(flights.get(card.name))
		flights.set(card.name, setTimeout(() => land(card.name), FLIGHT_MS))
	}

	function releaseVelocity(samples: [number, number, number][], time: number): [number, number] {
		const recent = samples.filter(([, , t]) => time - t < SAMPLE_WINDOW_MS)
		if (recent.length < 2) return [0, 0]
		const [x0, y0, t0] = recent[0]
		const [x1, y1, t1] = recent[recent.length - 1]
		const seconds = (t1 - t0) / 1000
		if (seconds < 0.008) return [0, 0]
		return [(x1 - x0) / seconds, (y1 - y0) / seconds]
	}

	function grab(event: PointerEvent, card: DealtCard) {
		thrown = null
		if (card.role !== 'main' || drag || flying === card.name || event.button !== 0) return
		const spring = springs.get(card.name)
		if (!spring) return
		const target = event.currentTarget as HTMLElement
		target.setPointerCapture(event.pointerId)
		const bounds = target.getBoundingClientRect()
		drag = {
			card,
			id: event.pointerId,
			ox: event.clientX - spring.current.x,
			oy: event.clientY - spring.current.y,
			grip: event.clientY < bounds.top + bounds.height / 2 ? 1 : -1,
			samples: [[event.clientX, event.clientY, event.timeStamp]],
		}
		dragging = card.name
		tune(spring, FOLLOW)
	}

	function move(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.id) return
		const spring = springs.get(drag.card.name)
		if (!spring) return
		const x = event.clientX - drag.ox
		const y = event.clientY - drag.oy
		const tilt = reducedMotion ? 0 : (x - drag.card.pose.x) * DRAG_TILT * drag.grip
		const r = Math.max(-MAX_DRAG_TILT, Math.min(MAX_DRAG_TILT, tilt))
		drag.samples.push([event.clientX, event.clientY, event.timeStamp])
		if (drag.samples.length > MAX_SAMPLES) drag.samples.shift()
		void spring.set({ x, y, r, s: drag.card.pose.s }, { instant: reducedMotion })
	}

	function release(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.id) return
		const { card, samples } = drag
		drag = null
		dragging = null
		const spring = springs.get(card.name)
		if (!spring) return
		const [vx, vy] = event.type === 'pointercancel' ? [0, 0] : releaseVelocity(samples, event.timeStamp)
		const px = spring.current.x - card.pose.x + vx * PROJECTION_S
		const py = spring.current.y - card.pose.y + vy * PROJECTION_S
		const reach = Math.hypot(px, py)
		const threshold = Math.max(MIN_THROW, Math.min(card.box.width, card.box.height) * THROW_SHARE)
		if (reach > threshold) {
			thrown = card.name
			fling(card, spring, px / reach, py / reach)
		} else rest(spring, card.pose)
	}

	function choose(event: MouseEvent, card: DealtCard) {
		if (event.detail > 0 && thrown === card.name) {
			thrown = null
			return
		}
		onselect(card.i)
	}

	const clearFlightsOnUnmount: Attachment = () => () => {
		for (const flight of flights.values()) clearTimeout(flight)
		flights.clear()
	}

	function sizes(card: DealtCard): string {
		const photo = photos[card.i]
		return card.role === 'main' ? mainSizes(photo, { width, height }) : coverSizes(photo, card.view)
	}
</script>

<div class={['stage', reducedMotion && 'still']} bind:clientWidth={width} bind:clientHeight={height} onfocusout={noteHiddenMain} {@attach clearFlightsOnUnmount}>
	{#each cards as card (card.name)}
		{@const pose = springFor(card).current}
		{@const shown = card.role !== 'hidden'}
		<button
			type="button"
			class={['card', card.role, dragging === card.name && 'dragging']}
			{...photoAttrs(card.i, card.role === 'main', 'Show', { marked: shown })}
			hidden={!shown && flying !== card.name}
			inert={!shown}
			style:width="{card.box.width}px"
			style:height="{card.box.height}px"
			style:translate="{pose.x - card.box.width / 2}px {pose.y - card.box.height / 2}px"
			style:rotate="{pose.r}deg"
			style:scale={pose.s}
			style:z-index={flying === card.name ? 100 : card.z}
			style:--edge="{3 / card.pose.s}px"
			style:--lift="{1 / card.pose.s}"
			onclick={(event) => choose(event, card)}
			onpointerdown={(event) => grab(event, card)}
			onpointermove={move}
			onpointerup={release}
			onpointercancel={release}
			{@attach place(card.name)}
		>
			<SlideshowImage
				item={items[card.i]}
				sizes={sizes(card)}
				eager={card.role === 'main'}
				priority={card.role === 'main' ? 'high' : 'auto'}
			/>
		</button>
	{/each}
</div>

<style>
	.stage {
		position: absolute;
		inset: 0;
		isolation: isolate;
	}

	.card {
		position: absolute;
		top: 0;
		left: 0;
		padding: 0;
		border: 0;
		background: #ece9e2;
		cursor: pointer;
		overflow: clip;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		-webkit-touch-callout: none;
		user-select: none;
		transition: opacity 200ms ease;

		@starting-style {
			opacity: 0;
		}
	}

	.pile {
		box-shadow:
			0 0 0 var(--edge) #ece9e2,
			0 calc(6px * var(--lift)) calc(18px * var(--lift)) rgb(0 0 0 / 0.45);
	}

	.main {
		cursor: grab;
		touch-action: none;
		box-shadow:
			0 0 0 var(--edge) #ece9e2,
			0 calc(12px * var(--lift)) calc(36px * var(--lift)) rgb(0 0 0 / 0.6);
	}

	.dragging {
		cursor: grabbing;
		will-change: translate, rotate;
	}

	.still .main {
		animation: slideshow-fade var(--slideshow-fade) ease;
	}
</style>
