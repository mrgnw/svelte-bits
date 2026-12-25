import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Stage from './CoverflowSliversGalleryStage.svelte';
import { expectNoAxeViolations } from './axe';
import { item, itemsOf, mains, nextFrames, numberOf, stageOf, tiles, wait } from './slideshow-fixtures';

const items = itemsOf(8);
const strip = () => document.querySelector<HTMLElement>('[aria-label="Photo strip"]')!;

function mount(props: Partial<Parameters<typeof render<typeof Stage>>[1]> = {}) {
	const onselect = vi.fn();
	const view = render(Stage, { design: 'coverflow', items, index: 0, onselect, ...props } as never);
	return { onselect, ...view };
}

const mainPhoto = () => numberOf(mains()[0]);

function centeredOffset(node: HTMLElement, slide: HTMLElement) {
	const slideMiddle = slide.offsetLeft + slide.offsetWidth / 2;
	return Math.abs(slideMiddle - (node.scrollLeft + node.clientWidth / 2));
}

describe('CoverflowSlideshow standing alone', () => {
	it('renders a strip with exactly one main photo at the requested index', async () => {
		mount({ index: 2 });
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		expect(mains()).toHaveLength(1);
		expect(mainPhoto()).toBe(3);
		expect(mains()[0].getAttribute('aria-current')).toBe('true');
		expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
		expect(mains()[0].querySelector('img')!.alt).toBe('Photo p2');
	});

	it('brings its own size container', async () => {
		mount();
		await expect.poll(() => tiles().length).toBeGreaterThan(0);
		const stage = strip().parentElement!;
		expect(getComputedStyle(stage).containerType).toBe('size');
		expect(stage.getBoundingClientRect().height).toBe(500);
		const slide = mains()[0].getBoundingClientRect();
		expect(slide.height).toBeLessThanOrEqual(500);
		expect(slide.width).toBeGreaterThan(100);
	});

	it('emits only valid indices when slides are clicked', async () => {
		const { onselect } = mount();
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		for (const tile of tiles()) tile.click();
		const emitted = onselect.mock.calls.map(([i]) => i);
		expect(emitted.length).toBeGreaterThan(0);
		expect(emitted.every((i) => Number.isInteger(i) && i >= 0 && i < items.length)).toBe(true);
	});

	it('selects the focused slide with Enter', async () => {
		const { onselect } = mount();
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		const target = tiles().find((tile) => !tile.hasAttribute('data-main') && numberOf(tile) === 2)!;
		target.focus();
		await userEvent.keyboard('{Enter}');
		expect(onselect).toHaveBeenCalledWith(1, 0);
	});

	it('glides to a clicked slide and settles it in the centre', async () => {
		const { onselect } = mount();
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		const target = tiles().find((tile) => !tile.hasAttribute('data-main') && numberOf(tile) === 2)!;
		const slot = target.dataset.slot!;
		target.click();
		await expect.poll(() => mainPhoto()).toBe(2);
		await expect.poll(() => centeredOffset(strip(), strip().querySelector<HTMLElement>(`[data-slot="${slot}"]`)!), { timeout: 4000 }).toBeLessThan(1);
		expect(strip().classList.contains('gliding')).toBe(false);
		expect(onselect.mock.calls.map(([i]) => i)).toEqual([1]);
	});

	it('scrolls to a parent index change and does not write it back', async () => {
		const { onselect, rerender } = mount();
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		await rerender({ index: 5 });
		await expect.poll(() => mainPhoto()).toBe(6);
		await expect
			.poll(() => centeredOffset(strip(), mains()[0]), { timeout: 4000 })
			.toBeLessThan(1);
		await wait(300);
		expect(onselect).not.toHaveBeenCalled();
		await rerender({ index: 1 });
		await expect.poll(() => mainPhoto()).toBe(2);
		await expect.poll(() => centeredOffset(strip(), mains()[0]), { timeout: 4000 }).toBeLessThan(1);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('reports the photo the user scrolls to', async () => {
		const { onselect } = mount();
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		const target = tiles().find((tile) => !tile.hasAttribute('data-main') && numberOf(tile) === 4)!;
		strip().scrollTo({ left: target.offsetLeft + target.offsetWidth / 2 - strip().clientWidth / 2, behavior: 'instant' });
		await expect.poll(() => onselect.mock.calls.map(([i]) => i), { timeout: 3000 }).toEqual([3]);
		expect(mainPhoto()).toBe(4);
	});

	it('jumps without gliding under reduced motion', async () => {
		mount({ reducedMotion: true });
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		expect(strip().classList.contains('still')).toBe(true);
		const target = tiles().find((tile) => !tile.hasAttribute('data-main') && numberOf(tile) === 3)!;
		target.click();
		await nextFrames(3);
		expect(strip().classList.contains('gliding')).toBe(false);
		await expect.poll(() => centeredOffset(strip(), mains()[0])).toBeLessThan(1);
	});

	it('glides by default and is not marked still', async () => {
		mount({ reducedMotion: false });
		await expect.poll(() => tiles().length).toBeGreaterThan(0);
		expect(strip().classList.contains('still')).toBe(false);
	});

	it('keeps two instances independent', async () => {
		const { onselect } = mount({ instances: 2 });
		await expect.poll(() => tiles(stageOf(1)).length).toBeGreaterThan(items.length);
		expect(mains(stageOf(0))).toHaveLength(1);
		expect(mains(stageOf(1))).toHaveLength(1);
		const target = tiles(stageOf(1)).find((tile) => !tile.hasAttribute('data-main') && numberOf(tile) === 3)!;
		target.click();
		await expect.poll(() => numberOf(mains(stageOf(1))[0])).toBe(3);
		expect(numberOf(mains(stageOf(0))[0])).toBe(1);
		expect(onselect.mock.calls.every(([, instance]) => instance === 1)).toBe(true);
	});

	it('clamps an out-of-range index for rendering without writing back', async () => {
		const { onselect } = mount({ index: 99 });
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		expect(mains()).toHaveLength(1);
		expect(mainPhoto()).toBe(items.length);
		await wait(300);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('renders an empty stage for no items', async () => {
		const { onselect } = mount({ items: [] });
		await nextFrames();
		expect(tiles()).toHaveLength(0);
		expect(strip()).not.toBeNull();
		expect(onselect).not.toHaveBeenCalled();
	});

	it('shows a single item as its main photo', async () => {
		const { onselect } = mount({ items: [item('only')] });
		await expect.poll(() => tiles().length).toBeGreaterThan(0);
		expect(mains()).toHaveLength(1);
		expect(mainPhoto()).toBe(1);
		await wait(300);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('has no axe violations', async () => {
		mount({ index: 2 });
		await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
		await expectNoAxeViolations();
	});

	it('loads the two photos on each side of the main one before they are asked for', async () => {
		const { rerender } = mount();
		const eager = () =>
			tiles()
				.filter((tile) => tile.querySelector('img')!.loading === 'eager')
				.map((tile) => Number(tile.dataset.slot));
		await expect.poll(eager).toEqual([-2, -1, 0, 1, 2]);
		await rerender({ index: 3 });
		await expect.poll(eager).toEqual([-2, -1, 0, 1, 2, 3, 4, 5]);
	});

	describe('on a tall stage', () => {
		const tall = { width: 300, height: 500 };
		const addPageHeight = () => {
			const filler = document.body.appendChild(document.createElement('div'));
			filler.style.height = '3000px';
			return () => filler.remove();
		};

		it('runs the strip sideways when the page has more to show', async () => {
			const removeFiller = addPageHeight();
			const { onselect } = mount(tall);
			await expect.poll(() => getComputedStyle(strip()).flexDirection).toBe('row');
			expect(getComputedStyle(strip()).overflowY).toBe('hidden');
			expect(getComputedStyle(strip()).overscrollBehaviorY).toBe('auto');
			await expect.poll(() => centeredOffset(strip(), mains()[0])).toBeLessThan(1);
			const target = tiles().find((tile) => !tile.hasAttribute('data-main') && numberOf(tile) === 2)!;
			strip().scrollTo({ left: target.offsetLeft + target.offsetWidth / 2 - strip().clientWidth / 2, behavior: 'instant' });
			await expect.poll(() => onselect.mock.calls.map(([i]) => i), { timeout: 3000 }).toEqual([1]);
			removeFiller();
		});

		it('notices at the next gesture that a scrolling container has grown', async () => {
			mount(tall);
			await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
			const panel = stageOf().parentElement!;
			panel.style.cssText = 'height: 500px; overflow-y: auto';
			await wait(100);
			expect(getComputedStyle(strip()).overflowY).toBe('auto');
			const filler = panel.appendChild(document.createElement('div'));
			filler.style.height = '2000px';
			await wait(100);
			strip().dispatchEvent(new WheelEvent('wheel', { deltaY: 40, bubbles: true }));
			await expect.poll(() => getComputedStyle(strip()).overflowY).toBe('hidden');
		});

		it('keeps its own scrolling over a page that is locked', async () => {
			const removeFiller = addPageHeight();
			document.body.style.overflow = 'hidden';
			mount(tall);
			await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
			await wait(100);
			expect(getComputedStyle(strip()).overflowY).toBe('auto');
			document.body.style.overflow = '';
			removeFiller();
		});

		it('finishes its glide while the page scrolls under the pointer', async () => {
			const removeFiller = addPageHeight();
			const { rerender } = mount(tall);
			await expect.poll(() => getComputedStyle(strip()).overflowY).toBe('hidden');
			await rerender({ index: 1 });
			await expect.poll(() => strip().classList.contains('gliding'), { interval: 5 }).toBe(true);
			strip().dispatchEvent(new WheelEvent('wheel', { deltaY: 40, bubbles: true }));
			await nextFrames();
			expect(strip().classList.contains('gliding')).toBe(true);
			await expect.poll(() => strip().classList.contains('gliding')).toBe(false);
			expect(mainPhoto()).toBe(2);
			await rerender({ index: 4 });
			await expect.poll(() => strip().classList.contains('gliding'), { interval: 5 }).toBe(true);
			strip().dispatchEvent(new WheelEvent('wheel', { deltaX: 40, bubbles: true }));
			await expect.poll(() => strip().classList.contains('gliding'), { interval: 5 }).toBe(false);
			removeFiller();
		});

		it('keeps its own scrolling when the page has nothing to scroll', async () => {
			mount(tall);
			await expect.poll(() => tiles().length).toBeGreaterThan(items.length);
			await wait(100);
			expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(document.documentElement.clientHeight);
			expect(getComputedStyle(strip()).overflowY).toBe('auto');
		});
	});
});
