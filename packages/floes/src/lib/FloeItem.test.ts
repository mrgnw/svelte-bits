import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { expect, test } from 'vitest';
import ControlledItem from './test-helpers/ControlledItem.svelte';

test('navigate: href + not expandable renders a link, no subsection', () => {
	render(ControlledItem, { props: { id: 'a', label: 'Home', href: '/home' } });
	expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/home');
	expect(screen.queryByText('sub')).toBeNull();
});

test('toggle: expandable opens/closes the subsection and sets aria-expanded', async () => {
	const user = userEvent.setup();
	render(ControlledItem, { props: { id: 'a', label: 'Opts', expandable: true } });
	const btn = screen.getByRole('button', { name: /Opts/ });
	expect(btn).toHaveAttribute('aria-expanded', 'false');
	await user.click(btn);
	expect(btn).toHaveAttribute('aria-expanded', 'true');
	expect(screen.getByText('sub')).toBeInTheDocument();
	await user.click(btn);
	expect(btn).toHaveAttribute('aria-expanded', 'false');
});

test('toggle: aria-controls points at the rendered panel id', async () => {
	const user = userEvent.setup();
	const { container } = render(ControlledItem, { props: { id: 'a', label: 'Opts', expandable: true } });
	const btn = screen.getByRole('button', { name: /Opts/ });
	await user.click(btn);
	const panel = container.querySelector('.floe-subsection');
	expect(panel).not.toBeNull();
	expect(btn.getAttribute('aria-controls')).toBe(panel!.id);
});

test('split: href + expandable renders a separate link plus a toggle', async () => {
	const user = userEvent.setup();
	render(ControlledItem, { props: { id: 'a', label: 'Dash', href: '/dash', expandable: true } });
	expect(screen.getByRole('link', { name: /open Dash page/i })).toHaveAttribute('href', '/dash');
	const toggle = screen.getByRole('button', { name: /Dash/ });
	await user.click(toggle);
	expect(screen.getByText('sub')).toBeInTheDocument();
});
