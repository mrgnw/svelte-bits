<script lang="ts">
	import GalleryDemo from '../demos/GalleryDemo.svelte';

	let { data } = $props();
</script>

<GalleryDemo source={data.source} />
