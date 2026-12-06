import type { SlideshowItem } from '../types.js'
import type { Shape, Size } from './geometry.js'
import type { SlideshowPhoto } from './items.js'
import { fitMain } from './layout.js'
import { wrap } from './ring.js'

const WARM_LIMIT = 64
const DECODE_WAIT_MS = 400

export function mainSizes(photo: Shape, stage: Size): string {
	return `${Math.ceil(fitMain(stage, photo.w, photo.h).width)}px`
}

export function coverSizes(photo: Shape, cell: Size): string {
	return `${Math.ceil(Math.max(cell.width, (cell.height * photo.w) / photo.h))}px`
}

const warmed = new Map<string, Promise<void>>()

export function warmPhoto(item: SlideshowItem, sizes: string): Promise<void> {
	const preferred = item.sources?.[0]?.srcset ?? item.srcset
	const key = `${preferred ?? item.src}|${sizes}`
	const known = warmed.get(key)
	if (known) return known
	if (warmed.size >= WARM_LIMIT) warmed.delete(warmed.keys().next().value as string)
	const img = new Image()
	img.fetchPriority = 'low'
	img.decoding = 'async'
	if (preferred) {
		img.sizes = sizes
		img.srcset = preferred
	} else img.src = item.src
	const done = img.decode().catch(() => {
		warmed.delete(key)
	})
	warmed.set(key, done)
	return done
}

export function warmNeighbors(
	photos: readonly SlideshowPhoto[],
	index: number,
	sizesFor: (photo: SlideshowPhoto) => string,
	reach = 2,
) {
	const count = photos.length
	for (let step = 1; step <= Math.min(reach, Math.floor(count / 2)); step++) {
		for (const i of [index + step, index - step]) {
			const photo = photos[wrap(i, count)]
			void warmPhoto(photo.item, sizesFor(photo))
		}
	}
}

export function decodePhoto(item: SlideshowItem, sizes: string, maxWait = DECODE_WAIT_MS, signal?: AbortSignal): Promise<void> {
	let release = () => {}
	const wait = new Promise<void>((resolve) => {
		const id = setTimeout(resolve, maxWait)
		signal?.addEventListener('abort', () => resolve(), { once: true })
		release = () => clearTimeout(id)
		if (signal?.aborted) resolve()
	})
	return Promise.race([warmPhoto(item, sizes), wait]).finally(release)
}
