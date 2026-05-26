import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';

if (!Element.prototype.animate) {
	Element.prototype.animate = function() {
		return {
			cancel: () => {},
			finish: () => {},
			pause: () => {},
			play: () => {},
			reverse: () => {},
			playbackRate: 1,
			currentTime: 0,
			startTime: 0,
			playState: 'running',
			ready: Promise.resolve(),
			finished: Promise.resolve(),
			effect: null,
			timeline: null,
			id: '',
			onfinish: null,
			oncancel: null,
			onremove: null
		} as any;
	};
}

import FloeSubsection from './FloeSubsection.svelte';

const body = createRawSnippet(() => ({ render: () => `<p>panel body</p>` }));

test('renders its children inside a panel', () => {
	render(FloeSubsection, { props: { children: body } });
	const panel = screen.getByText('panel body');
	expect(panel).toBeInTheDocument();
	expect(panel.closest('.floe-subsection')).not.toBeNull();
});
