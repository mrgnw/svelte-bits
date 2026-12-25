import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { SlideshowItem } from '#lib/slideshow/index.js';
import Stage from './CoverflowSliversGalleryStage.svelte';
import { expectNoAxeViolations } from './axe';
import { item, itemsOf, mains, numberOf, stageOf, tiles, wait } from './slideshow-fixtures';

const items = itemsOf(12);
const WIDTH = 700;
const HEIGHT = 400;

type Props = Record<string, unknown>;

function mount(props: Props = {}) {
	const onselect = vi.fn();
	const view = render(Stage, { design: 'gallery', items, index: 0, onselect, width: WIDTH, height: HEIGHT, ...props } as never);
	return { onselect, ...view };
}

const tileFor = (i: number, root: ParentNode = document) => root.querySelector<HTMLButtonElement>(`[data-tile="${i}"]`)!;
const dialogs = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
const frameOf = (i: number, root: ParentNode = document) => root.querySelector<HTMLElement>(`dialog[open] [data-frame="${i}"]`);
const viewerImage = (i: number) => frameOf(i)?.querySelector<HTMLImageElement>('.full img') ?? null;

async function ready(root: ParentNode = document) {
	await expect.poll(() => tiles(root).length).toBeGreaterThan(1);
}

async function openAt(i: number, root: ParentNode = document) {
	tileFor(i, root).click();
	await expect.poll(() => frameOf(i, root)).not.toBeNull();
}

function key(target: Element, name: string) {
	const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	return event;
}

function pointer(target: Element, type: string, x: number, y: number) {
	target.dispatchEvent(
		new PointerEvent(type, { pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true })
	);
}

async function drag(target: Element, from: { x: number; y: number }, dx: number, steps: number, pause: number) {
	pointer(target, 'pointerdown', from.x, from.y);
	for (let step = 1; step <= steps; step++) {
		await wait(pause);
		pointer(target, 'pointermove', from.x + (dx * step) / steps, from.y);
	}
	pointer(target, 'pointerup', from.x + dx, from.y);
}

beforeAll(async () => {
	await page.viewport(900, 700);
});

