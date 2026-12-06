import type { SlideshowDesign } from '../types.js'

export type DesignWeights<D extends string> = Readonly<Partial<Record<D, number>>>

export const DEFAULT_WEIGHTS: Readonly<Record<SlideshowDesign, number>> = {
	deck: 5,
	voronoi: 4,
	motion: 3,
	grid: 1,
	slivers: 1,
	coverflow: 1,
	gallery: 0,
}

export function mulberry32(seed: number): () => number {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

export function assertWeights<D extends string>(weights: DesignWeights<D>, designs: readonly D[]) {
	let total = 0
	for (const [design, weight] of Object.entries(weights) as [string, number | undefined][]) {
		if (!designs.includes(design as D)) throw new Error(`slideshow: weight for unknown design "${design}"`)
		if (weight === undefined) continue
		if (!(Number.isFinite(weight) && weight >= 0)) throw new RangeError(`slideshow: weight for "${design}" must be a finite number >= 0, got ${weight}`)
		total += weight
	}
	if (!(Number.isFinite(total) && total > 0)) throw new RangeError('slideshow: at least one design needs a positive weight')
}

export function pickDesign<D extends string>(
	weights: DesignWeights<D>,
	previous: NoInfer<D> | undefined,
	random: () => number = Math.random,
): D {
	const all = (Object.entries(weights) as [D, number | undefined][]).filter((entry): entry is [D, number] => (entry[1] ?? 0) > 0)
	if (all.length === 0) throw new Error('pickDesign: no design has a positive weight')
	const pool = all.length === 1 ? all : all.filter(([design]) => design !== previous)
	const total = pool.reduce((sum, [, weight]) => sum + weight, 0)
	let roll = random() * total
	for (const [design, weight] of pool) {
		roll -= weight
		if (roll < 0) return design
	}
	return pool[pool.length - 1][0]
}
