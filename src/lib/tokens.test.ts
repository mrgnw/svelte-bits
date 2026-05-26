import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const __dirname = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(resolve(__dirname, './tokens.css'), 'utf8');

const REQUIRED = [
	'--floe-bg',
	'--floe-border',
	'--floe-fg',
	'--floe-muted',
	'--floe-shadow',
	'--floe-shadow-elevated',
	'--floe-primary',
	'--floe-primary-fg'
];

test('all required --floe-* tokens are defined at :root', () => {
	for (const token of REQUIRED) {
		expect(css).toContain(`${token}:`);
	}
});

test('dark theme overrides the surface token', () => {
	expect(css).toMatch(/\.dark\s*\{[^}]*--floe-bg:/s);
});
