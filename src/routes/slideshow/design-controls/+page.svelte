<script lang="ts">
	import DesignControlsDemo from '../demos/DesignControlsDemo.svelte';

	let { data } = $props();
</script>

<DesignControlsDemo source={data.source} />
