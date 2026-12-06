import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		name: 'visual',
		expect: { requireAssertions: true },
		environment: 'node',
		include: [process.env.VISUAL_REPORT ? 'src/tests/visual/*.report.ts' : 'src/tests/visual/*.visual.spec.ts'],
		fileParallelism: false,
		testTimeout: 120_000,
	},
});
