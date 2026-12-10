<script lang="ts">
	import GridDemo from '../demos/GridDemo.svelte';

	let { data } = $props();
</script>

<GridDemo source={data.source} />
