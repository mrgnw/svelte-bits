<script lang="ts">
	import SliversDemo from '../demos/SliversDemo.svelte';

	let { data } = $props();
</script>

<SliversDemo source={data.source} />
