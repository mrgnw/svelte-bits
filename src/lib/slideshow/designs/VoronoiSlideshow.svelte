<script lang="ts">
	import type { Attachment } from 'svelte/attachments'
	import { coverFit, focusOf, type Rect } from '../internal/geometry.js'
	import { coverSizes, mainSizes } from '../internal/image.js'
	import { clampIndex, around } from '../internal/ring.js'
	import { photoAttrs } from '../internal/photo.js'
	import SlideshowImage from '../internal/SlideshowImage.svelte'
	import { FADE_MS } from '../internal/fade.js'
	import { prefersReducedMotion } from 'svelte/motion'
	import { photosOf } from '../internal/items.js'
	import type { SlideshowDesignProps } from '../types.js'
	import type { SlideshowPhoto } from '../internal/items.js'
	import { voronoiLayout, type Cell, type Polygon } from './voronoi-layout.js'

	const WINDOW = 20
	const BASE = 1000
	const MORPH_MS = 520

	let { items, index: requestedIndex, onselect, reducedMotion: reducedMotionProp }: SlideshowDesignProps = $props()
	let photos = $derived(photosOf(items))
	let index = $derived(clampIndex(requestedIndex, items.length))
	let reducedMotion = $derived(reducedMotionProp ?? prefersReducedMotion.current)

	let width = $state(0)
	let height = $state(0)

	let slots = $derived.by(() => {
		if (photos.length === 0 || width === 0 || height === 0) return []
		const others = around(index, photos.length, Math.min(WINDOW - 1, photos.length - 1))
		const layout = voronoiLayout(
			{ width, height },
			photos[index],
			others.map((i) => photos[i]),
			13 + index,
		)
		return [{ i: index, cell: layout.main }, ...layout.cells.map((cell, k) => ({ i: others[k], cell }))]
	})

	const px = ([x, y]: [number, number]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`

	function toClip(points: Polygon): string {
		return `polygon(${points.map(px).join(', ')})`
	}

	function ringClip(cell: Cell): string {
		const outer = [...cell.points, cell.points[0]]
		const inner = [...cell.ring, cell.ring[0]]
		return `polygon(evenodd, ${[...outer, ...inner].map(px).join(', ')})`
	}

	function frameTransform(photo: SlideshowPhoto, box: Rect): string {
		const { scale, x, y } = coverFit(box, { width: (BASE * photo.w) / photo.h, height: BASE }, focusOf(photo))
		return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)})`
	}

	const running = new WeakMap<HTMLElement, Animation>()
	const shownAt = new WeakMap<HTMLElement, number>()
	let settled = false
	let ease = ''
	const DEFAULT_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'

	function fadeIn(el: HTMLElement) {
		el.animate({ opacity: [0, 1] }, { duration: FADE_MS, easing: 'ease' })
	}

	function morph(prop: 'clipPath' | 'transform', value: string, at: number, reduced: boolean): Attachment<HTMLElement> {
		return (el) => {
			const previous = shownAt.get(el)
			shownAt.set(el, at)
			const current = running.get(el)
			if (current?.playState === 'running') {
				current.commitStyles()
				current.cancel()
			}
			const from = el.style[prop]
			el.style[prop] = value
			const fades = prop === 'clipPath'
			if (previous === undefined) {
				if (settled && fades) fadeIn(el)
				queueMicrotask(() => (settled = true))
				return
			}
			if (previous === at || from === value) return
			if (reduced) {
				if (fades) fadeIn(el)
				return
			}
			running.set(el, el.animate({ [prop]: [from, value] }, { duration: MORPH_MS, easing: (ease ||= getComputedStyle(el).getPropertyValue('--slideshow-ease') || DEFAULT_EASE) }))
		}
	}
</script>

<div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
	{#each slots as { i, cell } (photos[i].name)}
		{@const main = i === index}
		{@const photo = photos[i]}
		<button
			type="button"
			{...photoAttrs(i, main)}
			style:left="{cell.hit.x}px"
			style:top="{cell.hit.y}px"
			style:width="{cell.hit.width}px"
			style:height="{cell.hit.height}px"
			onclick={() => onselect(i)}
		>
			<span
				class="shape"
				style:left="{-cell.hit.x}px"
				style:top="{-cell.hit.y}px"
				style:width="{width}px"
				style:height="{height}px"
				{@attach morph('clipPath', toClip(cell.points), index, reducedMotion)}
			>
				<span
					class="frame"
					style:width="{(BASE * photo.w) / photo.h}px"
					style:height="{BASE}px"
					{@attach morph('transform', frameTransform(photo, cell.box), index, reducedMotion)}
				>
					<SlideshowImage
						item={photo.item}
						sizes={main ? mainSizes(photo, { width, height }) : coverSizes(photo, cell.box)}
						eager={main}
						priority={main ? 'high' : 'auto'}
					/>
				</span>
				<span class="ring" {@attach morph('clipPath', ringClip(cell), index, reducedMotion)}></span>
			</span>
		</button>
	{/each}
</div>

<style>
	.stage {
		position: absolute;
		inset: 0;
		isolation: isolate;
	}

	button {
		position: absolute;
		padding: 0;
		border: 0;
		background: none;
		pointer-events: none;
		outline: none;
	}

	button[data-main] {
		z-index: 1;
	}

	.shape {
		position: absolute;
		display: block;
		background: #151515;
		pointer-events: auto;
		cursor: pointer;
	}

	button[data-main] .shape {
		cursor: default;
	}

	.frame {
		position: absolute;
		top: 0;
		left: 0;
		display: block;
		transform-origin: 0 0;
	}

	.ring {
		position: absolute;
		inset: 0;
		visibility: hidden;
		background: #f5f5f5;
	}

	button:focus-visible .ring {
		visibility: visible;
	}

	@media (hover: hover) and (pointer: fine) {
		.frame {
			transition: filter 150ms ease;
		}

		button:not([data-main]):hover .frame {
			filter: brightness(1.12);
		}
	}
</style>
