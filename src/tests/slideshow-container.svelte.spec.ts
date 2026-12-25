import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	createDesignController,
	createGalleryController,
	GalleryControls,
	type DesignRegistry,
	type SlideshowDesign,
	type SlideshowLabels
} from '#lib/slideshow/index.js';
import { PUBLIC_DESIGNS } from '#lib/slideshow/internal/load-design.js';
import SlideshowStage from './SlideshowStage.svelte';
import { expectNoAxeViolations } from './axe';
import { itemsOf, stageOf, wait } from './slideshow-fixtures';

const items = itemsOf(12);
const ELIGIBLE = ['coverflow', 'deck', 'grid', 'motion', 'slivers', 'voronoi'];

const mount = (props: Record<string, unknown>) => render(SlideshowStage, props as never);
const live = (root: ParentNode = document) => root.querySelector<HTMLElement>('p[aria-live="polite"][aria-atomic="true"]')!;
const pill = (root: ParentNode = document) => root.querySelector<HTMLElement>('[data-slideshow-controls]')!;
const toggle = (root: ParentNode = document) => root.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const layers = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>('[data-design-layer]')];
const onScreen = (el: Element) => getComputedStyle(el).visibility === 'visible';
const insidePill = () => !!document.activeElement?.closest('[data-slideshow-controls]');

function button(name: string, root: ParentNode = document): HTMLButtonElement {
	const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
		(el) => (el.getAttribute('aria-label') ?? el.textContent?.trim()) === name
	);
	if (!found) throw new Error(`no button named "${name}"`);
	return found;
}

const has = (name: string, root: ParentNode = document) =>
	[...root.querySelectorAll('button')].some((el) => (el.getAttribute('aria-label') ?? el.textContent?.trim()) === name);

async function ready(design?: string, root: ParentNode = document) {
	await expect.poll(() => root.querySelector(`[data-design-layer${design ? `="${design}"` : ''}] [data-slideshow-photo]`)).not.toBeNull();
	await expect.poll(() => live(root)?.textContent).toMatch(/\d+ (of|de) \d+$/);
}

async function reveal(root: ParentNode = document) {
	await userEvent.keyboard('{Shift}');
	await expect.poll(() => onScreen(pill(root))).toBe(true);
}

const identity = (count: number) => Array.from({ length: count }, (_, i) => i);

function controllers(design: SlideshowDesign = 'grid', extra: Parameters<typeof createDesignController>[0] = {}) {
	return {
		controller: createGalleryController({ items }),
		designs: createDesignController({ design, seed: 1, ...extra })
	};
}

