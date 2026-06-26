<script lang="ts">
	import '$lib/tokens.css';
	import { createRawSnippet } from 'svelte';
	import FloePill from '$lib/FloePill.svelte';
	import FloeSubsection from '$lib/FloeSubsection.svelte';

	const go = createRawSnippet(() => ({ render: () => `<span>Dashboards</span>` }));
	const short = createRawSnippet(() => ({ render: () => `<span>Options</span>` }));
	const arrow = createRawSnippet(() => ({ render: () => `<span aria-hidden="true">↗</span>` }));
	const panel = createRawSnippet(() => ({
		render: () => `<a href="#sales">Sales</a><a href="#ops">Ops</a>`
	}));

	const themes = [
		{ key: 'light', label: 'Light' },
		{ key: 'dark', label: 'Dark' }
	] as const;
</script>

<svelte:head><title>floes · showcase</title></svelte:head>

<main>
	<header>
		<h1>floes — component states</h1>
		<p>
			The pill primitive across every affordance and state, in both themes.
			For a live, clickable version see <a href="/demo.html">/demo.html</a>.
		</p>
	</header>

	<div class="grid">
		{#each themes as theme (theme.key)}
			<section class="lane" class:dark={theme.key === 'dark'}>
				<h2>{theme.label}</h2>

				<div class="row">
					<span class="cap">Navigate</span>
					<FloePill href="#x" children={go} />
				</div>

				<div class="row">
					<span class="cap">Toggle · idle</span>
					<FloePill children={short} />
				</div>

				<div class="row">
					<span class="cap">Toggle · active</span>
					<FloePill active children={short} />
				</div>

				<div class="row">
					<span class="cap">Badge</span>
					<FloePill badge={5} children={go} />
				</div>

				<div class="row">
					<span class="cap">Badge · active</span>
					<FloePill active badge={5} children={go} />
				</div>

				<div class="row">
					<span class="cap">Loading</span>
					<FloePill loading children={short} />
				</div>

				<div class="row">
					<span class="cap">Disabled</span>
					<FloePill disabled children={short} />
				</div>

				<div class="row">
					<span class="cap">Split</span>
					<span class="split">
						<FloePill href="#x" compact children={arrow} />
						<FloePill active children={go} />
					</span>
				</div>

				<div class="row col">
					<span class="cap">Expanded subsection</span>
					<div class="floe-mock">
						<FloePill active children={go} />
						<FloeSubsection>{@render panel()}</FloeSubsection>
					</div>
				</div>
			</section>
		{/each}
	</div>
</main>

<style>
	main {
		font-family:
			system-ui,
			-apple-system,
			sans-serif;
		max-width: 56rem;
		margin: 0 auto;
		padding: 2.5rem 1.5rem 4rem;
		color: #1f2430;
	}
	header {
		margin-bottom: 2rem;
	}
	h1 {
		font-size: 1.5rem;
		margin: 0 0 0.25rem;
		letter-spacing: -0.02em;
	}
	header p {
		margin: 0;
		color: #6b7280;
		font-size: 0.9rem;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.25rem;
	}
	.lane {
		border-radius: 1.25rem;
		padding: 1.5rem 1.25rem;
		background: #f6f7f9;
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}
	.lane.dark {
		background: #0c0d10;
		color: #e5e5e5;
	}
	.lane h2 {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		margin: 0 0 0.25rem;
		color: inherit;
		opacity: 0.6;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.row.col {
		flex-direction: column;
		align-items: stretch;
	}
	.cap {
		font-size: 0.78rem;
		opacity: 0.65;
	}
	.split {
		display: inline-flex;
		gap: 0.25rem;
	}
	.floe-mock {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.25rem;
		width: 12rem;
		align-self: flex-end;
	}
	.floe-mock :global(.floe-subsection a) {
		display: block;
		color: inherit;
		text-decoration: none;
		padding: 0.25rem 0;
		font-size: 0.85rem;
	}
</style>
