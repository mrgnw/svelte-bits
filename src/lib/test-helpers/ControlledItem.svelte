<script lang="ts">
	import { setFloeController, FloeController } from '../controller.svelte.js';
	import FloeItem from '../FloeItem.svelte';
	import { createRawSnippet, type ComponentProps, type Snippet } from 'svelte';

	let {
		expand = 'single',
		...itemProps
	}: { expand?: 'single' | 'multi' } & ComponentProps<typeof FloeItem> = $props();
	setFloeController(new FloeController(expand));

	const body = createRawSnippet(() => ({ render: () => `<p>sub</p>` }));
</script>

<FloeItem {...itemProps} subsection={body as Snippet} />
