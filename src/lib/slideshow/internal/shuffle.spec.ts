import { describe, expect, it } from 'vitest';
import { SLIDESHOW_DESIGNS } from '../types.js';
import { PUBLIC_DESIGNS } from './load-design.js';
import { assertWeights, DEFAULT_WEIGHTS, mulberry32, pickDesign } from './shuffle.js';

const LEGACY_WEIGHTS = { deck: 5, voronoi: 4, motion: 3, grid: 1, slivers: 1, coverflow: 1, gallery: 0, filmstrip: 1, shards: 1 };
type LegacyDesign = keyof typeof LEGACY_WEIGHTS;

describe('design shuffle weights', () => {
	it('registers and weights exactly the seven public designs', () => {
		expect(Object.keys(PUBLIC_DESIGNS).sort(), 'the public registry loads the seven designs').toEqual([...SLIDESHOW_DESIGNS].sort());
		expect(Object.keys(DEFAULT_WEIGHTS).sort(), 'every public design has a default weight').toEqual([...SLIDESHOW_DESIGNS].sort());
		for (const design of ['filmstrip', 'shards']) {
			expect(design in PUBLIC_DESIGNS, `${design} stays out of the public registry`).toBe(false);
			expect(design in DEFAULT_WEIGHTS, `${design} has no public weight`).toBe(false);
		}
		for (const [design, weight] of Object.entries(DEFAULT_WEIGHTS)) {
			expect(weight, `${design} keeps its legacy shuffle weight`).toBe(LEGACY_WEIGHTS[design as LegacyDesign]);
		}
	});

	it('draws by weight, never repeats and never draws weight 0', () => {
		const random = mulberry32(85);
		const samples = 60000;
		const counts: Record<string, number> = {};
		let previous: LegacyDesign | undefined = 'deck';
		for (let i = 0; i < samples; i++) {
			const next: LegacyDesign = pickDesign(LEGACY_WEIGHTS, previous, random);
			if (next === previous) expect.fail(`repeat at sample ${i}`);
			counts[next] = (counts[next] ?? 0) + 1;
			previous = next;
		}
		const order = Object.entries(counts)
			.sort((a, b) => b[1] - a[1])
			.map(([design]) => design);
		expect(order.slice(0, 3), `favourites lead: ${JSON.stringify(counts)}`).toEqual(['deck', 'voronoi', 'motion']);
		const share = (design: string) => counts[design] / samples;
		expect(share('deck')).toBeGreaterThan(0.25);
		expect(share('deck')).toBeLessThan(0.4);
		for (const design of ['grid', 'slivers', 'coverflow', 'filmstrip', 'shards']) {
			expect(share(design), `${design} share`).toBeGreaterThan(0.04);
			expect(share(design), `${design} share`).toBeLessThan(0.1);
		}
		expect(counts.gallery, 'gallery has weight 0 and is never picked').toBeUndefined();
		for (let i = 0; i < 1000; i++) if (pickDesign(LEGACY_WEIGHTS, 'gallery', random) === 'gallery') expect.fail('drew gallery');
		expect(pickDesign({ deck: 1, gallery: 0 }, 'gallery', random)).toBe('deck');
	});

	it('handles single candidates and rejects empty pools', () => {
		const random = mulberry32(1);
		expect(pickDesign({ deck: 1 }, 'deck', random)).toBe('deck');
		expect(pickDesign({ deck: 1, grid: 0 }, undefined, random)).toBe('deck');
		expect(pickDesign({ deck: 1, grid: 1 }, 'deck', () => 0.999999)).toBe('grid');
		expect(() => pickDesign({}, undefined, random)).toThrow();
		expect(() => pickDesign({ deck: 0 }, undefined, random)).toThrow();
	});

	it('validates weight maps', () => {
		expect(() => assertWeights(DEFAULT_WEIGHTS, SLIDESHOW_DESIGNS)).not.toThrow();
		expect(() => assertWeights({ deck: 1, filmstrip: 1 } as never, SLIDESHOW_DESIGNS)).toThrow(/unknown design "filmstrip"/);
		expect(() => assertWeights({ deck: -1, grid: 2 }, SLIDESHOW_DESIGNS)).toThrow(RangeError);
		expect(() => assertWeights({ deck: Number.NaN }, SLIDESHOW_DESIGNS)).toThrow(RangeError);
		expect(() => assertWeights({ deck: Number.POSITIVE_INFINITY }, SLIDESHOW_DESIGNS)).toThrow(RangeError);
		expect(() => assertWeights({ deck: 0, gallery: 0 }, SLIDESHOW_DESIGNS)).toThrow(RangeError);
		expect(() => assertWeights({ deck: Number.MAX_VALUE, grid: Number.MAX_VALUE }, SLIDESHOW_DESIGNS)).toThrow(RangeError);
	});
});
