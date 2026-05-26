import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expect, test, beforeEach } from 'vitest';
import FloeWithItems from './test-helpers/FloeWithItems.svelte';

// FloeSubsection uses transition:slide which calls element.animate().
// The test-setup stub provides animate() but never calls onfinish, so transitions
// never complete and elements stay in the DOM during outros. Patch here so
// onfinish fires as a microtask, letting {#if} blocks clean up immediately.
beforeEach(() => {
	const realAnimate = Element.prototype.animate;
	Element.prototype.animate = function (...args) {
		const anim = realAnimate.apply(this, args);
		let _onfinish: (() => void) | null = null;
		Object.defineProperty(anim, 'onfinish', {
			set(fn: () => void) {
				_onfinish = fn;
				Promise.resolve().then(() => fn?.());
			},
			get() {
				return _onfinish;
			},
			configurable: true,
		});
		return anim;
	};
});

test('single policy: opening one item closes the other (via Floe-provided controller)', async () => {
	const user = userEvent.setup();
	render(FloeWithItems, { props: { expand: 'single' } });

	await user.click(screen.getByRole('button', { name: /Alpha/ }));
	expect(screen.getByText('panel-a')).toBeInTheDocument();

	await user.click(screen.getByRole('button', { name: /Beta/ }));
	expect(screen.getByText('panel-b')).toBeInTheDocument();
	expect(screen.queryByText('panel-a')).toBeNull();
});

test('multi policy: both items can be open at once', async () => {
	const user = userEvent.setup();
	render(FloeWithItems, { props: { expand: 'multi' } });

	await user.click(screen.getByRole('button', { name: /Alpha/ }));
	await user.click(screen.getByRole('button', { name: /Beta/ }));
	expect(screen.getByText('panel-a')).toBeInTheDocument();
	expect(screen.getByText('panel-b')).toBeInTheDocument();
});

test('outside pointerdown dismisses open subsections', async () => {
	const user = userEvent.setup();
	render(FloeWithItems, { props: { expand: 'single' } });

	await user.click(screen.getByRole('button', { name: /Alpha/ }));
	expect(screen.getByText('panel-a')).toBeInTheDocument();

	await user.click(document.body);
	expect(screen.queryByText('panel-a')).toBeNull();
});
