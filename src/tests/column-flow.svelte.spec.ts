import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxeViolations } from './axe.ts';
import ColumnFlowFixture from './ColumnFlowFixture.svelte';

const GUTTER = 24;
const SCREEN = 6;
const MAX_ECHOES = 16;

const root = () => document.querySelector<HTMLElement>('.column-flow')!;
const rows = () => [...document.querySelectorAll<HTMLElement>('.column-flow > ul[role="list"] > li')];
const row = (position: number) => document.querySelector<HTMLElement>(`.column-flow > ul[role="list"] > li[aria-posinset="${position}"]`)!;
const startIndex = () => Number(rows().find((li) => !li.inert)?.getAttribute('aria-posinset')) - 1;
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const layer = () => document.querySelector<HTMLElement>('.column-flow > .echoes')!;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function watchClones() {
	const watched = layer();
	const seen = { echoes: 0, copies: 0, mostEchoes: 0 };
	new MutationObserver((records) => {
		for (const node of records.flatMap((record) => [...record.addedNodes]) as HTMLElement[]) {
			if ('echo' in node.dataset) seen.echoes++;
			if ('copy' in node.dataset) seen.copies++;
		}
		seen.mostEchoes = Math.max(seen.mostEchoes, watched.querySelectorAll('[data-echo]').length);
	}).observe(watched, { childList: true });
	return seen;
}

function emulateMotion(value: 'reduce' | 'no-preference') {
	const session = cdp() as unknown as { send(method: string, params: object): Promise<unknown> };
	return session.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
}

async function mount(props: Record<string, unknown> = {}) {
	const screen = render(ColumnFlowFixture, props);
	await expect.poll(() => root().querySelector('ul[data-measured]')).not.toBeNull();
	return screen;
}

async function rest(start: number) {
	await expect.poll(() => [root().hasAttribute('data-moving'), startIndex()], { timeout: 5000 }).toEqual([false, start]);
}

async function press(key: string, start: number) {
	await userEvent.keyboard(`{${key}}`);
	await rest(start);
}

function wheel(init: WheelEventInit) {
	const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
	root().dispatchEvent(event);
	return event.defaultPrevented;
}

async function touch(from: Element, dx: number, dy: number) {
	const session = cdp() as unknown as { send(method: string, params: object): Promise<unknown> };
	const frame = window.frameElement!.getBoundingClientRect();
	const scale = frame.width / window.innerWidth;
	const box = from.getBoundingClientRect();
	const at = (f: number) => ({
		x: frame.x + (box.x + box.width / 2 + dx * f) * scale,
		y: frame.y + (box.y + box.height / 2 + dy * f) * scale,
	});
	await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] });
	if (dx || dy) {
		for (let n = 1; n <= 5; n++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(n / 5)] });
	}
	await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

beforeEach(async () => {
	await page.viewport(1280, 800);
	await emulateMotion('no-preference');
});

afterEach(async () => {
	await emulateMotion('no-preference');
});

describe('ColumnFlow layout', () => {
	it('fills two columns of three rows and keeps only the window in the DOM', async () => {
		await mount();
		await rest(0);
		expect(rows()).toHaveLength(SCREEN + 1);
		expect(rows().filter((li) => !li.inert)).toHaveLength(SCREEN);
		expect(row(4).getBoundingClientRect().x).toBeGreaterThan(row(1).getBoundingClientRect().right);
		expect(row(4).getBoundingClientRect().y).toBeCloseTo(row(1).getBoundingClientRect().y);
		expect(row(1).getAttribute('aria-setsize')).toBe('40');
	});

	it('accepts a unitless zero gutter', async () => {
		await mount({ gutter: '0' });
		await rest(0);
		expect(row(4).getBoundingClientRect().x - row(1).getBoundingClientRect().x).toBeCloseTo(300, 0);
	});

	it('moves a row between columns as the same element', async () => {
		await mount({ motion: 'move' });
		const crossing = row(4);
		const top = crossing.getBoundingClientRect();
		root().focus();
		await press('ArrowDown', 1);
		expect(row(4)).toBe(crossing);
		expect(crossing.getBoundingClientRect().x).toBeLessThan(top.x);
		expect(crossing.getBoundingClientRect().y).toBeGreaterThan(top.y);
	});

	it('wraps a row over the top of its column without fading or shrinking it', async () => {
		await mount({ motion: 'wrap' });
		const crossing = row(4);
		const size = [crossing.offsetWidth, crossing.offsetHeight];
		const samples: { y: number; opacity: string; size: number[] }[] = [];
		root().focus();
		root().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		for (let n = 0; n < 40; n++) {
			await nextFrame();
			const y = crossing.getBoundingClientRect().y - root().getBoundingClientRect().y;
			samples.push({ y, opacity: crossing.style.opacity, size: [crossing.offsetWidth, crossing.offsetHeight] });
		}
		await rest(1);
		for (const sample of samples) {
			expect(sample.opacity).toBe('1');
			expect(sample.size).toEqual(size);
		}
		expect(Math.min(...samples.map((sample) => sample.y))).toBeLessThan(GUTTER);
	});
});

