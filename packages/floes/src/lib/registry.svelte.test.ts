import { flushSync } from 'svelte';
import { expect, test } from 'vitest';
import { FloesRegistry } from './registry.svelte.js';

const snip = (() => {}) as unknown as import('svelte').Snippet;

test('push/forPack/remove by pack id', () => {
	const r = new FloesRegistry();
	r.push('left', 'a', snip);
	r.push('left', 'b', snip);
	r.push('right', 'c', snip);
	expect(r.forPack('left').map((f) => f.id)).toEqual(['a', 'b']);
	expect(r.forPack('right').map((f) => f.id)).toEqual(['c']);
	r.remove('left', 'a');
	expect(r.forPack('left').map((f) => f.id)).toEqual(['b']);
	expect(r.forPack('missing')).toEqual([]);
});

test('forPack is reactive', () => {
	const cleanup = $effect.root(() => {
		const r = new FloesRegistry();
		let seen = 0;
		$effect(() => {
			r.forPack('left');
			seen += 1;
		});
		flushSync();
		expect(seen).toBe(1);
		r.push('left', 'a', snip);
		flushSync();
		expect(seen).toBe(2);
	});
	cleanup();
});
