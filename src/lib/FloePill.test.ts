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