describe('ColumnFlow input', () => {
	it('takes a vertical wheel only when the list can move', async () => {
		await mount();
		expect(wheel({ deltaY: -60 })).toBe(false);
		expect(wheel({ deltaX: 90, deltaY: 60 })).toBe(false);
		expect(wheel({ deltaY: 60, ctrlKey: true })).toBe(false);
		await rest(0);
		expect(wheel({ deltaY: 120 })).toBe(true);
		await rest(2);
	});

	it('steps, pages and jumps with keys', async () => {
		await mount();
		root().focus();
		await press('ArrowDown', 1);
		await press('ArrowUp', 0);
		await press('PageDown', SCREEN);
		await press('PageUp', 0);
		await press('End', 39);
		await press('Home', 0);
	});

	it('leaves Shift+Arrow to the browser', async () => {
		await mount();
		root().focus();
		for (const key of ['ArrowDown', 'ArrowUp']) {
			const event = new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true, cancelable: true });
			root().dispatchEvent(event);
			expect(event.defaultPrevented, key).toBe(false);
		}
		await nextFrame();
		await rest(0);
	});

	it('leaves keys alone in a field inside a row', async () => {
		await mount();
		const note = row(1).querySelector<HTMLInputElement>('input[type="text"]')!;
		note.focus();
		await userEvent.keyboard('{ArrowDown}{PageDown}{End}');
		await nextFrame();
		await rest(0);
		expect(document.activeElement).toBe(note);
	});

	it('follows a vertical touch drag but not a horizontal one', async () => {
		await mount();
		await touch(row(2), -150, 0);
		await nextFrame();
		await rest(0);
		await touch(row(3), 0, -100);
		await expect.poll(() => [root().hasAttribute('data-moving'), startIndex() > 0]).toEqual([false, true]);
	});

	it('lets a tap on a link click it', async () => {
		const onpick = vi.fn();
		await mount({ onpick });
		await touch(row(2).querySelector('a')!, 0, 0);
		await expect.poll(() => onpick.mock.calls).toEqual([[1]]);
		await rest(0);
	});

	it('turns a screen with the page buttons and marks the ends', async () => {
		await mount({ count: 8 });
		const previous = page.getByRole('button', { name: 'Previous items' }).element() as HTMLButtonElement;
		const next = page.getByRole('button', { name: 'Next items' }).element() as HTMLButtonElement;
		expect(previous.getAttribute('aria-disabled')).toBe('true');
		next.focus();
		expect(next.getBoundingClientRect().width).toBeGreaterThan(40);
		next.click();
		await rest(6);
		next.click();
		await rest(7);
		expect(next.getAttribute('aria-disabled')).toBe('true');
		expect(document.activeElement).toBe(next);
		previous.click();
		await rest(1);
	});

	it('moves focus to the list when the focused row leaves', async () => {
		await mount();
		row(1).querySelector('a')!.focus();
		await press('ArrowDown', 1);
		expect(document.activeElement).toBe(root());
	});
});

