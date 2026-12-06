import { describe, expect, it } from 'vitest';
import type { NamedShape } from '../internal/geometry.js';
import { deal, nearby, WINDOW, type DeckMemory } from './deck-layout.js';

const SHAPES = [
	{ w: 3, h: 2 },
	{ w: 2, h: 3 },
	{ w: 1, h: 1 },
	{ w: 16, h: 9 },
];
const FRESH: DeckMemory = { main: null, anchor: null, pile: [] };

function photosFor(count: number): NamedShape[] {
	return Array.from({ length: count }, (_, k) => ({ name: `p${k}`, ...SHAPES[k % SHAPES.length] }));
}

describe('nearby', () => {
	it('lists the index first, then alternating neighbours, wrapping', () => {
		expect(nearby(0, 10, 5)).toEqual([0, 1, 9, 2, 8]);
		expect(nearby(9, 10, 3)).toEqual([9, 0, 8]);
	});

	it('stops at the photo count', () => {
		expect(nearby(1, 3, 20)).toEqual([1, 2, 0]);
	});
});

describe('deal', () => {
	it.each([
		{ width: 1440, height: 900 },
		{ width: 390, height: 844 },
		{ width: 1000, height: 690 },
	])('deals one main and unique cards within the window on $width x $height', (stage) => {
		for (const count of [1, 2, 3, 8, 40]) {
			const photos = photosFor(count);
			for (const index of [0, count - 1]) {
				const { cards } = deal(stage, photos, index, FRESH, null, false);
				expect(cards.filter((card) => card.role === 'main')).toHaveLength(1);
				expect(cards[0]).toMatchObject({ i: index, name: photos[index].name, role: 'main' });
				expect(cards.length).toBeLessThanOrEqual(WINDOW);
				expect(new Set(cards.map((card) => card.name)).size).toBe(cards.length);
			}
		}
	});

	it('deals nothing but the main card for a single photo', () => {
		const { cards } = deal({ width: 800, height: 500 }, photosFor(1), 0, FRESH, null, false);
		expect(cards.map((card) => card.role)).toEqual(['main']);
	});

	it('keeps the pile unrotated and the main card flat when still', () => {
		const { cards } = deal({ width: 1440, height: 900 }, photosFor(12), 3, FRESH, null, true);
		expect(cards.every((card) => card.pose.r === 0)).toBe(true);
		expect(cards[0].pose.s).toBe(1);
		expect(cards.some((card) => card.role === 'bed')).toBe(false);
	});

	it('is deterministic and remembers its anchor and pile', () => {
		const stage = { width: 1440, height: 900 };
		const photos = photosFor(12);
		const first = deal(stage, photos, 2, FRESH, null, false);
		expect(deal(stage, photos, 2, FRESH, null, false)).toEqual(first);
		expect(first.memory.main).toBe('p2');
		expect(first.memory.pile.every((name) => first.cards.some((card) => card.name === name && card.role === 'pile'))).toBe(true);
		const next = deal(stage, photos, 3, first.memory, null, false);
		expect(next.memory.anchor).not.toBeNull();
	});

	it('never deals the excluded (flying) card into the pile', () => {
		const { cards } = deal({ width: 1440, height: 900 }, photosFor(12), 1, FRESH, 'p0', false);
		expect(cards.find((card) => card.name === 'p0')?.role ?? 'hidden').toBe('hidden');
	});
});
