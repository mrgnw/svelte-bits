import guide from '../../../docs/slideshow.md?raw';
import type { SlideshowItem } from '../../lib/slideshow/index.js';
import { snippet } from '../snippet';

const items: SlideshowItem[] = [
	{ id: 'dune', src: '/slideshow/dune.webp', width: 1600, height: 1067, alt: 'Sand dunes under a low sun', focus: [70, 40] },
	{ id: 'tide', src: '/slideshow/tide.webp', width: 1600, height: 1067, alt: 'Waves rolling onto a sand bar' },
	{ id: 'ember', src: '/slideshow/ember.webp', width: 1067, height: 1600, alt: 'A warm glow fading into dark', focus: [50, 62] },
	{ id: 'moss', src: '/slideshow/moss.webp', width: 1200, height: 1200, alt: 'Moss with scattered grey stones' },
	{ id: 'dusk', src: '/slideshow/dusk.webp', width: 1600, height: 900, alt: 'Hill ridges against a dusk sky' },
	{ id: 'frost', src: '/slideshow/frost.webp', width: 1067, height: 1600, alt: 'Frost veins on pale blue ice' },
];

function svelteBlocks(markdown: string): string[] {
	return [...markdown.matchAll(/^```svelte\n([\s\S]*?)^```$/gm)].map((match) => match[1]);
}

export function load() {
	const blocks = svelteBlocks(guide);
	if (blocks.length !== 2) {
		throw new Error(`docs/slideshow.md: expected 2 svelte blocks (plain, external), found ${blocks.length}`);
	}
	const [plain, external] = blocks;
	return { items, plain: snippet(plain), external: snippet(external) };
}
