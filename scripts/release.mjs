import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

/** @typedef {(command: string, args: string[], options?: { show?: boolean }) => string} Run */

const repo = join(import.meta.dirname, '..');

// Serial files: hydration.spec.ts and slideshow-page.spec.ts each start a Vite dev server on one dependency cache; in parallel they fail with ERR_OUTDATED_OPTIMIZED_DEP after a build.
/** @type {[string, string[]][]} */
const STEPS = [
	['pnpm', ['run', 'check']],
	['pnpm', ['run', 'build']],
	['pnpm', ['run', 'test:packed']],
	['pnpm', ['exec', 'vitest', 'run', '--project', 'server', '--no-file-parallelism']]
];

/** @type {Run} */
export function sh(command, args, { show = false } = {}) {
	const output = execFileSync(command, args, {
		cwd: repo,
		encoding: 'utf8',
		stdio: show ? 'inherit' : ['ignore', 'pipe', 'pipe']
	});
	return (output ?? '').trim();
}

/** @param {Run} run @param {string} name @param {string} version */
function isPublished(run, name, version) {
	try {
		return run('npm', ['view', `${name}@${version}`, 'version']) !== '';
	} catch (error) {
		if (error instanceof Error && /E404/.test(error.message)) return false;
		throw error;
	}
}

/** @param {Run} run */
function isLoggedIn(run) {
	try {
		return run('npm', ['whoami']) !== '';
	} catch {
		return false;
	}
}

/** @param {{ run: Run, name: string, version: string }} options */
export function releaseProblems({ run, name, version }) {
	/** @type {string[]} */
	const problems = [];
	/** @param {boolean} ok @param {string} message */
	const require = (ok, message) => ok || problems.push(message);
	run('git', ['fetch', 'origin', 'main']);
	require(run('git', ['rev-parse', '--abbrev-ref', 'HEAD']) === 'main', 'not on main: switch to main');
	require(run('git', ['status', '--porcelain']) === '', 'working tree is not clean: commit or stash');
	require(
		run('git', ['rev-parse', 'HEAD']) === run('git', ['rev-parse', 'origin/main']),
		'main differs from origin/main: pull or push first'
	);
	require(run('git', ['tag', '--list', `v${version}`]) === '', `tag v${version} already exists`);
	require(isLoggedIn(run), 'not logged in to npm: run `npm login`');
	require(!isPublished(run, name, version), `${name}@${version} is already published: bump the version`);
	return problems;
}

/** @param {{ run: Run, dryRun: boolean, ask: (question: string) => Promise<string> }} options */
export async function release({ run, dryRun, ask }) {
	const { name, version } = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
	const problems = releaseProblems({ run, name, version });
	if (problems.length > 0) throw new Error(`refusing to release:\n- ${problems.join('\n- ')}`);

	for (const [command, args] of STEPS) {
		console.log(`\n> ${command} ${args.join(' ')}`);
		run(command, args, { show: true });
	}
	console.log('\n> npm pack --dry-run');
	run('npm', ['pack', '--dry-run', '--ignore-scripts'], { show: true });

	if (dryRun) {
		console.log(`\nDry run: all checks passed. A real run would publish ${name}@${version}, then tag v${version}.`);
		return;
	}
	if ((await ask(`\nType ${version} to publish ${name}@${version}: `)) !== version) {
		throw new Error('confirmation did not match; nothing was published');
	}
	run('pnpm', ['publish', '--access', 'public'], { show: true });
	run('git', ['tag', `v${version}`]);
	console.log(`\nPublished ${name}@${version} and tagged v${version} locally. Push the tag:\n\ngit push origin v${version}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const flags = process.argv.slice(2);
	const unknown = flags.filter((flag) => flag !== '--dry-run');
	if (unknown.length > 0) {
		console.error(`unknown argument: ${unknown.join(' ')}`);
		process.exit(1);
	}
	const lines = createInterface({ input: process.stdin, output: process.stdout });
	try {
		await release({ run: sh, dryRun: flags.includes('--dry-run'), ask: (question) => lines.question(question) });
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	} finally {
		lines.close();
	}
}
