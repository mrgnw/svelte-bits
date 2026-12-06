import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import ts from 'typescript';
import { afterAll, describe, expect, it } from 'vitest';

const here = import.meta.dirname;
const lib = join(here, '..');
const MAX_FILES = 200;
const SCRIPT_BLOCK = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
const LAB_ONLY = /^(experiments\/|lab\/|\.\.\/)|Filmstrip|Shards|\.(check|spec|test)\.ts$/;

function specifiersOf(path: string, source: string): string[] {
	const blocks = path.endsWith('.svelte') ? [...source.matchAll(SCRIPT_BLOCK)].map((match) => match[1]) : [source];
	return blocks.flatMap((block) => specifiersInScript(path, block));
}

function specifiersInScript(path: string, code: string): string[] {
	const file = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const found: string[] = [];
	const literal = (node: ts.Node | undefined) => {
		if (!node || !(ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) {
			throw new Error(`${path}: module specifier is not a plain string: ${node?.getText(file) ?? 'missing'}`);
		}
		found.push(node.text);
	};
	const visit = (node: ts.Node) => {
		if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
			if (node.moduleSpecifier) literal(node.moduleSpecifier);
		} else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
			literal(node.moduleReference.expression);
		} else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || isRequire(node))) {
			literal(node.arguments[0]);
		} else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
			literal(node.argument.literal);
		}
		ts.forEachChild(node, visit);
	};
	visit(file);
	return found;
}

function isRequire(call: ts.CallExpression): boolean {
	return ts.isIdentifier(call.expression) && call.expression.text === 'require';
}

function resolveSpecifier(from: string, specifier: string, root: string): string | undefined {
	const alias = /^(\$lib|#lib)\//.exec(specifier);
	const base = alias ? join(root, specifier.slice(alias[0].length)) : specifier.startsWith('.') ? join(dirname(from), specifier) : undefined;
	if (!base) return undefined;
	const candidates = [base, base.replace(/\.js$/, '.ts'), `${base}.ts`, join(base, 'index.ts')];
	const found = candidates.find((path) => existsSync(path) && statSync(path).isFile());
	if (!found) throw new Error(`${relative(root, from)} imports missing ${specifier}`);
	return found;
}

function reachable(entry: string, root: string, aliasRoot = lib): string[] {
	const seen = new Set<string>();
	const queue = [entry];
	while (queue.length > 0) {
		const file = queue.pop()!;
		if (seen.has(file)) continue;
		seen.add(file);
		if (seen.size > MAX_FILES) throw new Error('import graph larger than expected');
		for (const specifier of specifiersOf(file, readFileSync(file, 'utf-8'))) {
			const target = resolveSpecifier(file, specifier, aliasRoot);
			if (target) queue.push(target);
		}
	}
	return [...seen].map((file) => relative(root, file)).sort();
}

const fromEntry = (entry: string) => reachable(join(here, entry), here);

describe('public slideshow entries', () => {
	for (const entry of ['index.ts', 'designs/index.ts']) {
		it(`${entry} reaches no lab-only, Filmstrip, Shards or test modules`, () => {
			const files = fromEntry(entry);
			expect(files.length, `${entry} reaches no modules`).toBeGreaterThan(1);
			expect(files.filter((file) => LAB_ONLY.test(file))).toEqual([]);
		});
	}

	it('index.ts reaches the container, both controls and every design', () => {
		const files = fromEntry('index.ts');
		for (const file of ['Slideshow.svelte', 'GalleryControls.svelte', 'DesignControls.svelte', 'internal/load-design.ts', 'designs/GallerySlideshow.svelte']) {
			expect(files).toContain(file);
		}
	});

	it('designs/index.ts reaches no container, controls or loader', () => {
		const direct = fromEntry('designs/index.ts');
		expect(direct.filter((file) => /^(Slideshow|GalleryControls|DesignControls)\.svelte$|load-design|controller/.test(file))).toEqual([]);
	});
});

const LEAKING_FORMS: Record<string, string> = {
	'single-quoted import': `import { x } from './experiments/lab'`,
	'double-quoted import': `import { x } from "./experiments/lab"`,
	'side-effect import': `import './experiments/lab'`,
	'double-quoted side-effect import': `import "./experiments/lab"`,
	'export star': `export * from "./experiments/lab"`,
	'export star as': `export * as lab from "./experiments/lab"`,
	'export names': `export { x } from "./experiments/lab"`,
	'type export': `export type { X } from "./experiments/lab"`,
	'dynamic import, single quotes': `const m = import('./experiments/lab')`,
	'dynamic import, double quotes': `const m = await import("./experiments/lab")`,
	'dynamic import, template literal': 'const m = import(`./experiments/lab`)',
	'import alias': `import lab = require("./experiments/lab")`,
	'$lib alias': `import { x } from '$lib/experiments/lab'`,
	'#lib alias': `import { x } from '#lib/experiments/lab'`,
	'import type expression': `type T = import("./experiments/lab").X`,
	'Filmstrip by name': `import Filmstrip from './FilmstripSlideshow.svelte'`,
	'Shards by name': `const m = () => import('./ShardsSlideshow.svelte')`
};

describe('the import walk catches every leaking form (negative fixtures)', () => {
	const fixtures = mkdtempSync(join(tmpdir(), 'public-entry-'));
	mkdirSync(join(fixtures, 'experiments'));
	writeFileSync(join(fixtures, 'experiments/lab.ts'), 'export const x = 1\n');
	writeFileSync(join(fixtures, 'FilmstripSlideshow.svelte'), '<p>film</p>\n');
	writeFileSync(join(fixtures, 'ShardsSlideshow.svelte'), '<p>shards</p>\n');
	afterAll(() => rmSync(fixtures, { recursive: true, force: true }));

	for (const [name, line] of Object.entries(LEAKING_FORMS)) {
		it(name, () => {
			const files = {
				'entry.ts': `${line}\n`,
				'entry.svelte': `<script lang="ts">\n\t${line}\n</script>\n<p>hi</p>\n`,
				'entry-module.svelte': `<script module lang="ts">\n\t${line}\n</script>\n<script lang="ts">\n\tlet a = 1\n</script>\n`
			};
			for (const [file, text] of Object.entries(files)) {
				const entry = join(fixtures, file);
				writeFileSync(entry, text);
				expect(specifiersOf(entry, text), `${name} in ${file}`).toHaveLength(1);
				expect(reachable(entry, fixtures, fixtures).some((path) => LAB_ONLY.test(path)), `${name} in ${file} is not caught`).toBe(true);
			}
		});
	}

	it('rejects a computed specifier', () => {
		const code = 'const name = "lab"\nawait import(`./experiments/${name}`)\n';
		expect(() => specifiersOf('computed.ts', code)).toThrow(/not a plain string/);
	});
});
