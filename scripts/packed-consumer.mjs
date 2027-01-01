import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { publint } from 'publint';
import { formatMessage } from 'publint/utils';
import ts from 'typescript';

const repo = join(import.meta.dirname, '..');
const packageName = '@mrgnw/svelte-bits';
const installed = (name) => JSON.parse(readFileSync(join(repo, 'node_modules', name, 'package.json'), 'utf8')).version;

const toolchains = {
	current: {
		svelte: installed('svelte'),
		vite: installed('vite'),
		'@sveltejs/vite-plugin-svelte': installed('@sveltejs/vite-plugin-svelte'),
		'svelte-check': installed('svelte-check'),
		typescript: installed('typescript')
	},
	floor: {
		svelte: '~5.29.0',
		vite: '^6.0.0',
		'@sveltejs/vite-plugin-svelte': '^5.0.0',
		'svelte-check': installed('svelte-check'),
		typescript: '~5.8.0'
	}
};

const STAGE = `<div style="position: relative; height: 400px">`;

const designModules = (files, internals = [], components = ['SlideshowImage']) =>
	new RegExp(
		`^slideshow/(types\\.js|designs/(index\\.js|${files.join('|')})|internal/((${components.join('|')})\\.svelte|(geometry|image|items|layout|photo|ring${internals.map((name) => `|${name}`).join('')})\\.js))$`
	);

const appFor = (component) => `<script lang="ts">
	import { ${component}, type SlideshowDesignProps } from '@mrgnw/svelte-bits/slideshow/designs';
	import type { SlideshowItem, StageOptions } from '@mrgnw/svelte-bits/slideshow';

	const items: readonly SlideshowItem[] = [
		{ id: 'a', src: '/a.jpg', width: 300, height: 200, alt: 'A' },
		{ id: 'b', src: '/b.jpg', width: 200, height: 300 }
	];
	const stage: StageOptions = { reducedMotion: true };
	let index = $state(0);
	const props: SlideshowDesignProps = { items, index: 0, onselect: (i: number) => (index = i), ...stage };
	void props;
</script>

<div style="position: relative; height: 400px">
	<${component} {items} {index} onselect={(i) => (index = i)} {...stage} />
</div>
`;

const DESIGN_FILES = ['Deck', 'Voronoi', 'Motion', 'Grid', 'Coverflow', 'Slivers', 'Gallery'].map((name) => `slideshow/designs/${name}Slideshow.svelte`);

const ITEMS = `const items: readonly SlideshowItem[] = [
		{ id: 'a', src: '/a.jpg', width: 300, height: 200, alt: 'A' },
		{ id: 'b', src: '/b.jpg', width: 200, height: 300 }
	];`;

