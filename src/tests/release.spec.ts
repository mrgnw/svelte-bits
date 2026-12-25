import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { release, releaseProblems } from '../../scripts/release.mjs';

type Answers = Record<string, string | Error>;

const name = '@mrgnw/svelte-bits';
const version = pkg.version;

const releasable: Answers = {
	'git fetch origin main': '',
	'git rev-parse --abbrev-ref HEAD': 'main',
	'git status --porcelain': '',
	'git rev-parse HEAD': 'abc',
	'git rev-parse origin/main': 'abc',
	[`git tag --list v${version}`]: '',
	'npm whoami': 'morgan',
	[`npm view ${name}@${version} version`]: ''
};

function stub(overrides: Answers = {}) {
	const answers = { ...releasable, ...overrides };
	const calls: string[] = [];
	const run = (command: string, args: string[]) => {
		const key = [command, ...args].join(' ');
		calls.push(key);
		const answer = answers[key] ?? '';
		if (answer instanceof Error) throw answer;
		return answer;
	};
	return { run, calls };
}

const problemsFor = (overrides: Answers) => releaseProblems({ run: stub(overrides).run, name, version });

describe('releaseProblems', () => {
	it('passes on a clean, pushed main with a login and an unpublished version', () => {
		expect(problemsFor({})).toEqual([]);
	});

	it('rejects a branch other than main', () => {
		expect(problemsFor({ 'git rev-parse --abbrev-ref HEAD': 'chore/release-prep' })).toEqual([
			expect.stringContaining('not on main')
		]);
	});

	it('rejects a dirty tree', () => {
		expect(problemsFor({ 'git status --porcelain': ' M package.json' })).toEqual([
			expect.stringContaining('not clean')
		]);
	});

	it('rejects main that is not equal to origin/main', () => {
		expect(problemsFor({ 'git rev-parse origin/main': 'def' })).toEqual([
			expect.stringContaining('differs from origin/main')
		]);
	});

	it('rejects an existing tag', () => {
		expect(problemsFor({ [`git tag --list v${version}`]: `v${version}` })).toEqual([
			expect.stringContaining('already exists')
		]);
	});

	it('rejects a missing npm login and names npm login', () => {
		expect(problemsFor({ 'npm whoami': new Error('E401') })).toEqual([expect.stringContaining('npm login')]);
	});

	it('rejects a version that is already published', () => {
		expect(problemsFor({ [`npm view ${name}@${version} version`]: version })).toEqual([
			expect.stringContaining('already published')
		]);
	});

	it('treats a package npm has never seen (E404) as unpublished', () => {
		expect(problemsFor({ [`npm view ${name}@${version} version`]: new Error('npm error code E404') })).toEqual([]);
	});

	it('reports every problem at once', () => {
		const problems = problemsFor({
			'git rev-parse --abbrev-ref HEAD': 'dev',
			'git status --porcelain': '?? x',
			'npm whoami': new Error('E401')
		});
		expect(problems).toHaveLength(3);
	});
});

describe('release', () => {
	const asks = (answer: string) => async () => answer;

	it('runs no build step and publishes nothing when a guard fails', async () => {
		const { run, calls } = stub({ 'git status --porcelain': ' M a' });
		await expect(release({ run, dryRun: false, ask: asks(version) })).rejects.toThrow('refusing to release');
		expect(calls.some((call) => call.startsWith('pnpm'))).toBe(false);
	});

	it('stops at the first failing step', async () => {
		const { run, calls } = stub();
		const failing = (command: string, args: string[]) => {
			if (args.join(' ') === 'run build') throw new Error('build failed');
			return run(command, args);
		};
		await expect(release({ run: failing, dryRun: true, ask: asks('') })).rejects.toThrow('build failed');
		expect(calls).toContain('pnpm run check');
		expect(calls).not.toContain('pnpm run test:packed');
	});

	it('does not publish or tag on a dry run', async () => {
		const { run, calls } = stub();
		await release({ run, dryRun: true, ask: asks(version) });
		expect(calls).toContain('pnpm exec vitest run --project server --no-file-parallelism');
		expect(calls).toContain('npm pack --dry-run --ignore-scripts');
		expect(calls.filter((call) => call.includes('publish') || call.startsWith('git tag v'))).toEqual([]);
	});

	it('does not publish when the typed version does not match', async () => {
		const { run, calls } = stub();
		await expect(release({ run, dryRun: false, ask: asks('not-the-version') })).rejects.toThrow('nothing was published');
		expect(calls.some((call) => call.includes('publish'))).toBe(false);
	});

	it('publishes, then tags, after the typed version matches', async () => {
		const { run, calls } = stub();
		await release({ run, dryRun: false, ask: asks(version) });
		const publish = calls.indexOf('pnpm publish --access public');
		expect(publish).toBeGreaterThan(-1);
		expect(calls.indexOf(`git tag v${version}`)).toBeGreaterThan(publish);
	});
});
