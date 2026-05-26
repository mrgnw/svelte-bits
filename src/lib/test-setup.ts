import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/svelte';

// Svelte 5 transitions call element.animate(); jsdom has no Web Animations API.
if (!Element.prototype.animate) {
	Element.prototype.animate = () =>
		({
			cancel() {},
			finish() {},
			pause() {},
			play() {},
			reverse() {},
			playbackRate: 1,
			currentTime: 0,
			startTime: 0,
			playState: 'finished',
			ready: Promise.resolve(),
			finished: Promise.resolve()
		}) as unknown as Animation;
}

afterEach(() => cleanup());