const TIER_BAR_CSS = /\.tierbar-root(?![\w-])[^{}]*\{[^{}]*\bcontainer-type\s*:\s*inline-size\b/;
const SPATIAL_IMAGE_CSS = /\.spatial-image(?![\w-])[^{}]*\{/;

const docs = readFileSync(join(repo, 'docs', 'slideshow.md'), 'utf8');
const examples = [...docs.matchAll(/^```svelte\r?\n([\s\S]*?)^```$/gm)].map((match) => match[1]);
assert.equal(examples.length, 2, 'expected the plain and shared-controller examples in docs/slideshow.md');

const scenarios = [
	{
		name: 'grid',
		app: `<script lang="ts">
	import { GridSlideshow, type SlideshowDesignProps } from '@mrgnw/svelte-bits/slideshow/designs';
	import type { SlideshowItem, SlideshowSource, StageOptions } from '@mrgnw/svelte-bits/slideshow';

	const sources: SlideshowSource[] = [{ srcset: '/a.avif 800w', type: 'image/avif' }];
	const items: readonly SlideshowItem[] = [
		{ id: 'a', src: '/a.jpg', width: 300, height: 200, alt: 'A', sources },
		{ id: 'b', src: '/b.jpg', width: 200, height: 300, focus: [20, 80] }
	];
	// @ts-expect-error id is required
	const missingId: SlideshowItem = { src: '/c.jpg', width: 1, height: 1 };
	const stage: StageOptions = { reducedMotion: true };
	let index = $state(0);
	const props: SlideshowDesignProps = { items, index: 0, onselect: (i: number) => (index = i), ...stage };
	void missingId;
	void props;
</script>

${STAGE}
	<GridSlideshow {items} {index} onselect={(i) => (index = i)} {...stage} />
</div>
`,
		allowed: designModules(['GridSlideshow\\.svelte', 'grid-layout\\.js'], [], ['SlideshowImage', 'PhotoMorph']),
		required: ['slideshow/designs/GridSlideshow.svelte', 'slideshow/designs/grid-layout.js']
	},
	{
		name: 'deck',
		app: appFor('DeckSlideshow'),
		allowed: designModules(['DeckSlideshow\\.svelte', 'deck-layout\\.js']),
		required: ['slideshow/designs/DeckSlideshow.svelte', 'slideshow/designs/deck-layout.js']
	},
	{
		name: 'voronoi',
		app: appFor('VoronoiSlideshow'),
		allowed: designModules(['VoronoiSlideshow\\.svelte', 'voronoi-layout\\.js'], ['fade']),
		required: ['slideshow/designs/VoronoiSlideshow.svelte', 'slideshow/designs/voronoi-layout.js']
	},
	{
		name: 'motion',
		app: appFor('MotionSlideshow'),
		allowed: designModules(['MotionSlideshow\\.svelte', 'motion-layout\\.js'], [], ['SlideshowImage', 'PhotoMorph']),
		required: ['slideshow/designs/MotionSlideshow.svelte', 'slideshow/designs/motion-layout.js']
	},
	{
		name: 'coverflow',
		app: `<script lang="ts">
	import { CoverflowSlideshow } from '@mrgnw/svelte-bits/slideshow/designs';
	import type { SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

	const items: readonly SlideshowItem[] = [
		{ id: 'a', src: '/a.jpg', width: 300, height: 200, alt: 'A' },
		{ id: 'b', src: '/b.jpg', width: 200, height: 300 }
	];
	let index = $state(0);
</script>

${STAGE}
	<CoverflowSlideshow {items} {index} onselect={(i) => (index = i)} reducedMotion={false} />
</div>
`,
		allowed: designModules(['CoverflowSlideshow\\.svelte', 'coverflow-glide\\.js']),
		required: ['slideshow/designs/CoverflowSlideshow.svelte', 'slideshow/designs/coverflow-glide.js']
	},
	{
		name: 'slivers',
		app: `<script lang="ts">
	import { SliversSlideshow, type Drift, type ShardTransition } from '@mrgnw/svelte-bits/slideshow/designs';
	import type { SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

	const items: readonly SlideshowItem[] = [
		{ id: 'a', src: '/a.jpg', width: 300, height: 200, alt: 'A' },
		{ id: 'b', src: '/b.jpg', width: 200, height: 300 }
	];
	let index = $state(0);
	const drift: Drift = 'random';
	const transition: ShardTransition = 'shards';
	// @ts-expect-error drift is off, sync or random
	const wrongDrift: Drift = 'wobble';
	void wrongDrift;
</script>

${STAGE}
	<SliversSlideshow {items} {index} onselect={(i) => (index = i)} {drift} {transition} seed={7} />
</div>
`,
		allowed: designModules(['SliversSlideshow\\.svelte', 'ShardSwap\\.svelte', 'slivers-layout\\.js', 'slivers-geometry\\.js', 'slivers-drift\\.js', 'shards-geometry\\.js'], ['fade']),
		required: ['slideshow/designs/SliversSlideshow.svelte', 'slideshow/designs/ShardSwap.svelte', 'slideshow/designs/slivers-layout.js', 'slideshow/designs/shards-geometry.js']
	},
	{
		name: 'gallery',
		app: `<script lang="ts">
	import { GallerySlideshow } from '@mrgnw/svelte-bits/slideshow/designs';
	import type { SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

	const items: readonly SlideshowItem[] = [
		{ id: 'a', src: '/a.jpg', width: 300, height: 200, alt: 'A' },
		{ id: 'b', src: '/b.jpg', width: 200, height: 300 }
	];
	let index = $state(0);
</script>

${STAGE}
	<GallerySlideshow {items} {index} onselect={(i) => (index = i)} />
</div>
`,
		allowed: designModules(['GallerySlideshow\\.svelte', 'gallery-layout\\.js', 'gallery-motion\\.js'], ['fade', 'swipe']),
		required: ['slideshow/designs/GallerySlideshow.svelte', 'slideshow/designs/gallery-layout.js', 'slideshow/designs/gallery-motion.js']
	},
	{
		name: 'designs',
		app: `<script lang="ts">
	import * as designs from '@mrgnw/svelte-bits/slideshow/designs';
	import type { SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

	${ITEMS}
	let index = $state(0);
	const all = [designs.DeckSlideshow, designs.VoronoiSlideshow, designs.MotionSlideshow, designs.GridSlideshow, designs.CoverflowSlideshow, designs.SliversSlideshow, designs.GallerySlideshow];
</script>

{#each all as Design, n (n)}
	${STAGE}
		<Design {items} {index} onselect={(i: number) => (index = i)} />
	</div>
{/each}
`,
		allowed: /^slideshow\/(types\.js|designs\/.*|internal\/((SlideshowImage|PhotoMorph)\.svelte|(geometry|image|items|layout|photo|ring|fade|swipe)\.js))$/,
		required: DESIGN_FILES
	},
	{
		name: 'container',
		app: examples[0],
		allowed: /^slideshow\//,
		required: ['slideshow/Slideshow.svelte', 'slideshow/internal/load-design.js', 'slideshow/GalleryControls.svelte', ...DESIGN_FILES],
		lazy: DESIGN_FILES
	},
	{
		name: 'shared-example',
		app: examples[1],
		allowed: /^slideshow\//,
		required: ['slideshow/Slideshow.svelte', 'slideshow/DesignControls.svelte', ...DESIGN_FILES],
		lazy: DESIGN_FILES
	},
	{
		name: 'column-flow',
		app: `<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { ColumnFlow, COLUMN_FLOW_MOTIONS, type ColumnFlowMotion } from '@mrgnw/svelte-bits/column-flow';

	const people = Array.from({ length: 120 }, (_, n) => ({ id: n, name: \`Person \${n + 1}\` }));
	const motion: ColumnFlowMotion = COLUMN_FLOW_MOTIONS[1];
	// @ts-expect-error spin is not a motion
	const unknown: ColumnFlowMotion = 'spin';
	void unknown;
	type Owned = Extract<keyof ComponentProps<typeof ColumnFlow>, 'onkeydown' | 'onwheel' | 'onpointerdown'>;
	const owned: Owned[] = [];
	// @ts-expect-error the component owns these handlers
	owned.push('onkeydown');
</script>

<div style="height: 100dvh">
	<ColumnFlow items={people} label="People" {motion}>
		{#snippet item(person)}
			<a href="/people/{person.id}">{person.name}</a>
		{/snippet}
	</ColumnFlow>
</div>
`,
		allowed: /^column-flow\//,
		required: ['column-flow/ColumnFlow.svelte', 'column-flow/flow.js', 'column-flow/echoes.js']
	},
	{
		name: 'tier-bar-only',
		app: `<script lang="ts">
	import { TierBar, type TierGroup, type TierItem } from '@mrgnw/svelte-bits';

	const groups: TierGroup<TierItem & { label: string }>[] = [{
		id: 'tools',
		label: 'Tools',
		items: [{ id: 'save', label: 'Save', at: ['inline', 'menu'] }]
	}];
</script>

<TierBar breakpoints={[640]} {groups}>
	{#snippet item(tool)}<button type="button">{tool.label}</button>{/snippet}
</TierBar>
`,
		allowed: /^(index\.js|TierBar\.svelte|menus\.js|tiers\.js)$/,
		required: ['TierBar.svelte', 'tiers.js'],
		css: { required: [TIER_BAR_CSS], forbidden: [SPATIAL_IMAGE_CSS] }
	},
	{
		name: 'legacy-entries',
		app: `<script lang="ts">
	import { SpatialImage, TierBar, type TierGroup } from '@mrgnw/svelte-bits';
	import SectionNav, { type Section } from '@mrgnw/svelte-bits/section-nav';

	const groups: TierGroup<never>[] = [];
	const sections: Section[] = [];
</script>

<TierBar breakpoints={[640]} {groups}>
	{#snippet item()}{/snippet}
	{#snippet trigger()}{/snippet}
</TierBar>
<SectionNav {sections}><p>Section contents</p></SectionNav>
<SpatialImage src="/photo.jpg" depth="/depth.jpg" alt="Example" />
`,
		allowed: /^(?!(slideshow|column-flow)\/)/,
		required: ['TierBar.svelte', 'SpatialImage.svelte', 'spatial-renderer.js', 'section-nav/SectionNav.svelte'],
		css: { required: [TIER_BAR_CSS, SPATIAL_IMAGE_CSS] }
	},
	{
		name: 'controls',
		app: `<script lang="ts">
	import {
		DesignControls,
		GalleryControls,
		Slideshow,
		createDesignController,
		createGalleryController,
		galleryKeys,
		galleryPlayback,
		GALLERY_CONTROL_LABELS,
		type DesignSelection,
		type SlideshowDesign,
		type SlideshowItem,
		type SlideshowLabels
	} from '@mrgnw/svelte-bits/slideshow';

	${ITEMS}
	let last: DesignSelection | undefined = $state();
	const gallery = createGalleryController({ items, interval: 5000, onchange: (index: number) => console.log(index) });
	const design = createDesignController({ design: 'grid', weights: { grid: 2, deck: 1 }, onchange: (selection) => (last = selection) });
	const labels: SlideshowLabels = { region: 'Holiday', controls: { next: GALLERY_CONTROL_LABELS.next } };
	const picked: SlideshowDesign = 'deck';
	// @ts-expect-error filmstrip is not a public design
	const lab: SlideshowDesign = 'filmstrip';
	void lab;
	void galleryKeys;
	void galleryPlayback;
</script>

${STAGE}
	<Slideshow controller={gallery} designs={design} {labels} keys="stage" />
</div>
<GalleryControls controller={gallery} />
<DesignControls controller={design} />
<button onclick={() => design.pick(picked)}>{last?.design}</button>
`,
		allowed: /^slideshow\//,
		required: ['slideshow/Slideshow.svelte', 'slideshow/DesignControls.svelte', 'slideshow/gallery-controller.svelte.js', 'slideshow/design-controller.svelte.js'],
		lazy: DESIGN_FILES
	}
];

const LAB_ONLY = /Filmstrip|ShardsSlideshow|galerina|(^|\/)(lab|experiments|shards)(\/|\.|$)/i;
const TEST_ONLY = /\.(spec|test|check)\.|(^|\/)(tests|fixtures|captures|routes|__snapshots__)(\/|$)/i;

function run(cmd, args, cwd) {
	try {
		return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
	} catch (error) {
		process.stderr.write(error.stdout ?? '');
		process.stderr.write(error.stderr ?? '');
		throw error;
	}
}

function pack(dir) {
	run('pnpm', ['pack', '--pack-destination', dir], repo);
	const tarball = readdirSync(dir).find((file) => file.endsWith('.tgz'));
	assert.ok(tarball, 'pnpm pack produced no tarball');
	return join(dir, tarball);
}

function inspectGraph(dir, files, entries) {
	const seen = new Set();
	const pending = [...entries];
	while (pending.length > 0) {
		const file = pending.pop();
		if (seen.has(file)) continue;
		assert.ok(files.has(file), `tarball lacks ${file}`);
		seen.add(file);
		const source = readFileSync(join(dir, file), 'utf8');
		const scripts = file.endsWith('.svelte')
			? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1])
			: [source];
		for (const script of scripts) {
			const { importedFiles } = ts.preProcessFile(script, true, true);
			for (const { fileName: specifier } of importedFiles) {
				if (/^svelte(?:\/|$)/.test(specifier) || specifier === 'esm-env') continue;
				assert.ok(specifier.startsWith('.'), `${file}: unexpected import ${specifier}`);
				const path = posix.join(posix.dirname(file), specifier);
				const declarations = file.endsWith('.d.ts');
				const declaration = path.endsWith('.svelte') ? `${path}.d.ts` : path.replace(/\.js$/, '.d.ts');
				const target = declarations ? declaration : path;
				assert.ok(files.has(target), `${file} imports missing ${target}`);
				pending.push(target);
			}
		}
	}
	return seen.size;
}

