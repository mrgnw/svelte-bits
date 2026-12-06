import { focusOf, type Rect, type Size } from '../internal/geometry.js'

export type Pose = { transform: string; clipPath: string }

export const FULL_POSE: Pose = { transform: 'translate(0px, 0px) scale(1)', clipPath: 'inset(0px 0px 0px 0px)' }

export function centered(view: Size, size: Size): Rect {
	return { x: (view.width - size.width) / 2, y: (view.height - size.height) / 2, ...size }
}

export function coverPose(tile: Rect, frame: Rect, focus?: readonly [number, number]): Pose {
	if (frame.width <= 0 || frame.height <= 0) return FULL_POSE
	const at = focusOf({ focus })
	const scale = Math.max(tile.width / frame.width, tile.height / frame.height)
	const cropX = frame.width - tile.width / scale
	const cropY = frame.height - tile.height / scale
	const left = (cropX * at[0]) / 100
	const top = (cropY * at[1]) / 100
	const x = tile.x - left * scale - frame.x
	const y = tile.y - top * scale - frame.y
	return {
		transform: `translate(${x}px, ${y}px) scale(${scale})`,
		clipPath: `inset(${top}px ${cropX - left}px ${cropY - top}px ${left}px)`,
	}
}
