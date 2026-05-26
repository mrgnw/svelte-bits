<script lang="ts">
	import { setFloeController, FloeController } from '../controller.svelte.js';
	import FloeItem from '../FloeItem.svelte';
	import { createRawSnippet, type Snippet } from 'svelte';

	let { expand = 'single', ...itemProps }: Record<string, unknown> = $props();
	setFloeController(new FloeController(expand as 'single' | 'multi'));

	const body = createRawSnippet(() => ({ render: () => `<p>sub</p>` }));
</script>

<FloeItem {...itemProps} subsection={body as Snippet} />
