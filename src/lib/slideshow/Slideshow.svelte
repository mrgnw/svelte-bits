<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte'
	import type { Attachment } from 'svelte/attachments'
	import { prefersReducedMotion } from 'svelte/motion'
	import DesignLayers from './internal/DesignLayers.svelte'
	import { FADE_MS } from './internal/fade.js'
	import { decodePhoto, mainSizes, warmNeighbors } from './internal/image.js'
	import { photosOf, type SlideshowPhoto } from './internal/items.js'
	import { createDesignController, designHooks, type DesignController, type DesignSelection } from './design-controller.svelte.js'
	import DesignControls from './DesignControls.svelte'
	import GalleryControls from './GalleryControls.svelte'
	import { createGalleryController, stageHooks, type GalleryController } from './gallery-controller.svelte.js'
	import { galleryKeys, galleryPlayback } from './gallery-stage.js'
	import type { SlideshowLabels } from './labels.js'
	import type { SlideshowDesign, SlideshowItem } from './types.js'

	type Source = { items: readonly SlideshowItem[]; controller?: never } | { controller: GalleryController; items?: never }

	let {
		design = $bindable('deck'),
		shuffle = $bindable(false),
		designs: givenDesigns,
		items,
		controller: given,
		keys,
		interval = 4000,
		autoplay = false,
		resumeAfter = 0,
		controls = true,
		designPicker = false,
		labels,
		label,
	}: Source & {
		design?: SlideshowDesign
		shuffle?: boolean
		designs?: DesignController<string>
		keys?: 'stage' | 'document'
		interval?: number
		autoplay?: boolean
		resumeAfter?: number
		controls?: boolean
		designPicker?: boolean
		labels?: SlideshowLabels
		label?: Snippet<[DesignSelection<string>]>
	} = $props()

	const controller = untrack(() => {
		if ((items === undefined) === (given === undefined)) {
			throw new Error('slideshow: pass either items or a gallery controller, not both and not neither')
		}
		return given ?? createGalleryController({ items: items!, interval, playing: autoplay })
	})

	let photos = $derived(photosOf(controller.orderedItems))
	let index = $derived(controller.index)

	function ownDesigns(): DesignController<string> {
		return createDesignController<SlideshowDesign>({
			design,
			shuffle,
			onchange: (selection) => {
				design = selection.design
				shuffle = selection.shuffle
			},
		})
	}

	let own: DesignController<string> | undefined = untrack(() => (givenDesigns ? undefined : ownDesigns()))
	let designs = $derived(givenDesigns ?? (own ??= untrack(ownDesigns)))
	let designModule = $derived(designHooks(designs))

	let stageWidth = $state(0)
	let stageHeight = $state(0)

	function sizesFor(photo: SlideshowPhoto): string {
		return mainSizes(photo, { width: stageWidth, height: stageHeight })
	}

	let stageElement: HTMLElement | undefined

	async function applyKeepingFocus(apply: () => boolean): Promise<boolean> {
		const active = document.activeElement
		const focused = active instanceof HTMLElement && stageElement?.contains(active) ? active : undefined
		const applied = apply()
		await tick()
		const now = document.activeElement
		const dropped = !now || now === document.body || now === document.documentElement
		if (!focused || !dropped) return applied
		const target = focused.isConnected ? focused : stageElement?.querySelector<HTMLElement>('[data-main]')
		target?.focus({ preventScroll: true })
		return applied
	}

	async function commit(next: number, apply: () => boolean) {
		const viewTransitions = designModule.module?.viewTransitions
		const applyAndDraw = () => {
			const ok = apply()
			if (ok) designModule.committed()
			return ok
		}
		let applied = false
		if (designs.shuffle || !viewTransitions || prefersReducedMotion.current || !document.startViewTransition) applied = await applyKeepingFocus(applyAndDraw)
		else {
			const transition = document.startViewTransition(async () => {
				applied = await applyKeepingFocus(applyAndDraw)
			})
			await transition.updateCallbackDone
		}
		if (applied) warmNeighbors(photos, next, sizesFor)
	}

	function liveMain(stage: HTMLElement): HTMLElement {
		const mains = stage.querySelectorAll<HTMLElement>('[data-main]')
		return [...mains].find((main) => !main.closest('[inert]')) ?? stage
	}

	const keepFocus: Attachment<HTMLElement> = (stage) => {
		const onfocusout = (event: FocusEvent) => {
			const left = event.target
			if (event.relatedTarget !== null || !(left instanceof HTMLElement) || !left.closest('[inert]')) return
			queueMicrotask(() => {
				const now = document.activeElement
				if (!now || now === document.body) liveMain(stage).focus({ preventScroll: true })
			})
		}
		stage.addEventListener('focusout', onfocusout)
		return () => stage.removeEventListener('focusout', onfocusout)
	}

	const driveStage: Attachment<HTMLElement> = (stage) => {
		stageElement = stage
		const decoding = new AbortController()
		const stop = stageHooks(controller).drive({
			prepare: (next) => decodePhoto(photos[next].item, sizesFor(photos[next]), undefined, decoding.signal),
			commit,
		})
		return () => {
			stageElement = undefined
			decoding.abort()
			stop()
		}
	}

	const syncProps: Attachment = () => {
		const next = { items, interval }
		if (given) return
		untrack(() => {
			if (next.items) controller.items = next.items
			controller.interval = next.interval
		})
	}

	const syncDesign: Attachment = () => {
		const next = { design, shuffle }
		if (givenDesigns) return
		untrack(() => {
			designs.shuffle = next.shuffle
			if (designs.design !== next.design) designs.design = next.design
		})
	}
