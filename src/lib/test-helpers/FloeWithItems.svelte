<script lang="ts">
	import Floe from '../Floe.svelte';
	import FloeItem from '../FloeItem.svelte';
	import { createRawSnippet } from 'svelte';
	import type { FloeExpand } from '../types.js';

	let { expand = 'single' as FloeExpand } = $props();

	const panelA = createRawSnippet(() => ({ render: () => `<p>panel-a</p>` }));
	const panelB = createRawSnippet(() => ({ render: () => `<p>panel-b</p>` }));
</script>

<Floe {expand}>
	<FloeItem id="a" label="Alpha" expandable subsection={panelA} />
	<FloeItem id="b" label="Beta" expandable subsection={panelB} />
</Floe>
