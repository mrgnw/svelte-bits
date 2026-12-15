import { expect, test } from 'vitest';
import { FloeController } from './controller.svelte.js';

test('single policy keeps at most one open', () => {
	const c = new FloeController('single');
	c.toggle('a');
	expect(c.isOpen('a')).toBe(true);
	c.toggle('b');
	expect(c.isOpen('a')).toBe(false);
	expect(c.isOpen('b')).toBe(true);
	c.toggle('b');
	expect(c.isOpen('b')).toBe(false);
});

test('multi policy allows several open', () => {
	const c = new FloeController('multi');
	c.toggle('a');
	c.toggle('b');
	expect(c.isOpen('a')).toBe(true);
	expect(c.isOpen('b')).toBe(true);
});

test('closeAll clears everything', () => {
	const c = new FloeController('multi');
	c.toggle('a');
	c.toggle('b');
	c.closeAll();
	expect(c.isOpen('a')).toBe(false);
	expect(c.isOpen('b')).toBe(false);
});
