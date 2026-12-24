<script lang="ts">
	import { onMount } from 'svelte';
	import { COLUMN_FLOW_MOTIONS, ColumnFlow, type ColumnFlowMotion } from '#lib/column-flow/index.ts';
	import Source from '../Source.svelte';

	let { data } = $props();

	const FIRST = [
		'Ana', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jo', 'Kit', 'Lena', 'Milo',
		'Nia', 'Omar', 'Pia', 'Quinn', 'Rae', 'Sam', 'Tove', 'Uma', 'Vik', 'Wren', 'Xan', 'Yara', 'Zed',
	];
	const LAST = ['Acme', 'Birch', 'Cobalt', 'Dune', 'Ember', 'Fable', 'Glen', 'Harbor', 'Iris', 'Juniper'];

	function timeLabel(days: number) {
		if (days < 1) return 'today';
		if (days < 30) return `${days}d`;
		if (days < 365) return `${Math.round(days / 30)}mo`;
		return `${Math.round(days / 365)}y`;
	}

	const people = Array.from({ length: 120 }, (_, n) => {
		const first = FIRST[n % FIRST.length];
		const last = LAST[(n * 7 + 3) % LAST.length];
		const name = `${first} ${last}`;
		const hue = [...name].reduce((hash, char) => (hash * 31 + char.codePointAt(0)!) >>> 0, 0) % 360;
		return { id: `person-${n}`, name, initials: first[0] + last[0], hue, when: timeLabel(Math.floor((n * n) / 12)) };
	});

	type Row = (typeof people)[number] | { id: string; heading: string; count: number };

	const rows: Row[] = [
		{ id: 'reach-out', heading: 'Reach out', count: 4 },
		...people.slice(0, 4),
		{ id: 'everyone', heading: 'Everyone', count: people.length - 4 },
		...people.slice(4),
	];

	const propRows = [
		['items', 'required', 'Rows in order. Each has a unique id.'],
		['item', 'required', 'Snippet for one row’s content: the item and its index.'],
		['label', 'required', 'Accessible name of the group and the list.'],
		['motion', "'shrink'", "'move', 'wrap', 'shrink' or 'fade'. Can change at any time."],
		['labels', "'Previous items', 'Next items'", 'Names of the two page buttons: { previous, next }.'],
	];

	const variables = [
		['--column-flow-row', '56px', 'Least row height. Rows stretch to fill the height.'],
		['--column-flow-column', '260px', 'Least column width. Columns stretch to fill the width.'],
		['--column-flow-gutter', '24px', 'Space around the list and between columns.'],
		['--column-flow-paper', 'Canvas', 'Background behind a row while it wraps.'],
	];

	let motion = $state<ColumnFlowMotion>('shrink');

	onMount(() => {
		const requested = new URLSearchParams(location.search).get('motion');
		motion = COLUMN_FLOW_MOTIONS.find((known) => known === requested) ?? motion;
	});
</script>

<svelte:head>
	<title>ColumnFlow</title>
	<meta
		name="description"
		content="A Svelte 5 list that fills columns and flows each row into the previous column as it scrolls."
	/>
</svelte:head>

<header class="hero">
	<p class="eyebrow">Svelte 5 component</p>
	<h1>ColumnFlow</h1>
	<p class="lede">
		A long list in columns. Scrolling by one item moves every row up one cell, and the top row of each column goes to
		the bottom of the previous one.
	</p>
	<p class="hint">Scroll, drag, or focus the list and use the arrow and page keys.</p>
</header>

<section>
	<fieldset>
		<legend>Motion</legend>
		{#each COLUMN_FLOW_MOTIONS as option (option)}
			<label><input type="radio" name="motion" value={option} bind:group={motion} /> {option}</label>
		{/each}
	</fieldset>

	<div class="box">
		<ColumnFlow items={rows} label="People" {motion}>
			{#snippet item(row)}
				{#if 'heading' in row}
					<h2>{row.heading} <span>{row.count}</span></h2>
				{:else}
					<span class="person">
						<span class="avatar" style:--hue={row.hue} aria-hidden="true">{row.initials}</span>
						<a href="#{row.id}">{row.name}</a>
						<span class="when">{row.when}</span>
					</span>
				{/if}
			{/snippet}
		</ColumnFlow>
	</div>

	<Source source={data.usage} open />
</section>

<section>
	<h3>Props</h3>
	<div class="table">
		<table>
			<thead><tr><th>Prop</th><th>Default</th><th>Purpose</th></tr></thead>
			<tbody>
				{#each propRows as [name, fallback, purpose] (name)}
					<tr><td><code>{name}</code></td><td><code>{fallback}</code></td><td>{purpose}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

<section>
	<h3>Theming</h3>
	<p>Custom properties, all optional. The list needs a parent with a definite height.</p>
	<div class="table">
		<table>
			<thead><tr><th>Property</th><th>Default</th><th>Purpose</th></tr></thead>
			<tbody>
				{#each variables as [name, fallback, purpose] (name)}
					<tr><td><code>{name}</code></td><td><code>{fallback}</code></td><td>{purpose}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

<style>
	section {
		display: grid;
		gap: 1rem;
		min-width: 0;
	}

	section p {
		margin: 0;
	}

	h3 {
		margin: 0;
		font: 600 clamp(1.75rem, 4vw, 2.25rem) / 1.1 var(--display);
		letter-spacing: -0.02em;
	}

	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-bottom: 0.25rem;
		font-weight: 600;
	}

	label {
		cursor: pointer;
	}

	input {
		accent-color: var(--accent);
	}

	.box {
		--column-flow-column: 200px;
		--column-flow-paper: var(--surface);
		height: min(70dvh, 40rem);
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--stage);
		overflow: clip;
	}

	@media (width < 40rem) {
		.box {
			--column-flow-column: 140px;
		}
	}

	h2 {
		margin: 0;
		color: var(--accent-ink);
		font-size: 0.75rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;

		span {
			color: var(--muted);
			font-weight: 500;
		}
	}

	.person {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}

	.avatar {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: oklch(0.8 0.09 var(--hue));
		color: oklch(0.28 0.06 var(--hue));
		font-size: 0.75rem;
		font-weight: 600;
	}

	.person a {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		color: var(--ink);
		text-decoration: none;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.person a:hover {
		text-decoration: underline;
	}

	.when {
		flex: none;
		color: var(--muted);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}

	code {
		font: 0.875em var(--mono);
		color: var(--ink);
	}

	.table {
		overflow-x: auto;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--surface);
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9375rem;
	}

	th,
	td {
		padding: 0.625rem 1rem;
		text-align: left;
		vertical-align: top;
		color: var(--muted);
	}

	th {
		font-size: 0.75rem;
		text-transform: uppercase;
		border-bottom: 1px solid var(--line);
	}

	tr + tr td {
		border-top: 1px solid var(--line);
	}
</style>
