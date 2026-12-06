<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { Attachment } from 'svelte/attachments'
	import type { GalleryController } from './gallery-controller.svelte.js'
	import { GALLERY_CONTROL_LABELS, type GalleryControlLabels } from './labels.js'
	import type { StageOptions } from './types.js'

	const HIDE_AFTER_MS = 2500
	const REVEAL_BAND_PX = 112

	let {
		controller,
		labels,
		label,
		reducedMotion,
	}: StageOptions & {
		controller: GalleryController
		labels?: Partial<GalleryControlLabels>
		label?: Snippet
	} = $props()

	let text = $derived({ ...GALLERY_CONTROL_LABELS, ...labels })
	let count = $derived(controller.orderedItems.length)
	let position = $derived(count > 0 ? text.position(controller.index, count) : text.empty)
	let motion = $derived(reducedMotion === undefined ? undefined : reducedMotion ? 'reduce' : 'full')

	let visible = $state(false)
	let focused = $state(false)
	let shown = $derived(visible || focused)
	let hideTimer: ReturnType<typeof setTimeout> | undefined
	let pill: HTMLElement | undefined
	let stage: HTMLElement | null | undefined

	function reveal() {
		visible = true
		clearTimeout(hideTimer)
		hideTimer = setTimeout(expire, HIDE_AFTER_MS)
	}

	function expire() {
		visible = false
	}

	function hide() {
		clearTimeout(hideTimer)
		visible = false
		if (!pill?.contains(document.activeElement)) return
		stage?.focus({ preventScroll: true })
		if (pill.contains(document.activeElement) && document.activeElement instanceof HTMLElement) document.activeElement.blur()
	}

	function toggle() {
		if (shown) hide()
		else reveal()
	}

	function onfocusin() {
		focused = true
		reveal()
	}

	function onfocusout(event: FocusEvent) {
		if (!(event.relatedTarget instanceof Node && pill?.contains(event.relatedTarget))) focused = false
	}

	function act(action: () => void) {
		action()
		reveal()
	}

	function toggleOrder() {
		if (controller.shuffled) controller.restoreOrder()
		else controller.shuffleOrder()
	}

	function ownsKey(stage: HTMLElement, target: EventTarget | null): boolean {
		const doc = stage.ownerDocument
		const onPage = target === doc.body || target === doc.documentElement || target === doc
		if (!onPage) return target instanceof Node && stage.contains(target)
		return stage.matches(':hover') || doc.querySelectorAll('[data-slideshow-controls]').length === 1
	}

	const watchStage: Attachment<HTMLElement> = (shell) => {
		stage = shell.parentElement
		const onkeydown = (event: KeyboardEvent) => {
			if (!stage || !ownsKey(stage, event.target)) return
			if (event.key === 'Escape') hide()
			else reveal()
		}
		shell.ownerDocument.addEventListener('keydown', onkeydown)
		const onpointermove = (event: PointerEvent) => {
			if (event.pointerType !== 'mouse' || !stage) return
			if (event.clientY > stage.getBoundingClientRect().bottom - REVEAL_BAND_PX) reveal()
		}
		stage?.addEventListener('pointermove', onpointermove)
		return () => {
			shell.ownerDocument.removeEventListener('keydown', onkeydown)
			stage?.removeEventListener('pointermove', onpointermove)
			stage = undefined
			clearTimeout(hideTimer)
		}
	}
</script>

<div class="shell" {@attach watchStage}>
	<p class="live" aria-live="polite" aria-atomic="true">{position}</p>
	<div
		bind:this={pill}
		class={['pill', shown && 'visible']}
		data-slideshow-controls
		data-motion={motion}
		{onfocusin}
		{onfocusout}
	>
		{#if label}
			<div class="label">{@render label()}</div>
		{/if}
		<button type="button" aria-label={text.previous} onclick={() => act(controller.previous)}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
		</button>
		<button
			type="button"
			aria-label={controller.playing ? text.pause : text.play}
			aria-pressed={controller.playing}
			onclick={() => act(controller.toggle)}
		>
			{#if controller.playing}
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14" /></svg>
			{:else}
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>
			{/if}
		</button>
		<button
			type="button"
			class="shuffle"
			aria-label={text.shuffle}
			aria-pressed={controller.shuffled}
			onclick={() => act(toggleOrder)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4" /></svg>
		</button>
		<button type="button" aria-label={text.next} onclick={() => act(controller.next)}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
		</button>
		<span class="position" aria-hidden="true">{count > 0 ? `${controller.index + 1} / ${count}` : '0 / 0'}</span>
	</div>
	<button
		type="button"
		class="toggle"
		aria-label={shown ? text.hide : text.show}
		aria-expanded={shown}
		onclick={toggle}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" /></svg>
	</button>
</div>

<style>
	.shell {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 10;
	}

	.live {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.pill {
		box-sizing: border-box;
		position: absolute;
		left: 50%;
		bottom: max(16px, env(safe-area-inset-bottom));
		translate: -50% 8px;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 4px;
		border-radius: 26px;
		flex-wrap: wrap;
		justify-content: center;
		width: max-content;
		max-width: calc(100% - 24px);
		background: rgb(10 10 10 / 0.86);
		backdrop-filter: blur(12px);
		color: #f5f5f5;
		font: 500 13px/1 system-ui, sans-serif;
		font-variant-numeric: tabular-nums;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 200ms ease-out,
			translate 200ms ease-out,
			visibility 0s linear 200ms;
	}

	.pill.visible {
		opacity: 1;
		visibility: visible;
		translate: -50% 0;
		pointer-events: auto;
		transition:
			opacity 200ms ease-out,
			translate 200ms ease-out,
			visibility 0s;
	}

	.label {
		display: flex;
		align-items: center;
		padding-inline: 8px;
	}

	@media (max-width: 520px) {
		.label {
			flex: 1 0 100%;
			justify-content: center;
		}
	}

	button {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: inherit;
		cursor: pointer;
	}

	@media (hover: hover) {
		button:where(:not(.toggle)):hover {
			background: rgb(255 255 255 / 0.12);
		}
	}

	button:focus-visible {
		outline: 2px solid #f5f5f5;
		outline-offset: -2px;
	}

	.shuffle {
		position: relative;
		opacity: 0.6;
	}

	.shuffle[aria-pressed='true'] {
		opacity: 1;
		background: rgb(255 255 255 / 0.2);
	}

	.shuffle[aria-pressed='true']::after {
		content: '';
		position: absolute;
		bottom: 5px;
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: currentColor;
	}

	svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.position {
		padding-inline: 8px 12px;
	}

	.toggle {
		display: none;
		position: absolute;
		right: max(8px, env(safe-area-inset-right));
		bottom: max(8px, env(safe-area-inset-bottom));
		background: rgb(10 10 10 / 0.86);
		color: #f5f5f5;
		pointer-events: auto;
	}

	@media (hover: none) {
		.toggle {
			display: grid;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pill:not([data-motion='full']) {
			translate: -50% 0;
		}
	}

	.pill[data-motion='reduce'] {
		translate: -50% 0;
	}
</style>
