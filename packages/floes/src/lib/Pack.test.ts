import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import Pack from './Pack.svelte';
import PackWithRegistry from './test-helpers/PackWithRegistry.svelte';

test('applies the position class', () => {
	const { container } = render(Pack, { props: { position: 'bottom-center' } });
	expect(container.querySelector('.floe-pack')).toHaveClass('floe-pack--bottom-center');
});

test.each(['top-right', 'bottom-right', 'bottom-center', 'top-left', 'bottom-left'] as const)(
	'applies the %s position class',
	(position) => {
		const { container } = render(Pack, { props: { position } });
		expect(container.querySelector('.floe-pack')).toHaveClass(`floe-pack--${position}`);
	}
);

test('sets the mobile reposition hook when mobilePosition is given', () => {
	const { container } = render(Pack, { props: { position: 'top-right', mobilePosition: 'bottom-center' } });
	const el = container.querySelector('.floe-pack');
	expect(el).toHaveClass('floe-pack--m');
	expect(el).toHaveAttribute('data-mobile', 'bottom-center');
});

test('renders static children without a registry (standalone)', () => {
	render(Pack, {
		props: {
			position: 'top-right',
			children: createRawSnippet(() => ({ render: () => `<div>only static</div>` }))
		}
	});
	expect(screen.getByText('only static')).toBeInTheDocument();
});

test('renders dynamic floes from the registry by pack id', () => {
	render(PackWithRegistry, { props: { id: 'main', position: 'top-right' } });
	expect(screen.getByText('static')).toBeInTheDocument();
	expect(screen.getByText('dynamic')).toBeInTheDocument();
});
