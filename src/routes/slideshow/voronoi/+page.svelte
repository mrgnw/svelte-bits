<script lang="ts">
	import VoronoiDemo from '../demos/VoronoiDemo.svelte';

	let { data } = $props();
</script>

<VoronoiDemo source={data.source} />
