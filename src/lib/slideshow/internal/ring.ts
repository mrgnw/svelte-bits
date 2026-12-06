export function wrap(i: number, n: number): number {
	return ((i % n) + n) % n
}

export function shortest(from: number, to: number, n: number): number {
	const delta = wrap(to - from, n)
	return delta > n / 2 ? delta - n : delta
}

export function around(index: number, n: number, size: number): number[] {
	const before = Math.floor(size / 2)
	const out: number[] = []
	for (let offset = -before; offset <= size - before; offset++) {
		if (offset !== 0) out.push(wrap(index + offset, n))
	}
	return out
}

export function clampIndex(index: number, count: number): number {
	return Math.min(Math.max(0, index), Math.max(0, count - 1))
}
