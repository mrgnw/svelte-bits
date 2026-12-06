import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const repo = join(import.meta.dirname, '..');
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

const designModules = (files, internals = []) =>
	new RegExp(
		`^slideshow/(types\\.js|designs/(index\\.js|${files.join('|')})|internal/(SlideshowImage\\.svelte|(geometry|image|items|layout|photo|ring${internals.map((name) => `|${name}`).join('')})\\.js))$`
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
		allowed: designModules(['GridSlideshow\\.svelte', 'grid-layout\\.js']),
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
		allowed: designModules(['MotionSlideshow\\.svelte', 'motion-layout\\.js']),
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
		allowed: /^slideshow\/(types\.js|designs\/.*|internal\/(SlideshowImage\.svelte|(geometry|image|items|layout|photo|ring|fade|swipe)\.js))$/,
		required: DESIGN_FILES
	},
	{
		name: 'container',
		app: `<script lang="ts">
	import { Slideshow, type SlideshowItem } from '@mrgnw/svelte-bits/slideshow';

	${ITEMS}
</script>

${STAGE}
	<Slideshow {items} keys="stage" />
</div>
`,
		allowed: /^slideshow\//,
		required: ['slideshow/Slideshow.svelte', 'slideshow/internal/load-design.js', 'slideshow/GalleryControls.svelte', ...DESIGN_FILES],
		lazy: DESIGN_FILES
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

const LAB_ONLY = /Filmstrip|Shards|(^|\/)(lab|experiments)\//;

function run(cmd, args, cwd) {
	execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

function pack(dir) {
	run('pnpm', ['pack', '--pack-destination', dir], repo);
	const tarball = readdirSync(dir).find((file) => file.endsWith('.tgz'));
	assert.ok(tarball, 'pnpm pack produced no tarball');
	return join(dir, tarball);
}

function inspectTarball(tarball) {
	const files = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' }).trim().split('\n');
	const leaked = files.filter((file) => /\.(spec|test|check)\.|\/(tests|fixtures|captures|routes)\/|__snapshots__/.test(file));
	assert.deepEqual(leaked, [], 'tarball contains test, fixture or app files');
	assert.deepEqual(files.filter((file) => LAB_ONLY.test(file.replace(/^package\//, ''))), [], 'tarball contains Filmstrip, Shards or lab-only files');
	for (const entry of ['slideshow/index.js', 'slideshow/index.d.ts', 'slideshow/designs/index.js', 'slideshow/designs/index.d.ts']) {
		assert.ok(files.includes(`package/dist/${entry}`), `tarball lacks dist/${entry}`);
	}
	const manifest = JSON.parse(execFileSync('tar', ['-xzOf', tarball, 'package/package.json'], { encoding: 'utf8' }));
	assert.equal(manifest.dependencies, undefined, 'package declares runtime dependencies');
	assert.equal(manifest.peerDependencies.svelte, '^5.29.0');
}

function writeConsumer(dir, tarball, toolchain, scenario) {
	mkdirSync(join(dir, 'src'), { recursive: true });
	const pkg = {
		name: 'svelte-bits-consumer',
		private: true,
		type: 'module',
		devDependencies: { ...toolchain, '@mrgnw/svelte-bits': `file:${tarball}` }
	};
	writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, '\t'));
	writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="app"></div><script type="module" src="/src/main.ts"></script>');
	writeFileSync(
		join(dir, 'vite.config.js'),
		`import { svelte } from '@sveltejs/vite-plugin-svelte';\nexport default { plugins: [svelte()], build: { sourcemap: true } };\n`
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
	writeFileSync(join(dir, 'src', 'main.ts'), `import { mount } from 'svelte';\nimport App from './App.svelte';\nmount(App, { target: document.getElementById('app')! });\n`);
	writeFileSync(join(dir, 'src', 'App.svelte'), scenario.app);
}

function bundledChunks(dir) {
	const assets = join(dir, 'dist', 'assets');
	const marker = '@mrgnw/svelte-bits/dist/';
	const entry = readFileSync(join(dir, 'dist', 'index.html'), 'utf8').match(/assets\/([^"]+\.js)/)?.[1];
	assert.ok(entry, 'no entry chunk in index.html');
	return readdirSync(assets)
		.filter((name) => name.endsWith('.js.map'))
		.map((file) => {
			const modules = [];
			for (const source of JSON.parse(readFileSync(join(assets, file), 'utf8')).sources) {
				const at = source.lastIndexOf(marker);
				if (at >= 0) modules.push(source.slice(at + marker.length));
			}
			return { entry: file === `${entry}.map`, modules };
		});
}

function checkScenario(name, tarball, toolchain, scenario) {
	const dir = mkdtempSync(join(tmpdir(), `svelte-bits-${name}-${scenario.name}-`));
	writeConsumer(dir, tarball, toolchain, scenario);
	run('pnpm', ['install', '--ignore-workspace', '--config.strict-peer-dependencies=true', '--config.auto-install-peers=false'], dir);
	const svelte = JSON.parse(readFileSync(join(dir, 'node_modules', 'svelte', 'package.json'), 'utf8')).version;
	run('pnpm', ['exec', 'svelte-check', '--tsconfig', './tsconfig.json', '--fail-on-warnings'], dir);
	run('pnpm', ['exec', 'vite', 'build', '--logLevel', 'warn'], dir);
	const chunks = bundledChunks(dir);
	const modules = [...new Set(chunks.flatMap((chunk) => chunk.modules))].sort();
	assert.deepEqual(modules.filter((module) => LAB_ONLY.test(module)), [], `${scenario.name}: bundle reaches Filmstrip, Shards or lab-only modules`);
	const eager = new Set(chunks.filter((chunk) => chunk.entry).flatMap((chunk) => chunk.modules));
	if (scenario.lazy) assert.ok(eager.has('slideshow/Slideshow.svelte'), `${scenario.name}: the entry chunk lacks the container`);
	for (const module of scenario.lazy ?? []) assert.ok(!eager.has(module), `${scenario.name}: ${module} is in the entry chunk, not lazy`);
	for (const required of scenario.required) assert.ok(modules.includes(required), `${scenario.name}: bundle lacks ${required}`);
	const extra = modules.filter((module) => !scenario.allowed.test(module));
	assert.deepEqual(extra, [], `${scenario.name}: bundle includes modules outside its entry`);
	rmSync(dir, { recursive: true, force: true });
	const lazy = scenario.lazy ? `, ${chunks.filter((chunk) => !chunk.entry).length} lazy chunks` : '';
	console.log(`ok ${name} (svelte ${svelte}) ${scenario.name}: ${modules.length} package modules bundled${lazy}`);
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(toolchains);
for (const name of names) assert.ok(toolchains[name], `unknown toolchain "${name}"; use ${Object.keys(toolchains).join(' or ')}`);

const packDir = mkdtempSync(join(tmpdir(), 'svelte-bits-pack-'));
try {
	const tarball = pack(packDir);
	inspectTarball(tarball);
	for (const name of names) for (const scenario of scenarios) checkScenario(name, tarball, toolchains[name], scenario);
} finally {
	rmSync(packDir, { recursive: true, force: true });
}
