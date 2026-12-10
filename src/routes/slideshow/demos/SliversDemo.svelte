<script lang="ts">
	import type { Drift, ShardTransition } from '#lib/slideshow/designs/index.js';
	import type { Highlighted } from '../../snippet';
	import DesignDemo from './DesignDemo.svelte';

	let { source }: { source: Highlighted } = $props();

	const DRIFTS: readonly Drift[] = ['off', 'sync', 'random'];
	const TRANSITIONS: readonly ShardTransition[] = ['morph', 'shards', 'auto'];
	const SEEDS = [7, 42, 1999] as const;

	let drift: Drift = $state('sync');
	let transition: ShardTransition = $state('auto');
	let seed: number = $state(SEEDS[0]);
</script>

<DesignDemo design="slivers" load={() => import('#lib/slideshow/designs/SliversSlideshow.svelte')} {source} options={{ drift, transition, seed }}>
	{#snippet description()}
		<p class="lede">The main photo fills the stage and the next photos wait as strips along one edge. Strips expand as you hover or focus them; pick one to promote it.</p>
		<p class="hint">Slivers is the one design with extra props: drift rotates the strips, transition chooses how the swap looks, and seed fixes the arrangement. Try them above the stage.</p>
		<p class="hint">With reduced motion, drift and geometry motion stop and swaps use opacity.</p>
	{/snippet}

	{#snippet controls()}
		<fieldset class="switch">
			<legend>drift</legend>
			{#each DRIFTS as option (option)}
				<label><input type="radio" name="drift" value={option} bind:group={drift} />{option}</label>
			{/each}
		</fieldset>
		<fieldset class="switch">
			<legend>transition</legend>
			{#each TRANSITIONS as option (option)}
				<label><input type="radio" name="transition" value={option} bind:group={transition} />{option}</label>
			{/each}
		</fieldset>
		<fieldset class="switch">
			<legend>seed</legend>
			{#each SEEDS as option (option)}
				<label><input type="radio" name="seed" value={option} bind:group={seed} />{option}</label>
			{/each}
		</fieldset>
	{/snippet}

	{#snippet rows()}
		<tr><td><code>drift</code></td><td><code>Drift</code> / <code>'off'</code></td><td>Use <code>'sync'</code> for parallel rotation or <code>'random'</code> to rotate strips independently.</td></tr>
		<tr><td><code>seed</code></td><td><code>number</code> / random per instance</td><td>Set a repeatable starting arrangement and shard geometry.</td></tr>
		<tr><td><code>transition</code></td><td><code>ShardTransition</code> / <code>'morph'</code></td><td><code>'morph'</code> moves strips. <code>'shards'</code> breaks the previous photo into pieces. <code>'auto'</code> morphs on clicks and uses shards for other selections.</td></tr>
		<tr><td><code>shards</code></td><td><code>boolean</code> / <code>false</code></td><td>Start with random drift angles and assemble the strips from pieces.</td></tr>
	{/snippet}
</DesignDemo>

<style>
	.switch {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		float: left;
		margin-right: 0.5rem;
		font: 0.8125rem/1 var(--mono);
		color: var(--muted);
	}

	label {
		display: inline-flex;
		align-items: center;
		min-height: 2.25rem;
		padding: 0 0.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--page);
		font-size: 0.875rem;
		cursor: pointer;
	}

	label:has(:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent-ink);
		font-weight: 600;
	}

	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
</style>
