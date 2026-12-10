<script lang="ts">
	import GalleryControlsDemo from '../demos/GalleryControlsDemo.svelte';

	let { data } = $props();
</script>

<GalleryControlsDemo source={data.source} />
