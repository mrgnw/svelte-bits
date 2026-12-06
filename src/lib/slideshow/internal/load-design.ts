import type { Component } from 'svelte'
import type { SlideshowDesign, SlideshowDesignProps } from '../types.js'
import type { GalleryExtraKeys } from '../gallery-stage.js'

export type DesignModule = { default: Component<SlideshowDesignProps>; viewTransitions?: boolean; keys?: GalleryExtraKeys }
export type DesignLoader = () => Promise<DesignModule>
export type DesignRegistry<D extends string> = Readonly<Record<D, DesignLoader>>

export const PUBLIC_DESIGNS: DesignRegistry<SlideshowDesign> = {
	deck: () => import('../designs/DeckSlideshow.svelte'),
	voronoi: () => import('../designs/VoronoiSlideshow.svelte'),
	motion: () => import('../designs/MotionSlideshow.svelte'),
	grid: () => import('../designs/GridSlideshow.svelte'),
	coverflow: () => import('../designs/CoverflowSlideshow.svelte'),
	slivers: () => import('../designs/SliversSlideshow.svelte'),
	gallery: () => import('../designs/GallerySlideshow.svelte'),
}

const loading = new WeakMap<DesignLoader, Promise<DesignModule>>()
const ready = new WeakMap<DesignLoader, DesignModule>()

export function readyModule(loader: DesignLoader): DesignModule | undefined {
	return ready.get(loader)
}

export function loadModule(loader: DesignLoader): Promise<DesignModule> {
	let promise = loading.get(loader)
	if (!promise) {
		promise = loader()
		promise.then(
			(module) => ready.set(loader, module),
			() => loading.delete(loader),
		)
		loading.set(loader, promise)
	}
	return promise
}
