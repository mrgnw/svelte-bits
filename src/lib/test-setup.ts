import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/svelte';

afterEach(() => cleanup());

expect.extend({
	toHaveTextContent(element: Element, expected: string) {
		const text = element.textContent ?? '';
		const pass = text.includes(expected);
		return {
			pass,
			message: () => `expected element ${pass ? 'not ' : ''}to have text content "${expected}" but got "${text}"`,
		};
	},
	toHaveAttribute(element: Element, attr: string, value?: string) {
		const has = element.hasAttribute(attr);
		const actual = element.getAttribute(attr);
		const pass = value === undefined ? has : has && actual === value;
		return {
			pass,
			message: () =>
				value === undefined
					? `expected element ${pass ? 'not ' : ''}to have attribute "${attr}"`
					: `expected element ${pass ? 'not ' : ''}to have attribute "${attr}" with value "${value}" but got "${actual}"`,
		};
	},
	toBeInTheDocument(element: Element | null) {
		const pass = element != null && document.body.contains(element);
		return {
			pass,
			message: () => `expected element ${pass ? 'not ' : ''}to be in the document`,
		};
	},
	toBeDisabled(element: HTMLElement) {
		const pass =
			element.hasAttribute('disabled') ||
			element.getAttribute('aria-disabled') === 'true';
		return {
			pass,
			message: () => `expected element ${pass ? 'not ' : ''}to be disabled`,
		};
	},
});
