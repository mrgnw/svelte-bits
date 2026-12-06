import { loadModule, PUBLIC_DESIGNS, readyModule, type DesignModule, type DesignRegistry } from './internal/load-design.js'
import { assertWeights, DEFAULT_WEIGHTS, mulberry32, pickDesign, type DesignWeights } from './internal/shuffle.js'
import type { SlideshowDesign } from './types.js'

export interface DesignSelection<D extends string = SlideshowDesign> {
	design: D
	shuffle: boolean
}

export interface DesignControllerOptions<D extends string = SlideshowDesign> {
	designs?: DesignRegistry<D>
	design?: NoInfer<D>
	shuffle?: boolean
	weights?: DesignWeights<NoInfer<D>>
	seed?: number
	onchange?: (selection: DesignSelection<D>) => void
}

export interface DesignController<D extends string = SlideshowDesign> {
	readonly designs: readonly D[]
	design: D
	readonly shown: D
	readonly displayed: D | undefined
	readonly loading: D | undefined
	readonly failed: D | undefined
	shuffle: boolean
	weights: DesignWeights<D>
	pick(design: D): void
	drawNext(): D
	toggleShuffle(): void
}

export interface DesignHooks {
	readonly module: DesignModule | undefined
	committed(): void
	preload(): void
}

const hooks = new WeakMap<object, DesignHooks>()

export function designHooks(controller: DesignController<string>): DesignHooks {
	const found = hooks.get(controller)
	if (!found) throw new Error('slideshow: not a design controller; use createDesignController')
	return found
}

function frozenCopy<D extends string>(weights: DesignWeights<D>): DesignWeights<D> {
	return Object.freeze({ ...weights })
}

function defaultWeights<D extends string>(designs: readonly D[]): DesignWeights<D> {
	const known: Readonly<Record<string, number>> = DEFAULT_WEIGHTS
	return Object.fromEntries(designs.map((design) => [design, known[design] ?? 1])) as DesignWeights<D>
}

export function createDesignController<D extends string = SlideshowDesign>(options: DesignControllerOptions<D> = {}): DesignController<D> {
	const registry = (options.designs ?? PUBLIC_DESIGNS) as DesignRegistry<D>
	const names = Object.keys(registry) as D[]
	if (names.length === 0) throw new Error('slideshow: the design registry is empty')
	const random = options.seed === undefined ? Math.random : mulberry32(options.seed)

	function assertKnown(name: D) {
		if (!names.includes(name)) throw new Error(`slideshow: unknown design "${name}"`)
	}

	const initialDesign = options.design ?? names[0]
	assertKnown(initialDesign)
	const initialWeights = options.weights ?? defaultWeights(names)
	assertWeights(initialWeights, names)

	let design = $state(initialDesign)
	let shown = $state(initialDesign)
	let shuffle = $state(options.shuffle ?? false)
	let weights = $state.raw(frozenCopy(initialWeights))
	let loading: D | undefined = $state()
	let failed: D | undefined = $state()
	let stage: { design: D; module: DesignModule } | undefined = $state.raw()
	const onchange = options.onchange
	let ticket = 0
	let adopted: D | undefined
	const tried = new Set<D>()

	function settle(next: D, module: DesignModule) {
		loading = undefined
		failed = undefined
		tried.clear()
		if (stage?.design !== next || stage.module !== module) stage = { design: next, module }
	}

	function fallBack(broken: D) {
		failed = broken
		if (stage) {
			shown = stage.design
			if (adopted === broken) design = stage.design
			return
		}
		tried.add(broken)
		const start = names.indexOf(broken)
		const rest = [...names.slice(start + 1), ...names.slice(0, start)]
		const next = rest.find((name) => !tried.has(name))
		if (next !== undefined) request(next)
	}

	function show(next: D) {
		tried.clear()
		request(next)
	}

	function request(next: D) {
		adopted = undefined
		const mine = ++ticket
		shown = next
		const loader = registry[next]
		const ready = readyModule(loader)
		if (ready) return settle(next, ready)
		loading = next
		loadModule(loader).then(
			(module) => mine === ticket && settle(next, module),
			() => {
				if (mine !== ticket) return
				loading = undefined
				fallBack(next)
			},
		)
	}

	function setShuffle(on: boolean) {
		if (on === shuffle) return
		if (!on) {
			design = shown
			if (shown !== stage?.design) adopted = shown
		}
		shuffle = on
	}

	function drawNext(): D {
		const next = pickDesign(weights, shown, random)
		show(next)
		return next
	}

	const api: DesignController<D> = {
		designs: names,
		get design() {
			return design
		},
		set design(next) {
			assertKnown(next)
			design = next
			show(next)
		},
		get shown() {
			return shown
		},
		get displayed() {
			return stage?.design
		},
		get loading() {
			return loading
		},
		get failed() {
			return failed
		},
		get shuffle() {
			return shuffle
		},
		set shuffle(on) {
			setShuffle(on)
		},
		get weights() {
			return weights
		},
		set weights(next) {
			assertWeights(next, names)
			weights = frozenCopy(next)
		},
		pick(next) {
			api.design = next
			onchange?.({ design, shuffle })
		},
		drawNext,
		toggleShuffle() {
			setShuffle(!shuffle)
			onchange?.({ design, shuffle })
		},
	}
	hooks.set(api, {
		get module() {
			return stage?.module
		},
		committed() {
			if (shuffle) drawNext()
		},
		preload() {
			for (const name of names) if ((weights[name] ?? 0) > 0) loadModule(registry[name]).catch(() => {})
		},
	})
	if (typeof document !== 'undefined') show(initialDesign)

	return api
}
