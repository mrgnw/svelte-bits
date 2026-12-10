<script lang="ts">
	import CoverflowDemo from '../demos/CoverflowDemo.svelte';

	let { data } = $props();
</script>

<CoverflowDemo source={data.source} />
