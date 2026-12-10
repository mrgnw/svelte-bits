import type { SlideshowDesign, SlideshowItem } from '#lib/slideshow/index.js';

export const items: readonly SlideshowItem[] = [
	{ id: 'glacier', src: '/slideshow/glacier.webp', width: 1600, height: 1429, alt: 'A snow-covered peak above a glacier and a calm, ice-flecked bay', focus: [52, 32] },
	{ id: 'atrium', src: '/slideshow/atrium.webp', width: 1200, height: 1600, alt: 'Looking up a tiled atrium in blue and gold to a skylight', focus: [50, 45] },
	{ id: 'palms', src: '/slideshow/palms.webp', width: 1600, height: 1000, alt: 'Palm trees silhouetted against a pink sunset sky above a beach', focus: [50, 40] },
	{ id: 'balloons', src: '/slideshow/balloons.webp', width: 900, height: 1600, alt: 'Hot-air balloons floating over a valley at dawn', focus: [50, 28] },
	{ id: 'surf', src: '/slideshow/surf.webp', width: 1600, height: 900, alt: 'Aerial view of surf breaking against dark rocks', focus: [35, 65] },
	{ id: 'cliff', src: '/slideshow/cliff.webp', width: 1200, height: 1600, alt: 'A rocky headland above turquoise water, framed by palm fronds', focus: [60, 40] },
	{ id: 'sunset', src: '/slideshow/sunset.webp', width: 1600, height: 900, alt: 'A purple and orange dusk over the sea with a distant coastline', focus: [50, 60] },
	{ id: 'tower', src: '/slideshow/tower.webp', width: 1600, height: 1200, alt: 'A glass skyscraper seen from below against streaked blue sky', focus: [58, 45] },
];

export type DemoPage = { slug: string; name: string; summary: string; thumb: string };
export type DesignPage = DemoPage & { key: SlideshowDesign; component: string };

export const DESIGN_PAGES: readonly DesignPage[] = [
	{ slug: 'deck', key: 'deck', component: 'DeckSlideshow', name: 'Deck', summary: 'A tilted print on a pile. Throw it to move on.', thumb: 'glacier' },
	{ slug: 'voronoi', key: 'voronoi', component: 'VoronoiSlideshow', name: 'Voronoi', summary: 'The other photos tessellate the space around the main one.', thumb: 'atrium' },
	{ slug: 'motion', key: 'motion', component: 'MotionSlideshow', name: 'Moving Grid', summary: 'Lanes of photos drift past the selected one.', thumb: 'palms' },
	{ slug: 'grid', key: 'grid', component: 'GridSlideshow', name: 'Grid', summary: 'The selected photo fills one side; the rest tile a strip.', thumb: 'balloons' },
	{ slug: 'coverflow', key: 'coverflow', component: 'CoverflowSlideshow', name: 'Coverflow', summary: 'A snapping strip with neighbours peeking in.', thumb: 'surf' },
	{ slug: 'slivers', key: 'slivers', component: 'SliversSlideshow', name: 'Slivers', summary: 'The next photos as strips along one edge.', thumb: 'cliff' },
	{ slug: 'gallery', key: 'gallery', component: 'GallerySlideshow', name: 'Gallery', summary: 'A justified grid that opens a full-screen viewer.', thumb: 'sunset' },
];

export const CONTROL_PAGES: readonly DemoPage[] = [
	{ slug: 'design-controls', name: 'Design selector', summary: 'DesignControls picks the design a stage shows, with design shuffle.', thumb: 'tower' },
	{ slug: 'gallery-controls', name: 'Gallery controls', summary: 'GalleryControls plays, steps and shuffles the photos of one design.', thumb: 'glacier' },
	{ slug: 'container', name: 'Container', summary: 'The full Slideshow with the gallery overlay and the design picker.', thumb: 'palms' },
];

export const SLIDESHOW_PAGES: readonly DemoPage[] = [...DESIGN_PAGES, ...CONTROL_PAGES];

export function designPage(key: SlideshowDesign): DesignPage {
	const found = DESIGN_PAGES.find((page) => page.key === key);
	if (!found) throw new Error(`no demo page for design ${key}`);
	return found;
}

export function thumbOf(page: DemoPage): SlideshowItem {
	const found = items.find((item) => item.id === page.thumb);
	if (!found) throw new Error(`no demo photo ${page.thumb}`);
	return found;
}
