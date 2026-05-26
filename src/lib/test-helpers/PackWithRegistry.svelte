<script lang="ts">
	import { createFloes } from '../registry.svelte.js';
	import Pack from '../Pack.svelte';
	import { createRawSnippet, type Snippet } from 'svelte';

	let { id = 'main', position = 'top-right' }: { id?: string; position?: string } = $props();
	const registry = createFloes();
	registry.push(
		id,
		'dyn',
		createRawSnippet(() => ({ render: () => `<div>dynamic</div>` })) as Snippet
	);

	const staticChild = createRawSnippet(() => ({ render: () => `<div>static</div>` }));
</script>

<Pack {id} position={position as 'top-right'} children={staticChild as Snippet} />
