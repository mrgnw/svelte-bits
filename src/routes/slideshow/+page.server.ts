import guide from '../../../docs/slideshow.md?raw';
import type { SlideshowItem } from '../../lib/slideshow/index.js';
import { snippet } from '../snippet';

const items: SlideshowItem[] = [
	{ id: 'glacier', src: '/slideshow/glacier.webp', width: 1600, height: 1429, alt: 'A snow-covered peak above a glacier and a calm, ice-flecked bay', focus: [52, 32] },
	{ id: 'atrium', src: '/slideshow/atrium.webp', width: 1200, height: 1600, alt: 'Looking up a tiled atrium in blue and gold to a skylight', focus: [50, 45] },
	{ id: 'palms', src: '/slideshow/palms.webp', width: 1600, height: 1000, alt: 'Palm trees silhouetted against a pink sunset sky above a beach', focus: [50, 40] },
	{ id: 'balloons', src: '/slideshow/balloons.webp', width: 900, height: 1600, alt: 'Hot-air balloons floating over a valley at dawn', focus: [50, 28] },
	{ id: 'surf', src: '/slideshow/surf.webp', width: 1600, height: 900, alt: 'Aerial view of surf breaking against dark rocks', focus: [35, 65] },
	{ id: 'cliff', src: '/slideshow/cliff.webp', width: 1200, height: 1600, alt: 'A rocky headland above turquoise water, framed by palm fronds', focus: [60, 40] },
	{ id: 'sunset', src: '/slideshow/sunset.webp', width: 1600, height: 900, alt: 'A purple and orange dusk over the sea with a distant coastline', focus: [50, 60] },
	{ id: 'tower', src: '/slideshow/tower.webp', width: 1600, height: 1200, alt: 'A glass skyscraper seen from below against streaked blue sky', focus: [58, 45] },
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
