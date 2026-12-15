<script lang="ts">
	import '$lib/tokens.css';
	import { createFloes, Pack, Floe, FloeItem } from '$lib/index.js';
	import { createRawSnippet } from 'svelte';

	createFloes();
	const sub = createRawSnippet(() => ({ render: () => `<p>Settings panel</p>` }));
</script>

<main style="min-height: 200vh; padding: 2rem;">
	<h1>Floes demo</h1>
	<p>Scroll — the packs stay fixed. Click pills to expand; expanding pushes neighbors.</p>
</main>

<Pack id="main" position="top-right" mobilePosition="bottom-center">
	<Floe expand="single">
		<FloeItem id="dash" label="Dashboards" href="/dash" expandable subsection={sub} />
		<FloeItem id="db" label="Databases" href="/db" expandable subsection={sub} />
	</Floe>
</Pack>

<Pack id="settings" position="bottom-right">
	<Floe expand="multi">
		<FloeItem id="opts" label="Options" expandable subsection={sub} />
	</Floe>
</Pack>
