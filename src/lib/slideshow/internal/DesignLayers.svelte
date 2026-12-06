<script lang="ts">
	import { tick } from 'svelte'
	import type { Attachment } from 'svelte/attachments'
	import { fade as fadeIn, type TransitionConfig } from 'svelte/transition'
	import { quintOut } from 'svelte/easing'
	import { FADE_MS } from './fade.js'
	import SlideshowImage from './SlideshowImage.svelte'
	import { designHooks, type DesignController } from '../design-controller.svelte.js'
	import type { SlideshowDesignProps } from '../types.js'

	let {
		controller,
		fade,
		items,
		index,
		onselect,
		reducedMotion,
	}: SlideshowDesignProps & { controller: DesignController<string>; fade: boolean } = $props()

	let hooks = $derived(designHooks(controller))
	let shown = $derived(controller.displayed)
	let Active = $derived(hooks.module?.default)
	let duration = $derived(fade ? (reducedMotion ? FADE_MS : 450) : 0)
	let poster = $derived(items[Math.min(Math.max(0, index), items.length - 1)])

	const POSTER_HOLD_MS = 150

	let layers: HTMLElement

	async function moveFocusFrom(outgoing: HTMLElement) {
		await tick()
		const now = document.activeElement
		const dropped = !now || now === document.body || now === document.documentElement
		if (!dropped && !outgoing.contains(now)) return
		const target =
			layers.querySelector<HTMLElement>('.layer:not([inert]) [data-main]') ?? layers.closest<HTMLElement>('[tabindex]')
		target?.focus({ preventScroll: true })
	}

	function hold(node: HTMLElement, { delay }: { delay: number }): TransitionConfig {
		const focused = node.contains(document.activeElement)
		node.inert = true
		if (focused) moveFocusFrom(node)
		node.setAttribute('aria-hidden', 'true')
		node.style.pointerEvents = 'none'
		node.style.zIndex = '0'
		return { delay, duration: delay && 1 }
	}

	function linger(): TransitionConfig {
		return { duration: POSTER_HOLD_MS }
	}

	const preloadRest: Attachment = () => {
		if ('requestIdleCallback' in window) {
			const id = requestIdleCallback(() => hooks.preload(), { timeout: 2000 })
			return () => cancelIdleCallback(id)
		}
		const id = setTimeout(() => hooks.preload(), 500)
		return () => clearTimeout(id)
	}
</script>

<div class="layers" bind:this={layers} {@attach fade ? preloadRest : undefined}>
	{#if !(shown && Active) && poster}
		<div class="poster" data-slideshow-poster out:linger>
			<SlideshowImage item={poster} sizes="100vw" eager priority="high" />
		</div>
	{/if}
	{#if shown && Active}
		{#key shown}
			<div
				class="layer"
				data-design-layer={shown}
				in:fadeIn={{ duration, easing: quintOut }}
				out:hold={{ delay: duration }}
			>
				<Active {items} {index} {onselect} {reducedMotion} />
			</div>
		{/key}
	{/if}
</div>

<style>
	.layers {
		position: absolute;
		inset: 0;
	}

	.poster {
		position: absolute;
		inset: 0;
	}

	.layer {
		position: absolute;
		inset: 0;
		z-index: 1;
	}
</style>
