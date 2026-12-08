import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const probe = `import { DEV } from 'esm-env'; console.log(JSON.stringify(Boolean(DEV)))`;

function devUnder(nodeEnv: string | undefined): boolean {
	const env = { ...process.env };
	if (nodeEnv === undefined) delete env.NODE_ENV;
	else env.NODE_ENV = nodeEnv;
	const out = execFileSync(process.execPath, ['--input-type=module', '-e', probe], { env, encoding: 'utf8' });
	return JSON.parse(out);
}

describe('esm-env DEV under plain Node', () => {
	it('is off when NODE_ENV is unset', () => {
		expect(devUnder(undefined)).toBe(false);
	});

	it('is off when NODE_ENV is production', () => {
		expect(devUnder('production')).toBe(false);
	});

	it('is on when NODE_ENV is set to anything else', () => {
		expect(devUnder('development')).toBe(true);
		expect(devUnder('test')).toBe(true);
	});
});
