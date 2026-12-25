import guide from '../../../docs/slideshow.md?raw';
import type { SlideshowDesign } from '#lib/slideshow/index.js';
import { snippet } from '../snippet';
import { designPage } from './demo';

const ITEMS = `	const items: readonly SlideshowItem[] = [
		{ id: 'glacier', src: '/slideshow/glacier.webp', width: 1600, height: 1429, alt: 'A snow-covered peak above a glacier' },
		{ id: 'palms', src: '/slideshow/palms.webp', width: 1600, height: 1000, alt: 'Palm trees against a sunset sky' },
		{ id: 'surf', src: '/slideshow/surf.webp', width: 1600, height: 900, alt: 'Surf breaking against dark rocks' }
	];`;

const STAGE_STYLE = `<style>
	.stage {
		position: relative;
		height: min(70svh, 36rem);
	}
</style>`;

function svelteBlocks(markdown: string): string[] {
	return [...markdown.matchAll(/^```svelte\n([\s\S]*?)^```$/gm)].map((match) => match[1]);
}

export function docExamples() {
	const blocks = svelteBlocks(guide);
	if (blocks.length !== 2) {
		throw new Error(`docs/slideshow.md: expected 2 svelte blocks (plain, external), found ${blocks.length}`);
	}
	const [plain, external] = blocks;
	return { plain: snippet(plain), external: snippet(external) };
}

const MORPH = `
	function select(next: number) {
		if (!document.startViewTransition || prefersReducedMotion.current) {
			index = next;
			return;
		}
		document.startViewTransition(async () => {
			index = next;
			await tick();
		});
	}
`;

export function designSource(key: SlideshowDesign, attributes = '', morphs = false) {
	const { component } = designPage(key);
	const imports = morphs ? `	import { tick } from 'svelte';\n	import { prefersReducedMotion } from 'svelte/motion';\n` : '';
	const onselect = morphs ? 'select' : '(next) => (index = next)';
	return snippet(`<script lang="ts">
${imports}	import { ${component} } from '@mrgnw/svelte-bits/slideshow/designs';
	import type { SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

${ITEMS}
	let index = $state(0);
${morphs ? MORPH : ''}</script>

<div class="stage">
	<${component} {items} {index} onselect={${onselect}}${attributes} />
</div>

${STAGE_STYLE}
`);
}

export const designControlsSource = () =>
	snippet(`<script lang="ts">
	import {
		DesignControls,
		Slideshow,
		createDesignController,
		createGalleryController,
		type SlideshowItem
	} from '@mrgnw/svelte-bits/slideshow';

${ITEMS}
	const gallery = createGalleryController({ items });
	const designs = createDesignController({ design: 'deck' });
</script>

<DesignControls controller={designs} />

<div class="stage">
	<Slideshow controller={gallery} {designs} controls={false} keys="stage" />
</div>

${STAGE_STYLE}
`);

export const galleryControlsSource = () =>
	snippet(`<script lang="ts">
	import { GridSlideshow } from '@mrgnw/svelte-bits/slideshow/designs';
	import {
		GalleryControls,
		createGalleryController,
		galleryKeys,
		galleryPlayback,
		type SlideshowItem
	} from '@mrgnw/svelte-bits/slideshow';

${ITEMS}
	const gallery = createGalleryController({ items, interval: 4000 });
</script>

<div class="stage" role="region" aria-label="Photos" tabindex="-1" {@attach galleryKeys(gallery)} {@attach galleryPlayback(gallery)}>
	<GridSlideshow items={gallery.orderedItems} index={gallery.index} onselect={gallery.select} />
	<GalleryControls controller={gallery} />
</div>

${STAGE_STYLE}
`);
