import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import FloeSubsection from './FloeSubsection.svelte';

const body = createRawSnippet(() => ({ render: () => `<p>panel body</p>` }));

test('renders its children inside a panel', () => {
	render(FloeSubsection, { props: { children: body } });
	const panel = screen.getByText('panel body');
	expect(panel).toBeInTheDocument();
	expect(panel.closest('.floe-subsection')).not.toBeNull();
});