async function inspectTarball(tarball) {
	const files = new Set(run('tar', ['-tzf', tarball], repo).trim().split('\n').map((file) => file.replace(/^package\//, '')));
	const leaked = [...files].filter((file) => TEST_ONLY.test(file) || LAB_ONLY.test(file));
	assert.deepEqual(leaked, [], 'tarball contains test, fixture, capture or app files');
	const blob = readFileSync(tarball);
	const { pkg, messages } = await publint({
		pack: { tarball: blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength) },
		strict: true
	});
	assert.deepEqual(messages.map((message) => formatMessage(message, pkg)), [], 'publint reported problems in the tarball');
	assert.deepEqual(Object.keys(pkg.dependencies ?? {}), ['esm-env'], 'esm-env must be the only runtime dependency');
	assert.equal(pkg.peerDependencies.svelte, '^5.29.0');

	const dir = dirname(tarball);
	run('tar', ['-xzf', tarball, '-C', dir], repo);
	const entries = Object.values(pkg.exports).flatMap((conditions) => {
		assert.deepEqual(Object.keys(conditions).sort(), ['svelte', 'types'], 'check new export conditions explicitly');
		return Object.values(conditions).map((target) => target.replace(/^\.\//, ''));
	});
	const reachable = inspectGraph(join(dir, 'package'), files, entries);
	return { pkg, reachable, count: files.size };
}

function writeConsumer(dir, tarball, toolchain) {
	mkdirSync(join(dir, 'src'));
	const pkg = {
		name: 'svelte-bits-consumer',
		private: true,
		type: 'module',
		devDependencies: { ...toolchain, [packageName]: `file:${tarball}` }
	};
	writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, '\t'));
	writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="app"></div><script type="module" src="/src/main.ts"></script>');
	writeFileSync(
		join(dir, 'vite.config.js'),
		`import { svelte } from '@sveltejs/vite-plugin-svelte';\nexport default { plugins: [svelte()], build: { manifest: true, sourcemap: true } };\n`
	);
	writeFileSync(
		join(dir, 'svelte.config.js'),
		`import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';\nexport default { preprocess: vitePreprocess() };\n`
	);
	writeFileSync(
		join(dir, 'tsconfig.json'),
		JSON.stringify({
			compilerOptions: {
				target: 'es2022',
				module: 'esnext',
				moduleResolution: 'bundler',
				strict: true,
				verbatimModuleSyntax: true,
				noEmit: true,
				types: []
			},
			include: ['src']
		})
	);
	for (const scenario of scenarios) writeFileSync(join(dir, 'src', `${scenario.name}.svelte`), scenario.app);
}

function checkExports(dir, manifest) {
	const entries = Object.entries(manifest.exports).map(([subpath, conditions]) => [
		subpath === '.' ? packageName : `${packageName}${subpath.slice(1)}`,
		conditions
	]);
	const script = `import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const entries = ${JSON.stringify(entries)};
const pkg = realpathSync('node_modules/${packageName}');
const importer = resolve('src/main.ts');
for (const [name, conditions] of entries) {
	const runtime = fileURLToPath(import.meta.resolve(name));
	assert.equal(realpathSync(runtime), resolve(pkg, conditions.svelte), name + ' svelte resolution');
	const types = ts.resolveModuleName(name, importer, {
		module: ts.ModuleKind.ESNext,
		moduleResolution: ts.ModuleResolutionKind.Bundler,
		customConditions: ['svelte']
	}, ts.sys).resolvedModule?.resolvedFileName;
	assert.ok(types, name + ' types resolution');
	assert.equal(realpathSync(types), resolve(pkg, conditions.types), name + ' types resolution');
}
`;
	writeFileSync(join(dir, 'resolve-exports.mjs'), script);
	run(process.execPath, ['--conditions=svelte', 'resolve-exports.mjs'], dir);
}

function bundledChunks(dir) {
	const dist = join(dir, 'dist');
	const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));
	const entry = manifest['index.html'];
	assert.ok(entry?.isEntry, 'no entry chunk in Vite manifest');

	const eager = new Set();
	const pending = ['index.html'];
	while (pending.length > 0) {
		const name = pending.pop();
		if (eager.has(name)) continue;
		eager.add(name);
		pending.push(...(manifest[name].imports ?? []));
	}
	return Object.entries(manifest)
		.filter(([, chunk]) => chunk.file.endsWith('.js'))
		.map(([key, chunk]) => {
			const file = join(dist, chunk.file);
			const data = readFileSync(file);
			const marker = `${packageName}/dist/`;
			const sources = JSON.parse(readFileSync(`${file}.map`, 'utf8')).sources;
			const modules = sources.filter((source) => source.includes(marker)).map((source) => source.split(marker).at(-1));
			return { ...chunk, key, entry: key === 'index.html', eager: eager.has(key), modules, raw: data.length, gzip: gzipSync(data).length };
		});
}

