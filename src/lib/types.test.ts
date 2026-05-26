import { expect, test } from 'vitest';
import { PACK_POSITIONS } from './types.js';

test('PACK_POSITIONS lists the three supported anchors', () => {
	expect(PACK_POSITIONS).toEqual(['top-right', 'bottom-right', 'bottom-center']);
});
