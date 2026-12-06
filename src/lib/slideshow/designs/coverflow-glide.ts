export interface Glide {
	x: number
	v: number
}

export function glideStep({ x, v }: Glide, target: number, seconds: number, omega: number): Glide {
	const c1 = x - target
	const c2 = v + omega * c1
	const decay = Math.exp(-omega * seconds)
	return {
		x: target + (c1 + c2 * seconds) * decay,
		v: (c2 - omega * (c1 + c2 * seconds)) * decay,
	}
}
