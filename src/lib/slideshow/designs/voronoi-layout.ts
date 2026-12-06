import { rng, type Point, type Rect, type Shape, type Size } from '../internal/geometry.js'
import { fitMain } from '../internal/layout.js'

export type Polygon = Point[]

export interface Cell {
	points: Polygon
	ring: Polygon
	box: Rect
	hit: Rect
}

export interface VoronoiLayout {
	main: Cell
	cells: Cell[]
}

interface Site {
	x: number
	y: number
	w: number
	t: number
}

export const GAP = 4
export const POINTS = 24
const RING = 3
const ASPECT_EXP = 0.6
const RELAX_STEPS = 40
const OPTIMIZE_STEPS = 1500

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function rectPoly(r: Rect): Polygon {
	return [
		[r.x, r.y],
		[r.x + r.width, r.y],
		[r.x + r.width, r.y + r.height],
		[r.x, r.y + r.height],
	]
}

function clip(poly: Polygon, nx: number, ny: number, c: number): Polygon {
	const out: Polygon = []
	for (let k = 0; k < poly.length; k++) {
		const p = poly[k]
		const q = poly[(k + 1) % poly.length]
		const dp = nx * p[0] + ny * p[1] - c
		const dq = nx * q[0] + ny * q[1] - c
		if (dp <= 0) out.push(p)
		if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
			const t = dp / (dp - dq)
			out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
		}
	}
	return out
}

export function tessellate(sites: Site[], rect: Rect): Polygon[] {
	return sites.map((a, i) => {
		let poly = rectPoly(rect)
		for (let j = 0; j < sites.length && poly.length; j++) {
			if (j === i) continue
			const b = sites[j]
			const c = b.x * b.x + b.y * b.y - b.w - (a.x * a.x + a.y * a.y - a.w)
			poly = clip(poly, 2 * (b.x - a.x), 2 * (b.y - a.y), c)
		}
		return poly
	})
}

export function measure(poly: Polygon) {
	let a = 0
	let cx = 0
	let cy = 0
	let ix = 0
	let iy = 0
	for (let k = 0; k < poly.length; k++) {
		const [x0, y0] = poly[k]
		const [x1, y1] = poly[(k + 1) % poly.length]
		const cross = x0 * y1 - x1 * y0
		a += cross
		cx += (x0 + x1) * cross
		cy += (y0 + y1) * cross
		ix += (x0 * x0 + x0 * x1 + x1 * x1) * cross
		iy += (y0 * y0 + y0 * y1 + y1 * y1) * cross
	}
	a /= 2
	if (a <= 1e-6) return { area: 0, cx: 0, cy: 0, aspect: 1 }
	cx /= 6 * a
	cy /= 6 * a
	return { area: a, cx, cy, aspect: Math.sqrt((ix / 12 - a * cx * cx) / (iy / 12 - a * cy * cy)) }
}

function keepInside(sites: Site[], rect: Rect): Site[] {
	const mean = sites.reduce((m, s) => m + s.w, 0) / sites.length
	return sites.map((s) => ({
		...s,
		w: s.w - mean,
		x: clamp(s.x, rect.x + 1, rect.x + rect.width - 1),
		y: clamp(s.y, rect.y + 1, rect.y + rect.height - 1),
	}))
}

function relax(sites: Site[], rect: Rect): Site[] {
	const cells = tessellate(sites, rect).map(measure)
	const target = (rect.width * rect.height) / sites.length
	return keepInside(
		sites.map((s, i) => {
			const c = cells[i]
			if (!c.area) return { ...s, w: s.w + target * 0.2 }
			return { ...s, x: s.x + 0.6 * (c.cx - s.x), y: s.y + 0.6 * (c.cy - s.y), w: s.w + 0.5 * (target - c.area) }
		}),
		rect,
	)
}

function energy(sites: Site[], rect: Rect): number {
	const target = (rect.width * rect.height) / sites.length
	let e = 0
	for (const [i, poly] of tessellate(sites, rect).entries()) {
		const c = measure(poly)
		if (!c.area) return Infinity
		e += Math.log(c.aspect / sites[i].t) ** 2 + 4 * (c.area / target - 1) ** 2
	}
	return e
}

function optimize(sites: Site[], rect: Rect, steps: number, seed: number): Site[] {
	const rand = rng(seed)
	const spacing = Math.sqrt((rect.width * rect.height) / sites.length)
	let best = sites
	let e = energy(best, rect)
	for (let k = 0; k < steps; k++) {
		const scale = 0.15 * (1 - k / steps) + 0.01
		const i = Math.floor(rand() * best.length)
		const s = best[i]
		const candidate = best.slice()
		candidate[i] = {
			...s,
			x: clamp(s.x + (rand() - 0.5) * scale * spacing, rect.x + 1, rect.x + rect.width - 1),
			y: clamp(s.y + (rand() - 0.5) * scale * spacing, rect.y + 1, rect.y + rect.height - 1),
			w: s.w + (rand() - 0.5) * scale * spacing * spacing * 0.5,
		}
		const ec = energy(candidate, rect)
		if (ec < e) {
			best = candidate
			e = ec
		}
	}
	return best
}

function seedSites(targets: number[], rect: Rect, seed: number): Site[] {
	const rand = rng(seed)
	const n = targets.length
	const rows = clamp(Math.round(Math.sqrt((n * rect.height) / Math.max(1, rect.width))), 1, n)
	const sites: Site[] = []
	for (let r = 0; r < rows; r++) {
		const count = Math.floor(n / rows) + (r < n % rows ? 1 : 0)
		for (let c = 0; c < count; c++) {
			sites.push({
				x: rect.x + ((c + 0.5 + (rand() - 0.5) * 0.5) / count) * rect.width,
				y: rect.y + ((r + 0.5 + (rand() - 0.5) * 0.5) / rows) * rect.height,
				w: 0,
				t: targets[sites.length],
			})
		}
	}
	return sites
}

