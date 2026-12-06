import type { Attachment } from 'svelte/attachments'

export const SWIPE = { distance: 30, velocity: 0.2, duration: 250, tap: 3 } as const

export interface Drag {
	axis: 'x' | 'y' | undefined
	moveX: number
	pathX: number
	pathY: number
	lastDx: number
	lastDt: number
	elapsed: number
}

export interface SwipeOptions {
	onstep: (by: -1 | 1) => void
	onmove?: (dx: number) => void
	distance?: number
	slow?: boolean
	ignore?: string
}

export function swipeStep(drag: Drag, distance: number = SWIPE.distance, slow = false): -1 | 0 | 1 {
	if (drag.pathX <= SWIPE.tap && drag.pathY <= SWIPE.tap) return 0
	if (drag.axis !== 'x' || Math.abs(drag.moveX) <= distance) return 0
	if (slow) return drag.moveX < 0 ? 1 : -1
	if (drag.elapsed >= SWIPE.duration || drag.lastDt <= 0 || Math.abs(drag.lastDx / drag.lastDt) <= SWIPE.velocity) return 0
	return drag.lastDx < 0 ? 1 : -1
}

export function swipe({ onstep, onmove, distance, slow, ignore }: SwipeOptions): Attachment<HTMLElement> {
	return (node) => {
		let id: number | undefined
		let drag: Drag
		let x = 0
		let y = 0
		let time = 0
		let startTime = 0
		let dragged = false

		function down(event: PointerEvent) {
			if (id !== undefined || !event.isPrimary || event.button !== 0) return
			if (ignore && event.target instanceof Element && event.target.closest(ignore)) return
			id = event.pointerId
			x = event.clientX
			y = event.clientY
			time = startTime = event.timeStamp
			dragged = false
			drag = { axis: undefined, moveX: 0, pathX: 0, pathY: 0, lastDx: 0, lastDt: 0, elapsed: 0 }
		}

		function move(event: PointerEvent) {
			if (event.pointerId !== id) return
			const dx = event.clientX - x
			const dy = event.clientY - y
			const dt = event.timeStamp - time
			x = event.clientX
			y = event.clientY
			time = event.timeStamp
			drag.moveX += dx
			drag.pathX += Math.abs(dx)
			drag.pathY += Math.abs(dy)
			if (dt > 0) {
				drag.lastDx = dx
				drag.lastDt = dt
			}
			if (!drag.axis && Math.abs(dx) !== Math.abs(dy)) drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
			if (!dragged && (drag.pathX > SWIPE.tap || drag.pathY > SWIPE.tap)) {
				dragged = true
				node.setPointerCapture(event.pointerId)
			}
			if (dragged && drag.axis === 'x') onmove?.(drag.moveX)
		}

		function up(event: PointerEvent) {
			if (event.pointerId !== id) return
			id = undefined
			drag.elapsed = event.timeStamp - startTime
			onmove?.(0)
			const step = swipeStep(drag, distance, slow)
			if (step !== 0) onstep(step)
		}

		function cancel(event: PointerEvent) {
			if (event.pointerId !== id) return
			id = undefined
			dragged = false
			onmove?.(0)
		}

		function click(event: MouseEvent) {
			if (!dragged) return
			dragged = false
			event.stopPropagation()
			event.preventDefault()
		}

		node.addEventListener('pointerdown', down)
		node.addEventListener('pointermove', move)
		node.addEventListener('pointerup', up)
		node.addEventListener('pointercancel', cancel)
		node.addEventListener('click', click, true)
		return () => {
			node.removeEventListener('pointerdown', down)
			node.removeEventListener('pointermove', move)
			node.removeEventListener('pointerup', up)
			node.removeEventListener('pointercancel', cancel)
			node.removeEventListener('click', click, true)
		}
	}
}
