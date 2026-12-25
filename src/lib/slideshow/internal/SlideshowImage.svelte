<script lang="ts">
	import type { SlideshowItem } from '../types.js'
	import { focusOf } from './geometry.js'

	let {
		item,
		sizes,
		eager = false,
		priority = 'auto',
		fit = 'cover',
		decorative = false,
		fallbackAlt = '',
	}: {
		item: SlideshowItem
		sizes: string
		eager?: boolean
		priority?: 'high' | 'low' | 'auto'
		fit?: 'cover' | 'contain'
		decorative?: boolean
		fallbackAlt?: string
	} = $props()

	let wasEager = false
	let loading: 'eager' | 'lazy' = $derived((wasEager ||= eager) ? 'eager' : 'lazy')
	let loaded = $state(false)
	let position = $derived(focusOf(item).map((percent) => `${percent}%`).join(' '))
</script>

<picture>
	{#each item.sources ?? [] as source, i (i)}
		<source type={source.type} {sizes} srcset={source.srcset} />
	{/each}
	<img
		{loading}
		{sizes}
		srcset={item.srcset}
		src={item.src}
		fetchpriority={priority}
		decoding="async"
		width={item.width}
		height={item.height}
		alt={decorative ? '' : (item.alt ?? fallbackAlt)}
		draggable="false"
		style:object-fit={fit}
		style:object-position={position}
		style:background-image={loaded ? undefined : item.placeholder}
		onload={() => (loaded = true)}
	/>
</picture>

<style>
	picture {
		display: contents;
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		background-size: cover;
		background-position: center;
		user-select: none;
	}
</style>
