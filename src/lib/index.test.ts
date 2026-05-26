import { expect, test } from 'vitest';
import * as floes from './index.js';

test('public API surface is exported', () => {
	for (const name of [
		'Pack',
		'Floe',
		'FloeItem',
		'FloeSubsection',
		'FloePill',
		'createFloes',
		'useFloes',
		'FloesRegistry',
		'FloeController'
	]) {
		expect(floes[name as keyof typeof floes], name).toBeDefined();
	}
});
