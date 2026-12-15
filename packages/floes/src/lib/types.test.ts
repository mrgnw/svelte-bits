import { expect, test } from 'vitest';
import { PACK_POSITIONS } from './types.js';

test('PACK_POSITIONS lists the four corners plus bottom-center', () => {
	expect(PACK_POSITIONS).toEqual([
		'top-right',
		'bottom-right',
		'bottom-center',
		'top-left',
		'bottom-left'
	]);
});