const DUPLICATE_ID_GUARD = 'duplicate item id';

function bundleText(dir) {
	const assets = join(dir, 'dist', 'assets');
	return readdirSync(assets).filter((file) => file.endsWith('.js')).map((file) => readFileSync(join(assets, file), 'utf8')).join('\n');
}

function checkStyles(dir, scenario, chunks) {
	const dist = join(dir, 'dist');
	const eagerAssets = new Set(chunks.filter((chunk) => chunk.eager).flatMap((chunk) => chunk.css ?? []));
	const eagerCss = [...eagerAssets].map((file) => readFileSync(join(dist, file), 'utf8')).join('\n');
	for (const rule of scenario.css.required) {
		assert.ok(rule.test(eagerCss), `${scenario.name}: initial CSS lacks ${rule}`);
	}
	if (!scenario.css.forbidden) return;
	const emittedCss = readdirSync(dist, { recursive: true })
		.filter((file) => file.endsWith('.css'))
		.map((file) => readFileSync(join(dist, file), 'utf8')).join('\n');
	for (const rule of scenario.css.forbidden) {
		assert.ok(!rule.test(emittedCss), `${scenario.name}: emitted CSS includes ${rule}`);
	}
}

function checkScenario(dir, scenario) {
	writeFileSync(join(dir, 'src', 'main.ts'), `import { mount } from 'svelte';\nimport App from './${scenario.name}.svelte';\nmount(App, { target: document.getElementById('app')! });\n`);
	run('pnpm', ['exec', 'vite', 'build', '--logLevel', 'warn'], dir);
	assert.ok(!bundleText(dir).includes(DUPLICATE_ID_GUARD), `${scenario.name}: production bundle keeps the duplicate-id check`);
	const chunks = bundledChunks(dir);
	const modules = [...new Set(chunks.flatMap((chunk) => chunk.modules))].sort();
	assert.deepEqual(modules.filter((module) => LAB_ONLY.test(module)), [], `${scenario.name}: bundle reaches lab or app-only modules`);
	const eager = new Set(chunks.filter((chunk) => chunk.eager).flatMap((chunk) => chunk.modules));
	if (scenario.lazy) assert.ok(eager.has('slideshow/Slideshow.svelte'), `${scenario.name}: initial JS lacks the container`);
	for (const module of scenario.lazy ?? []) {
		assert.ok(!eager.has(module), `${scenario.name}: ${module} is in initial JS`);
		assert.ok(chunks.some((chunk) => chunk.isDynamicEntry && chunk.modules.includes(module)), `${scenario.name}: ${module} has no dynamic entry`);
	}
	for (const required of scenario.required) assert.ok(modules.includes(required), `${scenario.name}: bundle lacks ${required}`);
	const extra = modules.filter((module) => !scenario.allowed.test(module));
	assert.deepEqual(extra, [], `${scenario.name}: bundle includes modules outside its entry`);
	if (scenario.css) checkStyles(dir, scenario, chunks);
	const entry = chunks.find((chunk) => chunk.entry);
	assert.ok(entry, `${scenario.name}: entry chunk has no source map`);
	return { entry, modules: modules.length, lazy: chunks.filter((chunk) => !chunk.eager) };
}