describe('ColumnFlow robustness', () => {
	it('moves focus to the list when a resize removes the focused row', async () => {
		const screen = await mount();
		row(6).querySelector('a')!.focus();
		await screen.rerender({ height: 160 });
		await expect.poll(() => row(6)?.inert ?? true).toBe(true);
		expect(document.activeElement).toBe(root());
	});

	it('has no axe violations', async () => {
		const { container } = await mount();
		await expectNoAxeViolations(container);
	});

	it('survives items shrinking under the scroll position, down to none', async () => {
		const screen = await mount();
		root().focus();
		await press('End', 39);
		await screen.rerender({ count: 5 });
		await expect.poll(() => startIndex()).toBe(4);
		await press('ArrowUp', 3);
		await screen.rerender({ count: 0 });
		await expect.poll(() => rows()).toHaveLength(0);
		await userEvent.keyboard('{ArrowDown}{End}');
		wheel({ deltaY: 60 });
		await screen.rerender({ count: 10 });
		await expect.poll(() => rows().length).toBeGreaterThan(0);
	});

	it('jumps whole steps under reduced motion', async () => {
		await mount({ motion: 'wrap' });
		await emulateMotion('reduce');
		const first = row(1).style.translate;
		root().focus();
		await userEvent.keyboard('{ArrowDown}');
		await nextFrame();
		expect(row(2).style.translate).toBe(first);
		expect(root().hasAttribute('data-moving')).toBe(false);
	});
});

describe('ColumnFlow echoes', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it.each(['shrink', 'fade'])('leaves one %s echo per column boundary and removes it', async (motion) => {
		await mount({ motion, width: 900 });
		const seen = watchClones();
		root().focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => seen.echoes).toBe(2);
		await wait(600);
		expect(layer().children).toHaveLength(0);
	});

	it('never keeps more than 16 echoes', async () => {
		await mount({ width: 5200, count: 200 });
		const seen = watchClones();
		root().focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => seen.echoes).toBe(MAX_ECHOES + 1);
		expect(seen.mostEchoes).toBe(MAX_ECHOES);
	});

	it('doubles crossing rows during fast scrolling and leaves no clones at rest', async () => {
		await mount({ count: 200 });
		const seen = watchClones();
		root().focus();
		for (let n = 0; n < 20; n++) {
			await userEvent.keyboard('{PageDown}');
			await nextFrame();
		}
		await expect.poll(() => root().hasAttribute('data-moving'), { timeout: 3000 }).toBe(false);
		expect(seen.copies).toBeGreaterThan(0);
		await wait(600);
		expect(layer().children).toHaveLength(0);
	});

	it('strips id and name from clones so the original radio stays checked', async () => {
		await mount();
		const radio = row(4).querySelector<HTMLInputElement>('input[type="radio"]')!;
		radio.click();
		const seen = watchClones();
		root().focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => seen.echoes).toBe(1);
		expect(layer().querySelector('input')).not.toBeNull();
		expect(layer().querySelector('[id], [name]')).toBeNull();
		expect(radio.checked).toBe(true);
	});

	it('mounts the row content once per row', async () => {
		const onrowmount = vi.fn();
		await mount({ onrowmount });
		await rest(0);
		onrowmount.mockClear();
		root().focus();
		await press('ArrowDown', 1);
		await press('ArrowDown', 2);
		expect(onrowmount.mock.calls).toEqual([[SCREEN + 1], [SCREEN + 2]]);
	});

	it.each(['move', 'wrap'])('makes no clones in %s', async (motion) => {
		await mount({ motion });
		const seen = watchClones();
		root().focus();
		await press('ArrowDown', 1);
		await press('End', 39);
		expect([seen.echoes, seen.copies]).toEqual([0, 0]);
	});

	it('makes no clones under reduced motion', async () => {
		await mount();
		await emulateMotion('reduce');
		const seen = watchClones();
		root().focus();
		await press('ArrowDown', 1);
		await press('End', 39);
		expect([seen.echoes, seen.copies]).toEqual([0, 0]);
	});
});