beforeAll(async () => {
	await page.viewport(1000, 700);
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Slideshow container', () => {
	it('renders with items: one design layer, the gallery overlay and one live region, no picker', async () => {
		mount({ items });
		await ready('deck');
		expect(layers()).toHaveLength(1);
		expect(layers()[0].dataset.designLayer).toBe('deck');
		expect(document.querySelectorAll('[data-main]')).toHaveLength(1);
		expect(pill()).not.toBeNull();
		expect(onScreen(pill())).toBe(false);
		expect(document.querySelectorAll('.slideshow [aria-live]')).toHaveLength(1);
		expect(live().getAttribute('aria-atomic')).toBe('true');
		expect(live().textContent).toBe('Photo 1 of 12');
		expect(document.querySelector('[data-design-controls]')).toBeNull();
		expect(has('Shuffle display styles')).toBe(false);
		const region = document.querySelector<HTMLElement>('.slideshow')!;
		expect([region.getAttribute('role'), region.getAttribute('aria-label'), region.getAttribute('aria-roledescription')]).toEqual([
			'region',
			'Photos',
			'slideshow'
		]);
	});

	it('defines the motion variables, the fade keyframes and the focus ring the designs rely on', async () => {
		mount({ items, design: 'grid' });
		await ready('grid');
		const style = getComputedStyle(document.querySelector('.slideshow')!);
		expect(style.getPropertyValue('--slideshow-fade').trim()).toMatch(/^\d+ms$/);
		expect(style.getPropertyValue('--slideshow-ease').trim()).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
		const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
		expect(rules.some((rule) => rule instanceof CSSKeyframesRule && rule.name === 'slideshow-fade'), 'keyframes').toBe(true);
		expect(rules.some((rule) => rule.cssText.includes('view-transition-group') && rule.cssText.includes('slideshow-photo')), 'view transition').toBe(true);
		expect(rules.some((rule) => rule.cssText.includes('[data-slideshow-photo]') && rule.cssText.includes(':focus-visible')), 'focus ring').toBe(true);
	});

	describe('items XOR controller', () => {
		it('mounts with either one', async () => {
			mount({ items, instances: 1 });
			await ready();
			mount({ controller: createGalleryController({ items }) });
			await expect.poll(() => document.querySelectorAll('.slideshow')).toHaveLength(2);
		});

		for (const [given, props] of [
			['both', { items, controller: createGalleryController({ items }) }],
			['neither', {}]
		] as const) {
			it(`throws a contract error for ${given}`, () => {
				expect(() => mount(props)).toThrow(/slideshow: pass either items or a gallery controller, not both and not neither/);
			});
		}
	});

	it('holds Moving Grid lanes after Pause, and lets them drift before playback was ever used', async () => {
		const { controller, designs } = controllers('motion');
		mount({ controller, designs });
		await ready('motion');
		const held = () => [...document.querySelectorAll('.band')].every((band) => band.hasAttribute('data-still'));
		await expect.poll(() => document.querySelectorAll('.band').length).toBeGreaterThan(0);
		expect(held()).toBe(false);
		controller.play();
		await wait(50);
		expect(held()).toBe(false);
		controller.pause();
		await expect.poll(held).toBe(true);
		controller.play();
		await expect.poll(held).toBe(false);
	});

	it('crossfades a design change with one active stage and an inert hidden outgoing layer', async () => {
		const { controller, designs } = controllers('grid', { shuffle: true });
		mount({ controller, designs, keys: 'stage' });
		await ready('grid');
		stageOf().querySelector<HTMLElement>('.slideshow')!.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => layers().length, { interval: 10 }).toBe(2);
		const all = layers();
		const box = all[0].getBoundingClientRect();
		const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
		const state = all.map((el) => ({
			design: el.dataset.designLayer,
			inert: el.inert,
			hidden: el.getAttribute('aria-hidden'),
			pointer: getComputedStyle(el).pointerEvents,
			hit: el.contains(hit)
		}));
		const active = state.filter((layer) => !layer.inert);
		expect(active).toHaveLength(1);
		expect(active[0].design).not.toBe('grid');
		expect(state.filter((layer) => layer.inert)).toEqual([{ design: 'grid', inert: true, hidden: 'true', pointer: 'none', hit: false }]);
		await expect.poll(() => layers().length).toBe(1);
		expect(layers()[0].dataset.designLayer).toBe(active[0].design);
		expect(designs.shown).toBe(active[0].design);
	});

	it('falls back to the next design when the first load fails, and keeps the stage when a later one fails', async () => {
		const failing: DesignRegistry<SlideshowDesign> = { ...PUBLIC_DESIGNS, voronoi: () => Promise.reject(new Error('chunk failed')) };
		const first = createDesignController({ designs: failing, design: 'voronoi' });
		const view = mount({ items, designs: first });
		await ready('motion');
		expect(layers().map((el) => el.dataset.designLayer)).toEqual(['motion']);
		expect(live().textContent).toBe('Photo 1 of 12');
		view.unmount();

		const later = createDesignController({ designs: { ...failing }, design: 'grid' });
		mount({ items, designs: later, designPicker: true, keys: 'stage' });
		await ready('grid');
		await reveal();
		button('voronoi').click();
		await expect.poll(() => later.failed).toBe('voronoi');
		expect([later.shown, later.displayed]).toEqual(['grid', 'grid']);
		expect(layers().map((el) => el.dataset.designLayer)).toEqual(['grid']);
		button('Next photo').click();
		await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
	});

	describe('idle preload', () => {
		function counting() {
			const loaded: string[] = [];
			const designs = Object.fromEntries(
				Object.entries(PUBLIC_DESIGNS).map(([name, load]) => [name, () => (loaded.push(name), load())])
			) as DesignRegistry<SlideshowDesign>;
			return { loaded, designs };
		}

		it('with design shuffle warms every eligible design once and skips weight 0', async () => {
			const { loaded, designs } = counting();
			mount({ items, designs: createDesignController({ designs, design: 'grid', shuffle: true }) });
			await ready('grid');
			await expect.poll(() => [...loaded].sort(), { timeout: 5000 }).toEqual(ELIGIBLE);
			expect(loaded).not.toContain('gallery');
		});

		it('without design shuffle loads only the shown design', async () => {
			const { loaded, designs } = counting();
			mount({ items, designs: createDesignController({ designs, design: 'grid' }) });
			await ready('grid');
			await wait(2500);
			expect(loaded).toEqual(['grid']);
		});
	});
});

