import type { SlideshowItem } from '#lib/slideshow/index.js';

function svg(width: number, height: number) {
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`)}`;
}

export function item(id: string, width = 300, height = 200): SlideshowItem {
	return { id, src: `${svg(width, height)}#${id}`, width, height, alt: `Photo ${id}` };
}

export function itemsOf(count: number): SlideshowItem[] {
	return Array.from({ length: count }, (_, k) => (k % 3 === 0 ? item(`p${k}`, 200, 300) : item(`p${k}`)));
}

export const tiles = (root: ParentNode = document) => [...root.querySelectorAll<HTMLButtonElement>('[data-slideshow-photo]')];
export const mains = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>('[data-main]')];
export const numberOf = (tile: Element) => Number(/photo (\d+)/i.exec(tile.getAttribute('aria-label')!)![1]);
export const stageOf = (n = 0) => document.querySelector<HTMLElement>(`[data-testid=stage-${n}]`)!;
export const nextFrames = (count = 2) =>
	new Promise<void>((done) => {
		const tick = (left: number) => (left === 0 ? done() : requestAnimationFrame(() => tick(left - 1)));
		tick(count);
	});
export const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
