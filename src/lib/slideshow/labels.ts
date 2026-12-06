export interface GalleryControlLabels {
	previous: string
	next: string
	play: string
	pause: string
	shuffle: string
	show: string
	hide: string
	position: (index: number, count: number) => string
	empty: string
}

export interface DesignControlLabels<D extends string = string> {
	picker: string
	shuffle: string
	designs: Partial<Record<D, string>>
}

export interface SlideshowLabels {
	region?: string
	controls?: Partial<GalleryControlLabels>
	designs?: Partial<DesignControlLabels>
}

export const GALLERY_CONTROL_LABELS: GalleryControlLabels = {
	previous: 'Previous photo',
	next: 'Next photo',
	play: 'Play slideshow',
	pause: 'Pause slideshow',
	shuffle: 'Shuffle photo order',
	show: 'Show slideshow controls',
	hide: 'Hide slideshow controls',
	position: (index, count) => `Photo ${index + 1} of ${count}`,
	empty: 'No photos',
}

export const DESIGN_CONTROL_LABELS: DesignControlLabels = {
	picker: 'Slideshow design',
	shuffle: 'Shuffle display styles',
	designs: {},
}