describe('Gallery controls in the container', () => {
	it('names every control and reports its state', async () => {
		mount({ items, design: 'grid' });
		await ready('grid');
		expect(onScreen(pill())).toBe(false);
		await reveal();
		for (const name of ['Previous photo', 'Play slideshow', 'Shuffle photo order', 'Next photo']) expect(onScreen(button(name))).toBe(true);
		expect(button('Play slideshow').getAttribute('aria-pressed')).toBe('false');
		expect(button('Shuffle photo order').getAttribute('aria-pressed')).toBe('false');
		expect(pill().querySelector('.position')!.getAttribute('aria-hidden')).toBe('true');
	});

	it('steps, plays and pauses', async () => {
		mount({ items, design: 'grid' });
		await ready('grid');
		await reveal();
		await userEvent.click(button('Next photo'));
		await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
		await userEvent.click(button('Previous photo'));
		await expect.poll(() => live().textContent).toBe('Photo 1 of 12');
		await userEvent.click(button('Play slideshow'));
		expect(button('Pause slideshow').getAttribute('aria-pressed')).toBe('true');
		await userEvent.click(button('Pause slideshow'));
		expect(button('Play slideshow').getAttribute('aria-pressed')).toBe('false');
	});

	it('photo-order shuffle reorders photos and never changes the design', async () => {
		const { controller, designs } = controllers('grid');
		mount({ controller, designs, designPicker: true });
		await ready('grid');
		await reveal();
		const before = { order: [...controller.order], index: controller.index };
		expect(before.order).toEqual(identity(12));
		const shuffle = button('Shuffle photo order');
		await userEvent.click(shuffle);
		expect(shuffle.getAttribute('aria-pressed')).toBe('true');
		expect(controller.order).not.toEqual(before.order);
		expect(controller.order[controller.index]).toBe(before.order[before.index]);
		expect(designs.shown).toBe('grid');
		expect(button('Shuffle display styles').getAttribute('aria-pressed')).toBe('false');
		for (const step of [2, 3, 4]) {
			await userEvent.click(button('Next photo'));
			await expect.poll(() => live().textContent).toBe(`Photo ${step} of 12`);
		}
		expect(designs.shown).toBe('grid');
		expect(layers().map((el) => el.dataset.designLayer)).toEqual(['grid']);
		const current = controller.order[controller.index];
		await userEvent.click(shuffle);
		expect(shuffle.getAttribute('aria-pressed')).toBe('false');
		expect(controller.order).toEqual(identity(12));
		expect(controller.order[controller.index]).toBe(current);
		expect(designs.shown).toBe('grid');
	});

	it('design shuffle changes designs and never reorders photos', async () => {
		const { controller, designs } = controllers('grid');
		mount({ controller, designs, designPicker: true });
		await ready('grid');
		await reveal();
		const picker = document.querySelector<HTMLElement>('[data-design-controls]')!;
		expect(picker.getAttribute('role')).toBe('group');
		expect(picker.getAttribute('aria-label')).toBe('Slideshow design');
		expect([...picker.querySelectorAll('button:not([aria-label])')].map((el) => el.textContent?.trim())).toEqual([
			'deck',
			'voronoi',
			'motion',
			'grid',
			'coverflow',
			'slivers',
			'gallery'
		]);
		expect(button('grid', picker).getAttribute('aria-pressed')).toBe('true');
		const shuffle = button('Shuffle display styles');
		await userEvent.click(shuffle);
		expect(shuffle.getAttribute('aria-pressed')).toBe('true');
		expect(button('Shuffle photo order').getAttribute('aria-pressed')).toBe('false');
		const seen = new Set<string>();
		for (const step of [2, 3, 4]) {
			button('Next photo').click();
			await expect.poll(() => live().textContent).toBe(`Photo ${step} of 12`);
			seen.add(designs.shown);
		}
		expect(seen.has('grid') && seen.size === 1).toBe(false);
		expect(controller.order).toEqual(identity(12));
		const after = designs.shown;
		expect(button(after, picker).getAttribute('aria-pressed')).toBe('true');
		button('Shuffle display styles').click();
		await expect.poll(() => button('Shuffle display styles').getAttribute('aria-pressed')).toBe('false');
		expect(designs.shown).toBe(after);
		const index = controller.index;
		button('deck', picker).click();
		await expect.poll(() => layers().map((el) => el.dataset.designLayer)).toEqual(['deck']);
		expect([...picker.querySelectorAll('button[aria-pressed="true"]')].map((el) => el.textContent?.trim())).toEqual(['deck']);
		expect(controller.order).toEqual(identity(12));
		expect(controller.index).toBe(index);
	});

	it('label overrides replace every name', async () => {
		const spanish: SlideshowLabels = {
			region: 'Fotos',
			controls: {
				previous: 'Foto anterior',
				next: 'Foto siguiente',
				play: 'Reproducir',
				pause: 'Pausar',
				shuffle: 'Mezclar el orden de las fotos',
				show: 'Mostrar controles',
				hide: 'Ocultar controles',
				position: (index, count) => `Foto ${index + 1} de ${count}`
			},
			designs: { picker: 'Diseño', shuffle: 'Mezclar diseños', designs: { grid: 'Cuadrícula' } }
		};
		mount({ items, design: 'grid', designPicker: true, labels: spanish });
		await ready('grid');
		await expect.poll(() => live().textContent).toBe('Foto 1 de 12');
		expect(document.querySelector('.slideshow')!.getAttribute('aria-label')).toBe('Fotos');
		expect(toggle().getAttribute('aria-label')).toBe('Mostrar controles');
		await reveal();
		expect(toggle().getAttribute('aria-label')).toBe('Ocultar controles');
		for (const name of ['Foto anterior', 'Reproducir', 'Mezclar el orden de las fotos', 'Foto siguiente', 'Mezclar diseños']) expect(has(name)).toBe(true);
		const picker = document.querySelector<HTMLElement>('[data-design-controls]')!;
		expect(picker.getAttribute('aria-label')).toBe('Diseño');
		expect(button('Cuadrícula', picker).getAttribute('aria-pressed')).toBe('true');
		expect(has('deck', picker)).toBe(true);
		button('Reproducir').click();
		await expect.poll(() => has('Pausar')).toBe(true);
		button('Pausar').click();
		button('Foto siguiente').click();
		await expect.poll(() => live().textContent).toBe('Foto 2 de 12');
	});

	it('mouse movement in the bottom band reveals the controls and idle hides them', async () => {
		mount({ items, design: 'grid' });
		await ready('grid');
		const region = document.querySelector<HTMLElement>('.slideshow')!;
		const rect = region.getBoundingClientRect();
		const move = (y: number, pointerType = 'mouse') =>
			region.dispatchEvent(new PointerEvent('pointermove', { pointerType, clientX: rect.x + rect.width / 2, clientY: y, bubbles: true }));
		move(rect.top + 100);
		move(rect.bottom - 40, 'touch');
		await wait(300);
		expect(onScreen(pill())).toBe(false);
		move(rect.bottom - 40);
		await expect.poll(() => onScreen(pill())).toBe(true);
		const revealed = performance.now();
		await wait(1500);
		expect(onScreen(pill())).toBe(true);
		await expect.poll(() => onScreen(pill()), { timeout: 3000 }).toBe(false);
		expect(performance.now() - revealed).toBeGreaterThanOrEqual(2400);
	});

	it('keyboard reveals the controls, focus keeps them, Escape hides them and moves focus out', async () => {
		mount({ items, design: 'grid', keys: 'stage' });
		await ready('grid');
		await reveal();
		button('Next photo').focus();
		await wait(2900);
		expect(onScreen(pill())).toBe(true);
		expect(toggle().getAttribute('aria-expanded')).toBe('true');
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => onScreen(pill())).toBe(false);
		expect(insidePill()).toBe(false);
		expect(toggle().getAttribute('aria-expanded')).toBe('false');
		await userEvent.keyboard('{Shift}');
		await expect.poll(() => onScreen(pill())).toBe(true);
	});

	describe('touch toggle', () => {
		function showToggle() {
			toggle().style.display = 'grid';
		}

		it('shows and hides the controls on tap and keeps aria-expanded in step', async () => {
			mount({ items, design: 'grid' });
			await ready('grid');
			showToggle();
			expect(toggle().getAttribute('aria-label')).toBe('Show slideshow controls');
			toggle().click();
			await expect.poll(() => onScreen(pill())).toBe(true);
			expect(toggle().getAttribute('aria-expanded')).toBe('true');
			expect(toggle().getAttribute('aria-label')).toBe('Hide slideshow controls');
			button('Next photo').click();
			await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
			toggle().click();
			await expect.poll(() => onScreen(pill())).toBe(false);
			expect(toggle().getAttribute('aria-expanded')).toBe('false');
		});

		it('hides controls that focus was keeping open', async () => {
			mount({ items, design: 'grid' });
			await ready('grid');
			showToggle();
			toggle().click();
			await expect.poll(() => onScreen(pill())).toBe(true);
			button('Next photo').focus();
			expect(insidePill()).toBe(true);
			await wait(2900);
			expect(onScreen(pill())).toBe(true);
			toggle().click();
			await expect.poll(() => onScreen(pill())).toBe(false);
			expect(toggle().getAttribute('aria-expanded')).toBe('false');
			expect(insidePill()).toBe(false);
		});
	});

	it('every control is at least 44 px with 4.5:1 contrast over a white photo', async () => {
		mount({ items, design: 'grid', designPicker: true });
		await ready('grid');
		toggle().style.display = 'grid';
		await userEvent.hover(stageOf(), { position: { x: 5, y: 5 } });
		await reveal();
		await expect.poll(() => getComputedStyle(pill()).opacity).toBe('1');
		expectUsableOverWhite('[data-slideshow-controls] button', 12);
		expectUsableOverWhite('button[aria-expanded]', 1);
		button('Shuffle photo order').click();
		button('Shuffle display styles').click();
		await wait(50);
		expectUsableOverWhite('[data-slideshow-controls] button', 12);
		await userEvent.hover(toggle());
		await expect.poll(() => toggle().matches(':hover')).toBe(true);
		expectUsableOverWhite('button[aria-expanded]', 1);
		await userEvent.hover(button('Shuffle photo order'));
		expect(getComputedStyle(button('Shuffle photo order')).backgroundColor, 'pressed shuffle keeps its fill on hover').toBe('rgba(255, 255, 255, 0.2)');
	});

	it('drops the slide of the hidden controls for reduced motion', async () => {
		const controller = createGalleryController({ items });
		const view = render(GalleryControls, { controller, reducedMotion: true });
		await expect.poll(() => pill()?.dataset.motion).toBe('reduce');
		expect(getComputedStyle(pill()).translate).not.toMatch(/8px/);
		view.unmount();
		render(GalleryControls, { controller, reducedMotion: false });
		await expect.poll(() => pill()?.dataset.motion).toBe('full');
		expect(getComputedStyle(pill()).translate).toMatch(/8px/);
	});

	it('exposes one live region while the Gallery dialog is open, and arrows step once', async () => {
		mount({ items, design: 'gallery', keys: 'stage' });
		await ready('gallery');
		expect(document.querySelectorAll('[aria-live]')).toHaveLength(1);
		document.querySelector<HTMLElement>('[data-tile="2"]')!.click();
		const dialog = await vi.waitFor(() => {
			const open = document.querySelector<HTMLDialogElement>('dialog[open]');
			if (!open?.querySelector('[data-frame="2"]')) throw new Error('dialog not open');
			return open;
		});
		expect(dialog.matches(':modal')).toBe(true);
		const exposed = [...document.querySelectorAll('[aria-live]')].filter((el) => dialog.contains(el));
		expect(exposed, 'only the dialog live region is outside the inert page').toHaveLength(1);
		expect(dialog.contains(live())).toBe(false);
		await expect.poll(() => exposed[0].textContent).toBe('3 / 12');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => exposed[0].textContent).toBe('4 / 12');
		await expect.poll(() => live().textContent).toBe('Photo 4 of 12');
		await wait(200);
		expect(live().textContent).toBe('Photo 4 of 12');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('dialog[open]')).toBeNull();
		expect(document.querySelectorAll('[aria-live]:not(dialog:not([open]) *)')).toHaveLength(1);
	});

	it('axe finds no violations with both controls', async () => {
		mount({ items, design: 'grid', designPicker: true });
		await ready('grid');
		await reveal();
		button('Next photo').focus();
		await expect.poll(() => getComputedStyle(pill()).opacity).toBe('1');
		await expectNoAxeViolations(document.querySelector('.slideshow')!);
	});
});

