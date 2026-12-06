import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = import.meta.dirname;
const sources = readdirSync(root, { recursive: true, encoding: 'utf8' })
	.filter((path) => /\.(svelte|ts)$/.test(path) && !/\.(spec|test)\.ts$/.test(path))
	.map((path) => ({ path, code: readFileSync(join(root, path), 'utf8') }));

describe('slideshow source', () => {
	it('has sources to scan', () => {
		expect(sources.map(({ path }) => path)).toContain('designs/GridSlideshow.svelte');
	});

	it('authors no $effect', () => {
		expect(sources.filter(({ code }) => code.includes('$effect')).map(({ path }) => path)).toEqual([]);
	});

	it('imports no app aliases, Paraglide or thumbhash', () => {
		const pattern = /from '(\$lib|\$app|#lib)|paraglide|thumbhash/;
		expect(sources.filter(({ code }) => pattern.test(code)).map(({ path }) => path)).toEqual([]);
	});

	it('imports TypeScript modules with a .js extension', () => {
		const pattern = /from '\.{1,2}\/[^']*(?<!\.js|\.svelte)'/;
		expect(sources.filter(({ code }) => pattern.test(code)).map(({ path }) => path)).toEqual([]);
	});
});
