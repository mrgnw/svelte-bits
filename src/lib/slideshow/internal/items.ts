import type { SlideshowItem } from '../types.js'
import type { Shape } from './geometry.js'

export interface SlideshowPhoto extends Shape {
	readonly name: string
	readonly item: SlideshowItem
}

export function assertUniqueIds(items: readonly SlideshowItem[]) {
	const seen = new Set<string>()
	for (const { id } of items) {
		if (seen.has(id)) throw new Error(`slideshow: duplicate item id "${id}"; ids must be unique within a list`)
		seen.add(id)
	}
}

export function photosOf(items: readonly SlideshowItem[], dev = import.meta.env?.DEV === true): SlideshowPhoto[] {
	if (dev) assertUniqueIds(items)
	return items.map((item) => ({ name: item.id, w: item.width, h: item.height, focus: item.focus, item }))
}
