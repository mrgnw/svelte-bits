import { render, screen } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import { createRawSnippet } from 'svelte';
import FloePill from './FloePill.svelte';

const label = createRawSnippet(() => ({ render: () => `<span>Go</span>` }));

test('renders a button by default', () => {
	render(FloePill, { props: { children: label } });
	expect(screen.getByRole('button')).toHaveTextContent('Go');
});

test('renders a link when href is set', () => {
	render(FloePill, { props: { href: '/x', children: label } });
	const link = screen.getByRole('link');
	expect(link).toHaveAttribute('href', '/x');
});

test('renders badge content', () => {
	render(FloePill, { props: { badge: 3, children: label } });
	expect(screen.getByText('3')).toBeInTheDocument();
});

test('disabled or loading sets the disabled attribute on a button', () => {
	render(FloePill, { props: { loading: true, children: label } });
	expect(screen.getByRole('button')).toBeDisabled();
});

test('loading sets aria-busy on a button', () => {
	render(FloePill, { props: { loading: true, children: label } });
	expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
});

test('loading sets aria-busy on a link', () => {
	render(FloePill, { props: { href: '/x', loading: true, children: label } });
	expect(screen.getByRole('link')).toHaveAttribute('aria-busy', 'true');
});

test('a non-loading pill has no aria-busy', () => {
	render(FloePill, { props: { children: label } });
	expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy');
});

test('a disabled link has aria-disabled and tabindex -1', () => {
	render(FloePill, { props: { href: '/x', disabled: true, children: label } });
	const link = screen.getByRole('link');
	expect(link).toHaveAttribute('aria-disabled', 'true');
	expect(link).toHaveAttribute('tabindex', '-1');
});

test('clicking a disabled link does not navigate', async () => {
	render(FloePill, { props: { href: '/x', disabled: true, children: label } });
	const link = screen.getByRole('link');
	const event = new MouseEvent('click', { bubbles: true, cancelable: true });
	link.dispatchEvent(event);
	expect(event.defaultPrevented).toBe(true);
});

test('clicking an enabled link navigates normally', async () => {
	render(FloePill, { props: { href: '/x', children: label } });
	const link = screen.getByRole('link');
	const event = new MouseEvent('click', { bubbles: true, cancelable: true });
	link.dispatchEvent(event);
	expect(event.defaultPrevented).toBe(false);
});

test('active class is applied when active is true', () => {
	render(FloePill, { props: { active: true, children: label } });
	expect(screen.getByRole('button').classList.contains('active')).toBe(true);
});

test('compact class is applied when compact is true', () => {
	render(FloePill, { props: { compact: true, children: label } });
	expect(screen.getByRole('button').classList.contains('compact')).toBe(true);
});