beforeEach(() => {
	vi.spyOn(HTMLElement.prototype, 'setPointerCapture').mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('GallerySlideshow standing alone', () => {
	it('renders every photo as a tile with one marked current', async () => {
		mount({ index: 2 });
		await ready();
		expect(tiles()).toHaveLength(items.length);
		expect(mains()).toHaveLength(1);
		expect(numberOf(mains()[0])).toBe(3);
		expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
		expect(tiles().map((tile) => tile.getAttribute('aria-label'))).toContain('Open photo 3');
		expect(dialogs()).toHaveLength(0);
	});

	it('opens a dialog for the clicked tile and emits its index', async () => {
		const { onselect } = mount();
		await ready();
		await openAt(2);
		expect(onselect).toHaveBeenCalledWith(2, 0);
		expect(dialogs()).toHaveLength(1);
		expect(dialogs()[0].getAttribute('aria-label')).toBe('Photo viewer');
		expect(dialogs()[0].querySelector('[aria-live="polite"]')!.textContent).toBe(`3 / ${items.length}`);
		expect(tileFor(2).getAttribute('aria-current')).toBe('true');
	});

	it('steps with the arrow keys inside the dialog and wraps at both ends', async () => {
		const { onselect } = mount({ follow: true });
		await ready();
		await openAt(0);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => frameOf(items.length - 1)).not.toBeNull();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => frameOf(0)).not.toBeNull();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => frameOf(1)).not.toBeNull();
		const emitted = onselect.mock.calls.map(([i]) => i);
		expect(emitted).toEqual([0, items.length - 1, 0, 1]);
		expect(emitted.every((i) => Number.isInteger(i) && i >= 0 && i < items.length)).toBe(true);
	});

	it('steps the dialog even when the parent does not follow the index', async () => {
		mount();
		await ready();
		await openAt(2);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => frameOf(3)).not.toBeNull();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => frameOf(2)).not.toBeNull();
	});

	it('consumes the dialog arrow keys so an outer handler can yield', async () => {
		mount();
		await ready();
		await openAt(2);
		const dialog = dialogs()[0];
		const outer = vi.fn();
		document.body.addEventListener('keydown', outer);
		const right = key(dialog, 'ArrowRight');
		const other = key(dialog, 'a');
		document.body.removeEventListener('keydown', outer);
		expect(right.defaultPrevented).toBe(true);
		expect(other.defaultPrevented).toBe(false);
		expect(outer).toHaveBeenCalledTimes(2);
	});

	it('closes on Escape and returns focus to the tile of the photo being shown', async () => {
		mount({ follow: true });
		await ready();
		await openAt(2);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => frameOf(3)).not.toBeNull();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialogs().length, { timeout: 3000 }).toBe(0);
		await expect.poll(() => document.activeElement).toBe(tileFor(3));
	});

	it('closes from its Close button and returns focus', async () => {
		mount();
		await ready();
		await openAt(4);
		dialogs()[0].querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
		await expect.poll(() => dialogs().length, { timeout: 3000 }).toBe(0);
		await expect.poll(() => document.activeElement).toBe(tileFor(4));
	});

	it('restores the scroll position of the shown photo when it closes', async () => {
		mount({ items: itemsOf(60), height: 300 });
		await ready();
		const scroller = stageOf().querySelector<HTMLElement>('.stage')!;
		tileFor(0).scrollIntoView({ block: 'nearest' });
		await openAt(0);
		await wait(700);
		for (let k = 0; k < 40; k++) key(dialogs()[0], 'ArrowRight');
		await expect.poll(() => frameOf(40)).not.toBeNull();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialogs().length, { timeout: 3000 }).toBe(0);
		const box = scroller.getBoundingClientRect();
		const tile = tileFor(40).getBoundingClientRect();
		expect(scroller.scrollTop).toBeGreaterThan(0);
		expect(tile.top).toBeGreaterThanOrEqual(box.top - 1);
		expect(tile.bottom).toBeLessThanOrEqual(box.bottom + 1);
		expect(document.activeElement).toBe(tileFor(40));
	});

	it('names the viewer image from alt, or "Photo N of M" only when alt is undefined', async () => {
		const mixed: SlideshowItem[] = itemsOf(6).map((entry, k) => {
			if (k === 2) return { ...entry, alt: undefined };
			if (k === 3) return { ...entry, alt: '' };
			return entry;
		});
		mount({ items: mixed });
		await ready();

		await openAt(1);
		expect(viewerImage(1)!.alt).toBe('Photo p1');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => viewerImage(2)).not.toBeNull();
		expect(viewerImage(2)!.alt).toBe('Photo 3 of 6');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => viewerImage(3)).not.toBeNull();
		expect(viewerImage(3)!.alt).toBe('');
		expect(frameOf(3)!.querySelectorAll('img[alt=""]').length).toBeGreaterThan(0);
		expect(dialogs()[0].querySelector('img[alt^="Photo 4"]')).toBeNull();
	});

	it('keeps the thumbnail in the viewer decorative', async () => {
		mount();
		await ready();
		await openAt(1);
		const images = [...frameOf(1)!.querySelectorAll('img')];
		expect(images.map((img) => img.alt)).toEqual(['', 'Photo p1']);
	});

	it('steps on a fast horizontal flick', async () => {
		const { onselect } = mount({ follow: true });
		await ready();
		await openAt(2);
		const viewer = dialogs()[0].querySelector('.viewer')!;
		const from = { x: 300, y: 300 };
		await drag(viewer, from, -160, 6, 8);
		await expect.poll(() => frameOf(3)).not.toBeNull();
		await drag(viewer, from, 160, 6, 8);
		await expect.poll(() => frameOf(2)).not.toBeNull();
		expect(onselect.mock.calls.map(([i]) => i)).toEqual([2, 3, 2]);
	});

	it('steps on a slow drag but not on a drag that starts on its buttons', async () => {
		const { onselect } = mount({ follow: true });
		await ready();
		await openAt(2);
		const viewer = dialogs()[0].querySelector('.viewer')!;
		await drag(viewer, { x: 300, y: 300 }, -100, 10, 60);
		await expect.poll(() => frameOf(3)).not.toBeNull();

		const close = dialogs()[0].querySelector('button[aria-label="Close"]')!;
		await drag(close, { x: 300, y: 300 }, -200, 6, 8);
		await wait(300);
		expect(frameOf(3)).not.toBeNull();
		expect(dialogs()).toHaveLength(1);
		expect(onselect.mock.calls.map(([i]) => i)).toEqual([2, 3]);
	});

	it('does not step on a short or tap-sized drag', async () => {
		const { onselect } = mount();
		await ready();
		await openAt(2);
		const viewer = dialogs()[0].querySelector('.viewer')!;
		await drag(viewer, { x: 300, y: 300 }, 20, 4, 8);
		await drag(viewer, { x: 300, y: 300 }, 0, 1, 8);
		await wait(200);
		expect(frameOf(2)).not.toBeNull();
		expect(onselect.mock.calls.map(([i]) => i)).toEqual([2]);
	});

	it('opens and closes with a fade under reduced motion', async () => {
		mount({ reducedMotion: true });
		await ready();
		await openAt(3);
		expect(tileFor(3).style.opacity).toBe('');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialogs().length, { timeout: 3000 }).toBe(0);
		await expect.poll(() => document.activeElement).toBe(tileFor(3));
	});

	it('keeps two instances independent', async () => {
		const { onselect } = mount({ instances: 2, width: 400 });
		await expect.poll(() => tiles(stageOf(1)).length).toBeGreaterThan(1);
		expect(mains(stageOf(0))).toHaveLength(1);
		expect(mains(stageOf(1))).toHaveLength(1);
		await openAt(3, stageOf(1));
		expect(dialogs()).toHaveLength(1);
		expect(stageOf(1).contains(dialogs()[0])).toBe(true);
		expect(onselect).toHaveBeenCalledWith(3, 1);
		expect(onselect.mock.calls.every(([, instance]) => instance === 1)).toBe(true);
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialogs().length, { timeout: 3000 }).toBe(0);
		expect(numberOf(mains(stageOf(0))[0])).toBe(1);
	});

	it('clamps an out-of-range index for rendering without writing back', async () => {
		const { onselect } = mount({ index: 99 });
		await ready();
		expect(mains()).toHaveLength(1);
		expect(numberOf(mains()[0])).toBe(items.length);
		await wait(300);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('follows a parent index change without writing it back', async () => {
		const { onselect, rerender } = mount();
		await ready();
		await rerender({ index: 5 });
		await expect.poll(() => numberOf(mains()[0])).toBe(6);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('renders an empty list without tiles', async () => {
		const { onselect } = mount({ items: [] });
		await wait(200);
		expect(tiles()).toHaveLength(0);
		expect(stageOf().querySelector('[role="list"]')).not.toBeNull();
		expect(onselect).not.toHaveBeenCalled();
	});

	it('opens a single item and closes it again', async () => {
		const { onselect } = mount({ items: [item('only')] });
		await expect.poll(() => tiles().length).toBe(1);
		expect(mains()).toHaveLength(1);
		await openAt(0);
		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialogs().length, { timeout: 3000 }).toBe(0);
		expect(onselect.mock.calls.every(([i]) => i === 0)).toBe(true);
	});

	it('has no axe violations closed or open', async () => {
		mount({ index: 2 });
		await ready();
		await expectNoAxeViolations();
		await openAt(2);
		await Promise.all(document.getAnimations().map((animation) => animation.finished));
		await expectNoAxeViolations();
	});

	it('hands scrolling back to the page at the end of its rows', async () => {
		render(Stage, { design: 'gallery', items: itemsOf(8), index: 0, onselect: vi.fn() } as never);
		await expect.poll(() => tiles().length).toBeGreaterThan(0);
		expect(getComputedStyle(document.querySelector('.stage .stage')!).overscrollBehaviorY).toBe('auto');
	});
});