describe('Stage keys and instances', () => {
	it('keeps two containers on one page independent, with keys scoped to the focused stage', async () => {
		mount({ items, design: 'grid', keys: 'stage', instances: 2 });
		await ready('grid', stageOf(0));
		await ready('grid', stageOf(1));
		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard('{End}');
		await wait(100);
		expect([live(stageOf(0)).textContent, live(stageOf(1)).textContent]).toEqual(['Photo 1 of 12', 'Photo 1 of 12']);

		stageOf(0).querySelector<HTMLElement>('[data-main]')!.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => live(stageOf(0)).textContent).toBe('Photo 2 of 12');
		stageOf(0).querySelector<HTMLElement>('.slideshow')!.focus();
		await userEvent.keyboard(' ');
		await expect.poll(() => has('Pause slideshow', stageOf(0))).toBe(true);
		expect(has('Play slideshow', stageOf(1))).toBe(true);
		await userEvent.keyboard(' ');
		await expect.poll(() => has('Play slideshow', stageOf(0))).toBe(true);

		stageOf(1).querySelector<HTMLElement>('[data-main]')!.focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => live(stageOf(1)).textContent).toBe('Photo 12 of 12');
		expect(live(stageOf(0)).textContent).toBe('Photo 2 of 12');
	});

	it('Escape and other keys reach only the overlay of the stage holding focus or the pointer', async () => {
		mount({ items, design: 'grid', keys: 'stage', instances: 2 });
		await ready('grid', stageOf(0));
		await ready('grid', stageOf(1));
		const region = (n: number) => stageOf(n).querySelector<HTMLElement>('.slideshow')!;
		const shown = () => [onScreen(pill(stageOf(0))), onScreen(pill(stageOf(1)))];

		region(1).focus();
		await userEvent.keyboard('{Shift}');
		await expect.poll(shown).toEqual([false, true]);
		region(0).focus();
		await userEvent.keyboard('{Shift}');
		await expect.poll(() => onScreen(pill(stageOf(0)))).toBe(true);
		button('Next photo', stageOf(0)).focus();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => onScreen(pill(stageOf(0)))).toBe(false);
		await wait(250);
		expect(shown(), 'Escape in one stage leaves the other overlay up').toEqual([false, true]);
		expect(toggle(stageOf(1)).getAttribute('aria-expanded')).toBe('true');

		await expect.poll(shown, { timeout: 4000 }).toEqual([false, false]);
		region(1).focus();
		await userEvent.keyboard('{Tab}');
		await expect.poll(() => onScreen(pill(stageOf(1)))).toBe(true);
		await wait(250);
		expect(onScreen(pill(stageOf(0))), 'Tab in one stage does not reveal the other').toBe(false);

		(document.activeElement as HTMLElement).blur();
		await userEvent.hover(region(0), { position: { x: 5, y: 5 } });
		await userEvent.keyboard('{Shift}');
		await expect.poll(() => onScreen(pill(stageOf(0)))).toBe(true);
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => onScreen(pill(stageOf(0)))).toBe(false);
		await wait(250);
		expect(onScreen(pill(stageOf(1))), 'Escape over one stage leaves the other overlay up').toBe(true);
	});

	it('does not navigate while typing inside a stage', async () => {
		mount({ items, design: 'grid', keys: 'stage' });
		await ready('grid');
		for (const make of [
			() => document.createElement('input'),
			() => Object.assign(document.createElement('div'), { tabIndex: 0, role: 'textbox' })
		]) {
			const field = make();
			if (field instanceof HTMLDivElement) field.setAttribute('role', 'textbox');
			document.querySelector('.slideshow')!.appendChild(field);
			field.focus();
			await userEvent.keyboard('{ArrowRight}');
			await userEvent.keyboard(' ');
			await userEvent.keyboard('{End}');
			await wait(100);
			expect(live().textContent).toBe('Photo 1 of 12');
			expect(has('Play slideshow')).toBe(true);
			if (field instanceof HTMLInputElement) expect(field.value).toBe(' ');
			field.remove();
		}
	});

	it('keeps Space on a focused link or button for its native action; a held Space toggles once', async () => {
		mount({ items, design: 'grid', keys: 'stage' });
		await ready('grid');
		const link = Object.assign(document.createElement('a'), { href: '#probe', textContent: 'probe' });
		document.querySelector('.slideshow')!.appendChild(link);
		link.focus();
		await userEvent.keyboard(' ');
		expect(has('Play slideshow')).toBe(true);
		link.remove();

		document.querySelector<HTMLElement>('.slideshow')!.focus();
		await userEvent.keyboard('{Space>3}{/Space}');
		await expect.poll(() => has('Pause slideshow')).toBe(true);
	});

	it('ignores keys without the keys prop and listens on the document with keys="document"', async () => {
		const view = mount({ items, design: 'grid' });
		await ready('grid');
		document.querySelector<HTMLElement>('[data-main]')!.focus();
		await userEvent.keyboard('{End}');
		await wait(100);
		expect(live().textContent).toBe('Photo 1 of 12');
		view.unmount();

		mount({ items, design: 'grid', keys: 'document' });
		await ready('grid');
		(document.activeElement as HTMLElement | null)?.blur();
		await userEvent.keyboard('{End}');
		await expect.poll(() => live().textContent).toBe('Photo 12 of 12');
	});

	it('stops the autoplay timer after unmount', async () => {
		const active = new Set<number>();
		const set = window.setInterval.bind(window);
		const clear = window.clearInterval.bind(window);
		vi.spyOn(window, 'setInterval').mockImplementation(((handler: TimerHandler, ms?: number) => {
			const id = set(handler, ms);
			if (ms === 4000) active.add(id);
			return id;
		}) as typeof window.setInterval);
		vi.spyOn(window, 'clearInterval').mockImplementation(((id?: number) => {
			if (id !== undefined) active.delete(id);
			clear(id);
		}) as typeof window.clearInterval);
		const view = mount({ items, design: 'grid', autoplay: true });
		await ready('grid');
		await expect.poll(() => active.size).toBe(1);
		expect(has('Pause slideshow')).toBe(true);
		view.unmount();
		expect(document.querySelector('.slideshow')).toBeNull();
		expect(active.size).toBe(0);
	});
});

