import { compile } from 'svelte/compiler';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { DESIGN_PAGES, SLIDESHOW_PAGES } from '../routes/slideshow/demo';
import { designControlsSource, designSource, docExamples, galleryControlsSource } from '../routes/slideshow/examples.server';

let server: ViteDevServer;
const get = (path: string) => fetch(new URL(path, server.resolvedUrls!.local[0]));

beforeAll(async () => {
	server = await createServer({ configFile: 'vite.config.ts', logLevel: 'silent', server: { port: 0, strictPort: false } });
	await server.listen();
}, 60_000);

afterAll(async () => {
	await server?.close();
});

describe('site routes', () => {
	it('renders every slideshow demo route with its own title and description', async () => {
		const titles = new Set<string>();
		for (const path of ['slideshow', ...SLIDESHOW_PAGES.map((page) => `slideshow/${page.slug}`)]) {
			const response = await get(path);
			expect(response.status, path).toBe(200);
			const html = await response.text();
			const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
			expect(title, path).toBeTruthy();
			titles.add(title!);
			expect(html, path).toMatch(/<meta name="description" content="[^"]{20,}"/);
			expect(html, path).toContain(`href="/${path}" aria-current="page"`);
		}
		expect(titles.size).toBe(SLIDESHOW_PAGES.length + 1);
	}, 120_000);

	it('renders the ColumnFlow page with its own title, description and current link', async () => {
		const response = await get('column-flow');
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('<title>ColumnFlow</title>');
		expect(html).toMatch(/<meta name="description" content="[^"]{20,}"/);
		expect(html).toContain('href="/column-flow" aria-current="page"');
		expect(html).toContain('aria-setsize="122"');
	}, 60_000);

	it('has no Spatial page or link in the nav and index', async () => {
		for (const path of ['', 'slideshow', 'tier-bar']) {
			const html = await (await get(path)).text();
			expect(html, path || '/').not.toMatch(/href="[^"]*spatial/i);
			expect(html, path || '/').not.toMatch(/>\s*SpatialImage\s*</);
		}
		expect((await get('spatial-image')).status).toBe(404);
	}, 60_000);
});

describe('slideshow demo snippets', () => {
	const sources = {
		...Object.fromEntries(DESIGN_PAGES.map((page) => [page.slug, designSource(page.key)])),
		slivers: designSource('slivers', ' drift="sync" transition="auto" seed={7}'),
		'design-controls': designControlsSource(),
		'gallery-controls': galleryControlsSource(),
		...docExamples()
	};

	for (const [name, source] of Object.entries(sources)) {
		it(`${name} compiles and imports from the package`, () => {
			expect(() => compile(source.code, { filename: `${name}.svelte` })).not.toThrow();
			expect(source.code).toContain('@mrgnw/svelte-bits/slideshow');
			expect(source.code).toContain('const items: readonly SlideshowItem[]');
		});
	}
});
