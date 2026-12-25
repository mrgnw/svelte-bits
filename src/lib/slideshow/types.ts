export const SLIDESHOW_DESIGNS = ['deck', 'voronoi', 'motion', 'grid', 'coverflow', 'slivers', 'gallery'] as const
export type SlideshowDesign = (typeof SLIDESHOW_DESIGNS)[number]

export interface SlideshowSource {
	readonly srcset: string
	readonly type?: string
}

export interface SlideshowItem {
	readonly id: string
	readonly src: string
	readonly width: number
	readonly height: number
	readonly alt?: string
	readonly srcset?: string
	readonly sources?: readonly SlideshowSource[]
	readonly placeholder?: string
	readonly focus?: readonly [x: number, y: number]
}

export interface StageOptions {
	reducedMotion?: boolean
}

export interface SlideshowDesignProps extends StageOptions {
	items: readonly SlideshowItem[]
	index: number
	onselect: (index: number) => void
	paused?: boolean
}