type Rgba = [number, number, number, number];

function expectUsableOverWhite(selector: string, expected: number) {
	const parse = (value: string): Rgba => {
		const m = value.match(/rgba?\(([^)]+)\)/);
		if (!m) return [0, 0, 0, 0];
		const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
		return [r, g, b, a];
	};
	const over = (top: Rgba, under: number[]) => under.map((c, i) => top[i] * top[3] + c * (1 - top[3]));
	const lerp = (from: number[], to: number[], t: number) => from.map((c, i) => c + (to[i] - c) * t);
	const luminance = (rgb: number[]) => {
		const [r, g, b] = rgb.map((c) => {
			const v = c / 255;
			return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const WHITE = [255, 255, 255];
	const controls = [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => el.getClientRects().length > 0);
	expect(controls.length).toBeGreaterThanOrEqual(expected);
	for (const el of controls) {
		const chain: HTMLElement[] = [];
		for (let node: HTMLElement | null = el; node && !node.classList.contains('slideshow'); node = node.parentElement) chain.unshift(node);
		let under = WHITE;
		for (const node of chain.slice(0, -1)) {
			const s = getComputedStyle(node);
			under = lerp(under, over(parse(s.backgroundColor), under), Number(s.opacity));
		}
		const style = getComputedStyle(el);
		const fill = over(parse(style.backgroundColor), under);
		const text = over(parse(style.color), fill);
		const shown = lerp(under, text, Number(style.opacity));
		const ground = lerp(under, fill, Number(style.opacity));
		const [light, dark] = [luminance(shown), luminance(ground)].sort((a, b) => b - a);
		const box = el.getBoundingClientRect();
		const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
		expect(Math.round(box.width), `${name} width`).toBeGreaterThanOrEqual(44);
		expect(Math.round(box.height), `${name} height`).toBeGreaterThanOrEqual(44);
		expect(Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100, `${name} contrast over a white photo`).toBeGreaterThanOrEqual(4.5);
	}
}
