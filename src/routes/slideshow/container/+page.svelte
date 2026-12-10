<script lang="ts">
	import ContainerDemo from '../demos/ContainerDemo.svelte';

	let { data } = $props();
</script>

<ContainerDemo source={data.external} />
