import { assertUniqueIds } from './internal/items.js'
import { clampIndex, wrap } from './internal/ring.js'
import { mulberry32 } from './internal/shuffle.js'
import type { SlideshowItem } from './types.js'

const DEFAULT_INTERVAL_MS = 4000

export interface GalleryControllerOptions {
	items?: readonly SlideshowItem[]
	index?: number
	playing?: boolean
	interval?: number
	onchange?: (index: number) => void
}

export interface GalleryController {
	items: readonly SlideshowItem[]
	readonly order: readonly number[]
	readonly orderedItems: readonly SlideshowItem[]
	readonly shuffled: boolean
	index: number
	playing: boolean
	interval: number
	onchange: ((index: number) => void) | undefined
	next(): void
	previous(): void
	first(): void
	last(): void
	select(target: number | string): void
	play(): void
	pause(): void
	toggle(): void
	shuffleOrder(seed?: number): void
	restoreOrder(): void
}

export interface StageDriver {
	prepare(index: number): Promise<void>
	commit(index: number, apply: () => boolean): Promise<void>
}

export interface StageHooks {
	drive(driver: StageDriver): () => void
	watch(resumeAfter: number): { setOnScreen(on: boolean): void; release(): void }
}

const hooks = new WeakMap<GalleryController, StageHooks>()

export function stageHooks(controller: GalleryController): StageHooks {
	const found = hooks.get(controller)
	if (!found) throw new Error('slideshow: not a gallery controller; use createGalleryController')
	return found
}

function assertInterval(ms: number) {
	if (!(Number.isFinite(ms) && ms > 0)) throw new RangeError(`slideshow: interval must be a positive number of ms, got ${ms}`)
}

function identity(count: number): number[] {
	return Array.from({ length: count }, (_, i) => i)
}

export function shuffledOrder(count: number, seed: number, keep?: { source: number; at: number }): number[] {
	const random = mulberry32(seed)
	const order = identity(count)
	for (let i = count - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1))
		;[order[i], order[j]] = [order[j], order[i]]
	}
	if (keep) {
		const from = order.indexOf(keep.source)
		;[order[from], order[keep.at]] = [order[keep.at], order[from]]
	}
	return order
}

function randomSeed(): number {
	return Math.floor(Math.random() * 2 ** 32)
}

export function createGalleryController(options: GalleryControllerOptions = {}): GalleryController {
	const initialItems = options.items ?? []
	if (import.meta.env?.DEV) assertUniqueIds(initialItems)
	const initialInterval = options.interval ?? DEFAULT_INTERVAL_MS
	assertInterval(initialInterval)

	let items = $state.raw(initialItems)
	let order: readonly number[] = $state.raw(identity(initialItems.length))
	let seed: number | undefined = $state()
	let index = $state(clampIndex(Math.trunc(options.index ?? 0), initialItems.length))
	let playing = $state(options.playing ?? false)
	let interval = $state(initialInterval)
	const orderedItems = $derived(order.map((source) => items[source]))

	let onchange = options.onchange
	let driver: StageDriver | undefined
	let generation = 0
	let wanted: number | undefined
	let onScreen = false
	let resumeAfter = 0
	let timer: ReturnType<typeof setInterval> | undefined
	let resume: ReturnType<typeof setTimeout> | undefined

	const target = () => wanted ?? index

	function invalidate() {
		generation += 1
		wanted = undefined
	}

	async function request(i: number) {
		const count = order.length
		if (count === 0) return
		const next = wrap(i, count)
		if (next === target()) return
		const ticket = ++generation
		if (next === index) {
			wanted = undefined
			return
		}
		wanted = next
		let changed = false
		const apply = () => {
			if (ticket !== generation) return false
			wanted = undefined
			changed = index !== next
			index = next
			return true
		}
		try {
			const stage = driver
			if (stage) await stage.prepare(next)
			if (ticket !== generation) return
			if (stage) await stage.commit(next, apply)
			else apply()
		} catch (error) {
			console.error('slideshow: could not show photo', next, error)
			if (ticket === generation) wanted = undefined
		}
		if (changed && ticket === generation) onchange?.(next)
	}

	function stopTimer() {
		clearInterval(timer)
		clearTimeout(resume)
		timer = undefined
		resume = undefined
	}

	function startTimer() {
		clearInterval(timer)
		timer = undefined
		if (resume !== undefined) return
		if (playing && onScreen && order.length > 1) timer = setInterval(() => void request(target() + 1), interval)
	}

	function interact() {
		if (!playing) return
		if (resumeAfter <= 0) return startTimer()
		stopTimer()
		resume = setTimeout(() => {
			resume = undefined
			startTimer()
		}, resumeAfter)
	}

	function navigate(i: number) {
		interact()
		void request(i)
	}

	function setPlaying(on: boolean) {
		playing = on
		stopTimer()
		startTimer()
	}

	const api: GalleryController = {
		get items() {
			return items
		},
		set items(next) {
			if (next === items) return
			if (import.meta.env?.DEV) assertUniqueIds(next)
			invalidate()
			items = next
			order = seed === undefined ? identity(next.length) : shuffledOrder(next.length, seed)
			index = clampIndex(index, next.length)
			if (order.length < 2) {
				clearInterval(timer)
				timer = undefined
			} else if (timer === undefined) startTimer()
		},
		get order() {
			return order
		},
		get orderedItems() {
			return orderedItems
		},
		get shuffled() {
			return seed !== undefined
		},
		get index() {
			return index
		},
		set index(next) {
			invalidate()
			index = clampIndex(Math.trunc(next), order.length)
		},
		get playing() {
			return playing
		},
		set playing(on) {
			setPlaying(on)
		},
		get interval() {
			return interval
		},
		set interval(ms) {
			assertInterval(ms)
			interval = ms
			if (timer !== undefined) startTimer()
		},
		get onchange() {
			return onchange
		},
		set onchange(handler) {
			onchange = handler
		},
		next: () => navigate(target() + 1),
		previous: () => navigate(target() - 1),
		first: () => navigate(0),
		last: () => navigate(order.length - 1),
		select(choice) {
			if (typeof choice === 'number') return navigate(Math.trunc(choice))
			const at = orderedItems.findIndex((item) => item.id === choice)
			if (at < 0) throw new Error(`slideshow: no item with id "${choice}"`)
			navigate(at)
		},
		play: () => setPlaying(true),
		pause: () => setPlaying(false),
		toggle: () => setPlaying(!playing),
		shuffleOrder(next = randomSeed()) {
			invalidate()
			const keep = order.length > 0 ? { source: order[index], at: index } : undefined
			seed = next
			order = shuffledOrder(order.length, next, keep)
		},
		restoreOrder() {
			if (seed === undefined) return
			invalidate()
			const source = order[index] ?? 0
			seed = undefined
			order = identity(order.length)
			index = source
		},
	}
	hooks.set(api, {
		drive(next) {
			if (driver) throw new Error('slideshow: a gallery controller drives one stage at a time')
			driver = next
			return () => {
				if (driver !== next) return
				driver = undefined
				invalidate()
			}
		},
		watch(holdMs) {
			resumeAfter = holdMs
			return {
				setOnScreen(on) {
					onScreen = on
					startTimer()
				},
				release() {
					onScreen = false
					stopTimer()
				},
			}
		},
	})

	return api
}
