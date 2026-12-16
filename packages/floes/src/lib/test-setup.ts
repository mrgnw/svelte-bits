import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/svelte';

// Svelte 5 transitions call element.animate(); jsdom has no Web Animations API.
// The stub completes immediately: assigning `onfinish` (as Svelte does) fires it on a
// microtask, so transition outros finish and {#if} blocks remove elements in tests.
if (!Element.prototype.animate) {
	Element.prototype.animate = function () {
		let onfinish: (() => void) | null = null;
		const anim = {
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
			finished: Promise.resolve(),
			get onfinish() {
				return onfinish;
			},
			set onfinish(fn: (() => void) | null) {
				onfinish = fn;
				if (fn) Promise.resolve().then(() => fn.call(anim));
			}
		};
		return anim as unknown as Animation;
	};
}

// jsdom has no matchMedia; Svelte's MediaQuery (used for prefers-reduced-motion)
// needs it. Default everything to "not matching" so tests see full-motion behavior.
if (!window.matchMedia) {
	window.matchMedia = (query: string) =>
		({
			matches: false,
			media: query,
			onchange: null,
			addEventListener() {},
			removeEventListener() {},
			addListener() {},
			removeListener() {},
			dispatchEvent: () => false
		}) as unknown as MediaQueryList;
}

afterEach(() => cleanup());