function checkServer(dir) {
	writeFileSync(join(dir, 'src', 'server.ts'), `import { render } from 'svelte/server';
import App from './container.svelte';
import ColumnFlowApp from './column-flow.svelte';
import assert from 'node:assert/strict';

const { body } = render(App);
assert.match(body, /aria-roledescription="slideshow"/);
assert.match(body, /Photo 1 of 2/);
assert.match(render(ColumnFlowApp).body, /aria-setsize="120"/);
`);
	run('pnpm', ['exec', 'vite', 'build', '--ssr', 'src/server.ts', '--outDir', 'server-dist', '--logLevel', 'warn'], dir);
	run(process.execPath, ['server-dist/server.js'], dir);
}

function checkDevGuard(dir) {
	const scenario = scenarios.find(({ name }) => name === 'controls');
	writeFileSync(join(dir, 'src', 'main.ts'), `import { mount } from 'svelte';\nimport App from './${scenario.name}.svelte';\nmount(App, { target: document.getElementById('app')! });\n`);
	execFileSync('pnpm', ['exec', 'vite', 'build', '--mode', 'development', '--logLevel', 'warn'], {
		cwd: dir,
		env: { ...process.env, NODE_ENV: 'development' },
		stdio: 'inherit'
	});
	assert.ok(bundleText(dir).includes(DUPLICATE_ID_GUARD), 'development bundle lacks the duplicate-id check');
}

