import type { Attachment } from 'svelte/attachments'
import { stageHooks, type GalleryController } from './gallery-controller.svelte.js'

export type GalleryKeyAction = 'next' | 'previous'
export type GalleryExtraKeys = Readonly<Record<string, GalleryKeyAction>>

export interface GalleryKeysOptions {
	scope?: 'stage' | 'document'
	extraKeys?: () => GalleryExtraKeys | undefined
}

function typing(target: EventTarget | null): boolean {
	return target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable], [role="textbox"]') !== null
}

function keepsSpace(target: EventTarget | null): boolean {
	return target instanceof HTMLElement && target.closest('button, a, summary, [role="button"], [role="link"]') !== null
}

function ignored(event: KeyboardEvent): boolean {
	return event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || typing(event.target)
}

function act(controller: GalleryController, event: KeyboardEvent, extra: GalleryExtraKeys | undefined): boolean {
	switch (event.key) {
		case ' ':
			if (keepsSpace(event.target)) return false
			if (!event.repeat) controller.toggle()
			return true
		case 'ArrowRight':
			controller.next()
			return true
		case 'ArrowLeft':
			controller.previous()
			return true
		case 'Home':
			controller.first()
			return true
		case 'End':
			controller.last()
			return true
	}
	const action = extra && Object.hasOwn(extra, event.key) ? extra[event.key] : undefined
	if (action === undefined) return false
	controller[action]()
	return true
}

export function galleryKeys(controller: GalleryController, options: GalleryKeysOptions = {}): Attachment<HTMLElement> {
	return (stage) => {
		const target: HTMLElement | Document = options.scope === 'document' ? stage.ownerDocument : stage
		const onkeydown = (event: KeyboardEvent) => {
			if (ignored(event)) return
			if (act(controller, event, options.extraKeys?.())) event.preventDefault()
		}
		const onkeyup = (event: KeyboardEvent) => {
			if (event.key !== ' ' || typing(event.target) || keepsSpace(event.target)) return
			event.preventDefault()
		}
		target.addEventListener('keydown', onkeydown as EventListener)
		target.addEventListener('keyup', onkeyup as EventListener)
		return () => {
			target.removeEventListener('keydown', onkeydown as EventListener)
			target.removeEventListener('keyup', onkeyup as EventListener)
		}
	}
}

export function galleryPlayback(controller: GalleryController, options: { resumeAfter?: number } = {}): Attachment<HTMLElement> {
	return (stage) => {
		const playback = stageHooks(controller).watch(options.resumeAfter ?? 0)
		const doc = stage.ownerDocument
		let intersecting = false
		const update = () => playback.setOnScreen(intersecting && !doc.hidden)
		const observer = new IntersectionObserver(([entry]) => {
			intersecting = entry.isIntersecting
			update()
		})
		observer.observe(stage)
		doc.addEventListener('visibilitychange', update)
		return () => {
			observer.disconnect()
			doc.removeEventListener('visibilitychange', update)
			playback.release()
		}
	}
}