</script>

<div
	class="slideshow"
	role="region"
	aria-roledescription="slideshow"
	aria-label={labels?.region ?? 'Photos'}
	tabindex="-1"
	style:--slideshow-fade="{FADE_MS}ms"
	bind:clientWidth={stageWidth}
	bind:clientHeight={stageHeight}
	{@attach driveStage}
	{@attach keepFocus}
	{@attach syncProps}
	{@attach syncDesign}
	{@attach galleryPlayback(controller, { resumeAfter })}
	{@attach keys && galleryKeys(controller, { scope: keys, extraKeys: () => designModule.module?.keys })}
>
	<DesignLayers
		controller={designs}
		fade={designs.shuffle}
		items={controller.orderedItems}
		{index}
		onselect={controller.select}
		reducedMotion={prefersReducedMotion.current}
	/>
	{#if controls}
		<GalleryControls {controller} labels={labels?.controls} label={(designPicker || label) && controlsLabel} />
	{/if}
</div>

{#snippet controlsLabel()}
	{#if designPicker}
		<DesignControls controller={designs} labels={labels?.designs} />
	{/if}
	{@render label?.({ design: designs.shown, shuffle: designs.shuffle })}
{/snippet}

<style>
	.slideshow {
		position: relative;
		width: 100%;
		height: 100%;
		isolation: isolate;
		overflow: clip;
		background: #0a0a0a;
		container-type: size;
	}

	.slideshow:focus-visible {
		outline: none;
	}

	.slideshow,
	:global(::view-transition) {
		--slideshow-ease: cubic-bezier(0.23, 1, 0.32, 1);
	}

	@keyframes -global-slideshow-fade {
		from {
			opacity: 0.4;
		}
	}

	:global(::view-transition-group(.slideshow-photo)) {
		animation-duration: 440ms;
		animation-timing-function: var(--slideshow-ease);
	}

	:global(::view-transition-old(.slideshow-photo)),
	:global(::view-transition-new(.slideshow-photo)) {
		height: 100%;
		object-fit: cover;
	}

	:global(:where([data-slideshow-photo]):focus-visible) {
		outline: 2px solid #f5f5f5;
		outline-offset: -2px;
	}
</style>