function layoutSites(sites: Site[], rect: Rect, seed: number): Site[] {
	for (let k = 0; k < RELAX_STEPS; k++) sites = relax(sites, rect)
	return optimize(sites, rect, OPTIMIZE_STEPS, seed)
}

function onBoundary(p: Point, q: Point, rect: Rect): boolean {
	const near = (a: number, b: number) => Math.abs(a - b) < 0.5
	return (
		(near(p[0], rect.x) && near(q[0], rect.x)) ||
		(near(p[0], rect.x + rect.width) && near(q[0], rect.x + rect.width)) ||
		(near(p[1], rect.y) && near(q[1], rect.y)) ||
		(near(p[1], rect.y + rect.height) && near(q[1], rect.y + rect.height))
	)
}

function inset(poly: Polygon, d: number, keep: Rect | null): Polygon {
	let out = poly
	for (let k = 0; k < poly.length && out.length; k++) {
		const p = poly[k]
		const q = poly[(k + 1) % poly.length]
		const len = Math.hypot(q[0] - p[0], q[1] - p[1])
		if (len < 1e-6 || (keep && onBoundary(p, q, keep))) continue
		const nx = -(q[1] - p[1]) / len
		const ny = (q[0] - p[0]) / len
		out = clip(out, -nx, -ny, -(nx * p[0] + ny * p[1]) - d)
	}
	return out
}

export function resample(poly: Polygon, n = POINTS): Polygon {
	let start = 0
	poly.forEach((p, k) => {
		if (p[0] + p[1] < poly[start][0] + poly[start][1]) start = k
	})
	const ring = poly.slice(start).concat(poly.slice(0, start)).slice(0, n)
	const lens = ring.map((p, k) => {
		const q = ring[(k + 1) % ring.length]
		return Math.hypot(q[0] - p[0], q[1] - p[1])
	})
	const total = lens.reduce((a, b) => a + b, 0) || 1
	const extra = n - ring.length
	const shares = lens.map((l) => (l / total) * extra)
	const counts = shares.map(Math.floor)
	let left = extra - counts.reduce((a, b) => a + b, 0)
	shares
		.map((s, k) => [s - counts[k], k])
		.sort((a, b) => b[0] - a[0])
		.forEach(([, k]) => {
			if (left-- > 0) counts[k]++
		})
	const out: Polygon = []
	ring.forEach((p, k) => {
		const q = ring[(k + 1) % ring.length]
		out.push(p)
		for (let m = 1; m <= counts[k]; m++) {
			const t = m / (counts[k] + 1)
			out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
		}
	})
	return out
}

function bbox(poly: Polygon): Rect {
	const xs = poly.map((p) => p[0])
	const ys = poly.map((p) => p[1])
	const x = Math.min(...xs)
	const y = Math.min(...ys)
	return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

function hitBox(poly: Polygon, box: Rect): Rect {
	const { cx, cy } = measure(poly)
	const hw = Math.max(0.5, Math.min(cx - box.x, box.x + box.width - cx))
	const hh = Math.max(0.5, Math.min(cy - box.y, box.y + box.height - cy))
	return { x: cx - hw, y: cy - hh, width: 2 * hw, height: 2 * hh }
}

function toCell(raw: Polygon, keep: Rect | null): Cell {
	const shrunk = keep ? inset(raw, GAP / 2, keep) : raw
	const poly = shrunk.length >= 3 ? shrunk : raw
	const ring = inset(poly, RING, null)
	const box = bbox(poly)
	return { points: resample(poly), ring: resample(ring.length >= 3 ? ring : poly), box, hit: hitBox(poly, box) }
}

function lineCells(strip: Rect, others: Shape[], gap: number): Rect[] {
	const across = strip.width >= strip.height
	const weights = others.map((s) => (across ? s.w / s.h : s.h / s.w))
	const total = weights.reduce((a, b) => a + b, 0)
	const length = across ? strip.width : strip.height
	const spacing = length > gap * others.length * 4 ? gap : 0
	const free = length - spacing * (others.length - 1)
	let at = across ? strip.x : strip.y
	return weights.map((weight) => {
		const size = (free * weight) / total
		const rect = across
			? { x: at, y: strip.y, width: size, height: strip.height }
			: { x: strip.x, y: at, width: strip.width, height: size }
		at += size + spacing
		return rect
	})
}

function stripOf(leftover: Rect, gap: number): Rect {
	if (leftover.x > 0) return { ...leftover, x: leftover.x + gap, width: leftover.width - gap }
	return { ...leftover, y: leftover.y + gap, height: leftover.height - gap }
}

export function voronoiLayout(stage: Size, main: Shape, others: Shape[], seed: number): VoronoiLayout {
	const fit = fitMain(stage, main.w, main.h)
	const mainCell = toCell(rectPoly(fit), null)
	if (!fit.leftover || others.length === 0) return { main: mainCell, cells: [] }
	const thickness = Math.min(fit.leftover.width, fit.leftover.height)
	const strip = stripOf(fit.leftover, thickness > 3 * GAP ? GAP : 0)
	const line = () => lineCells(strip, others, GAP).map((r) => toCell(rectPoly(r), null))
	if (fit.thin || others.length === 1) return { main: mainCell, cells: line() }
	const targets = others.map((s) => (s.w / s.h) ** ASPECT_EXP)
	const polys = tessellate(layoutSites(seedSites(targets, strip, seed), strip, seed), strip)
	if (polys.some((poly) => measure(poly).area === 0)) return { main: mainCell, cells: line() }
	return { main: mainCell, cells: polys.map((poly) => toCell(poly, strip)) }
}