const size = (chunk) => `${chunk.raw}/${chunk.gzip}`;
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(toolchains);
for (const name of names) assert.ok(Object.hasOwn(toolchains, name), `unknown toolchain "${name}"; use ${Object.keys(toolchains).join(' or ')}`);

const packDir = mkdtempSync(join(tmpdir(), 'svelte-bits-pack-'));
try {
	const tarball = pack(packDir);
	const { pkg, reachable, count } = await inspectTarball(tarball);
	const commit = run('git', ['rev-parse', '--short', 'HEAD'], repo).trim();
	console.log(`${pkg.name}@${pkg.version} (${commit}): publint clean; ${count} packed files, ${reachable} reachable entry and private modules`);
	const results = [];
	for (const name of names) {
		const dir = mkdtempSync(join(tmpdir(), `svelte-bits-${name}-`));
		try {
			writeConsumer(dir, tarball, toolchains[name]);
			run('pnpm', ['install', '--ignore-workspace', '--config.strict-peer-dependencies=true', '--config.auto-install-peers=false'], dir);
			const svelte = JSON.parse(readFileSync(join(dir, 'node_modules', 'svelte', 'package.json'), 'utf8')).version;
			const version = `${name} ${svelte}`;
			checkExports(dir, pkg);
			run('pnpm', ['exec', 'svelte-check', '--tsconfig', './tsconfig.json', '--fail-on-warnings'], dir);
			for (const scenario of scenarios) {
				const { entry, modules, lazy } = checkScenario(dir, scenario);
				results.push([version, scenario.name, 'pass', modules, size(entry), lazy.length]);
				if (scenario.name === 'container') {
					console.log(`${version} container chunks (raw/gzip B): ${lazy.map((chunk) => `${chunk.name ?? chunk.file} ${size(chunk)}`).join(', ')}`);
				}
			}
			checkServer(dir);
			results.push([version, 'exports, types, SSR render', 'pass', '', '', '']);
			checkDevGuard(dir);
			results.push([version, 'duplicate-id check: absent in production, present in development', 'pass', '', '', '']);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	}
	console.log('\n| Svelte | Check | Result | Modules | Entry JS B (raw/gzip) | Lazy chunks |');
	console.log('|-|-|-|-|-|-|');
	for (const row of results) console.log(`| ${row.join(' | ')} |`);
} finally {
	rmSync(packDir, { recursive: true, force: true });
}
