<script lang="ts">
	import Source from '../Source.svelte';
	import type { PageProps } from './$types';
	import { CONTROL_PAGES, DESIGN_PAGES, thumbOf, type DemoPage } from './demo';
	import './demos/demo.css';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Slideshow</title>
	<meta name="description" content="A Svelte 5 slideshow with seven designs, a gallery controller and a design controller. One demo page per design and per control." />
</svelte:head>

<header class="hero">
	<p class="eyebrow">Svelte 5 components</p>
	<h1>Slideshow</h1>
	<p class="lede">
		One container, seven designs. A gallery controller owns the photos and playback; a design controller owns which
		design shows. Each design also works on its own, and each one has its own page below.
	</p>
	<pre class="install"><code>pnpm add @mrgnw/svelte-bits</code></pre>
</header>

{#snippet cards(pages: readonly DemoPage[])}
	<ul class="cards">
		{#each pages as page (page.slug)}
			{@const photo = thumbOf(page)}
			<li>
				<a href="/slideshow/{page.slug}">
					<img src={photo.src} alt="" width={photo.width} height={photo.height} loading="lazy" decoding="async" style:object-position="{photo.focus?.[0] ?? 50}% {photo.focus?.[1] ?? 50}%" />
					<span class="name">{page.name}</span>
					<span class="summary">{page.summary}</span>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="demo-section" aria-labelledby="designs-title">
	<h2 id="designs-title">Designs</h2>
	<p>Each design standing alone, with its props and the code to copy.</p>
	{@render cards(DESIGN_PAGES)}
</section>

<section class="demo-section" aria-labelledby="controls-title">
	<h2 id="controls-title">Controls and container</h2>
	<p>The design selector, the gallery controls, and the container that combines them.</p>
	{@render cards(CONTROL_PAGES)}
</section>

<section class="demo-section" aria-labelledby="guide-title">
	<h2 id="guide-title">Guide</h2>
	<p>
		Use <code>Slideshow</code> with <code>items</code> when the stage can own playback and selection. Share a gallery
		controller and a design controller when your own UI needs the same state. To show the container's controls, press a
		key with the stage focused, move the pointer near its bottom edge, or tap the menu button on a touch screen.
	</p>
	<h3>Plain</h3>
	<Source source={data.plain} />
	<h3>External controllers</h3>
	<Source source={data.external} />
	<p><a href="https://github.com/mrgnw/svelte-bits/blob/main/docs/slideshow.md">Read the full slideshow guide</a>.</p>
</section>

<style>
	.install {
		justify-self: start;
		max-width: 100%;
		margin: 0;
		padding: 0.5rem 0.875rem;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		background: var(--code-bg);
		overflow-x: auto;
		font: 0.875rem/1.5 var(--mono);
	}

	h3 {
		margin: 0.5rem 0 -0.5rem;
		font: 600 1.25rem/1.2 var(--display);
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.cards a {
		display: grid;
		gap: 0.25rem;
		height: 100%;
		box-sizing: border-box;
		padding: 0 0 1rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--surface);
		box-shadow: var(--shadow);
		overflow: clip;
		color: var(--ink);
		text-decoration: none;
		transition: box-shadow 0.15s, transform 0.15s;
	}

	.cards a:hover {
		box-shadow: var(--shadow-lift);
		transform: translateY(-1px);
	}

	.cards a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.cards img {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		margin-bottom: 0.5rem;
	}

	.name {
		padding-inline: 1rem;
		font: 600 1.25rem/1.2 var(--display);
	}

	.summary {
		padding-inline: 1rem;
		font-size: 0.9375rem;
		color: var(--muted);
	}

	@media (prefers-reduced-motion: reduce) {
		.cards a {
			transition: none;
		}
	}
</style>
