export interface Size {
	width: number
	height: number
}

export interface Rect extends Size {
	x: number
	y: number
}

export interface Shape {
	w: number
	h: number
	focus?: readonly [number, number]
}

export type Point = [x: number, y: number]

export function rng(seed: number): () => number {
	let a = seed >>> 0
	return () => {
		a = (a + 0x6d2b79f5) | 0
		let t = Math.imul(a ^ (a >>> 15), 1 | a)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

export function focusOf(photo: { focus?: readonly [number, number] }): [number, number] {
	const [fx, fy] = photo.focus ?? [50, 50]
	return [Math.min(100, Math.max(0, fx)), Math.min(100, Math.max(0, fy))]
}

export function coverFit(box: Rect, content: Size, focus: [number, number]): { scale: number; x: number; y: number } {
	const scale = Math.max(box.width / content.width, box.height / content.height)
	return {
		scale,
		x: box.x - (content.width * scale - box.width) * (focus[0] / 100),
		y: box.y - (content.height * scale - box.height) * (focus[1] / 100),
	}
}

export interface NamedShape extends Shape {
	name: string
}
