import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { expect, test } from 'vitest';
import FloeWithItems from './test-helpers/FloeWithItems.svelte';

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

test('Escape key dismisses open subsections', async () => {
	const user = userEvent.setup();
	render(FloeWithItems, { props: { expand: 'single' } });
	await user.click(screen.getByRole('button', { name: /Alpha/ }));
	expect(screen.getByText('panel-a')).toBeInTheDocument();
	await user.keyboard('{Escape}');
	expect(screen.queryByText('panel-a')).toBeNull();
});
