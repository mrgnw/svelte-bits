import { rng } from '../internal/geometry.js'

export type Drift = 'off' | 'sync' | 'random'
export type Start = 'rest' | 'random' | 'sync'

export const ANGLES = [-45, -30, -15, 0, 15, 30, 45]
export const MAX_MOVING = 3
export const MOVE_MIN_MS = 900
export const MOVE_SPAN_MS = 700
export const REST_MIN_MS = 3000
export const REST_SPAN_MS = 5000
export const HOME_CHANCE = 0.35
export const SYNC_ANGLE = 30
export const SYNC_MOVE_MS = 1400
export const SYNC_MIN_MS = 4000
export const SYNC_SPAN_MS = 2000
export const SETTLE_MS = 1500
export const START_MIN_MS = 450

interface Move {
	from: number
	to: number
	start: number
	ms: number
}

export interface Rotation {
	angles: number[]
	limits: number[]
	linesPerLane: number
	moves: (Move | null)[]
	due: number[]
	rand: () => number
	nextSync: number
	phase: number
	start: number[]
}

export function ease(p: number): number {
	const curve = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3
	let low = 0
	let high = 1
	for (let k = 0; k < 24; k++) {
		const mid = (low + high) / 2
		if (curve(mid, 0.65, 0.35) < p) low = mid
		else high = mid
	}
	return curve((low + high) / 2, 0, 1)
}

function clampAll(limit: number): number[] {
	return [...new Set(ANGLES.map((a) => Math.max(-limit, Math.min(limit, a))))]
}

function startAngles(limits: number[], start: Start, rand: () => number, sync: number): { angles: number[]; phase: number } {
	if (start === 'rest') return { angles: limits.map(() => 0), phase: 0 }
	if (start === 'sync') {
		const phase = rand() < 0.5 ? 1 : 3
		return { angles: limits.map(() => [0, 1, 0, -1][phase] * sync), phase }
	}
	const angles = limits.map((limit) => {
		const options = clampAll(limit).filter((a) => Math.abs(a) > 0.5)
		return options.length === 0 ? 0 : options[Math.floor(rand() * options.length)]
	})
	return { angles, phase: 0 }
}

export function createRotation(limits: number[], linesPerLane: number, seed: number, start: Start = 'rest'): Rotation {
	const rand = rng(seed)
	const sync = Math.min(SYNC_ANGLE, ...limits)
	const first = startAngles(limits, start, rand, sync)
	const settle = start === 'rest' ? SETTLE_MS : START_MIN_MS
	return {
		angles: [...first.angles],
		limits,
		linesPerLane,
		moves: limits.map(() => null),
		due: limits.map(() => settle + rand() * REST_SPAN_MS),
		rand,
		nextSync: settle + (start === 'rest' ? 0 : rand() * SYNC_MIN_MS),
		phase: first.phase,
		start: first.angles,
	}
}

function advance(rot: Rotation, now: number): boolean {
	let changed = false
	rot.moves.forEach((move, i) => {
		if (!move) return
		const p = Math.min(1, (now - move.start) / move.ms)
		rot.angles[i] = move.from + (move.to - move.from) * ease(p)
		if (p === 1) rot.moves[i] = null
		changed = true
	})
	return changed
}

function neighbourMoving(rot: Rotation, i: number): boolean {
	const lane = Math.floor(i / rot.linesPerLane)
	return [i - 1, i + 1].some((k) => Math.floor(k / rot.linesPerLane) === lane && Boolean(rot.moves[k]))
}

function pick(rot: Rotation, i: number): number | null {
	const limit = rot.limits[i]
	const current = rot.angles[i]
	if (Math.abs(current) > 0.5 && rot.rand() < HOME_CHANCE) return 0
	const options = clampAll(limit).filter((a) => Math.abs(a - current) > 0.5)
	if (options.length === 0) return null
	return options[Math.floor(rot.rand() * options.length)]
}

function startRandom(rot: Rotation, now: number): boolean {
	let moving = rot.moves.filter(Boolean).length
	let started = false
	for (let i = 0; i < rot.angles.length && moving < MAX_MOVING; i++) {
		if (rot.due[i] > now || rot.moves[i] || neighbourMoving(rot, i)) continue
		const to = pick(rot, i)
		rot.due[i] = now + REST_MIN_MS + rot.rand() * REST_SPAN_MS
		if (to === null) continue
		const ms = MOVE_MIN_MS + (MOVE_SPAN_MS * Math.abs(to - rot.angles[i])) / 90
		rot.moves[i] = { from: rot.angles[i], to, start: now, ms }
		rot.due[i] += ms
		moving++
		started = true
	}
	return started
}

export function syncAngle(rot: Rotation): number {
	return Math.min(SYNC_ANGLE, ...rot.limits)
}

function startSync(rot: Rotation, now: number): boolean {
	if (now < rot.nextSync) return false
	rot.phase = (rot.phase + 1) % 4
	const to = [0, 1, 0, -1][rot.phase] * syncAngle(rot)
	rot.moves = rot.angles.map((from) => ({ from, to, start: now, ms: SYNC_MOVE_MS }))
	rot.nextSync = now + SYNC_MIN_MS + rot.rand() * SYNC_SPAN_MS
	return true
}

export function step(rot: Rotation, mode: Exclude<Drift, 'off'>, now: number): boolean {
	const started = mode === 'sync' ? startSync(rot, now) : startRandom(rot, now)
	return advance(rot, now) || started
}

export function movingCount(rot: Rotation): number {
	return rot.moves.filter(Boolean).length
}
