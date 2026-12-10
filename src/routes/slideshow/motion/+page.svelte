<script lang="ts">
	import MotionDemo from '../demos/MotionDemo.svelte';

	let { data } = $props();
</script>

<MotionDemo source={data.source} />
