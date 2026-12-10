<script lang="ts">
	import DeckDemo from '../demos/DeckDemo.svelte';

	let { data } = $props();
</script>

<DeckDemo source={data.source} />
