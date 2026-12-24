import { snippet } from '../snippet';

const usage = `<script lang="ts">
	import { ColumnFlow } from '@mrgnw/svelte-bits/column-flow';

	const people = Array.from({ length: 120 }, (_, n) => ({ id: n, name: \`Person \${n + 1}\` }));
</script>

<div style="height: 100dvh">
	<ColumnFlow items={people} label="People" motion="wrap">
		{#snippet item(person)}
			<a href="/people/{person.id}">{person.name}</a>
		{/snippet}
	</ColumnFlow>
</div>
`;

export function load() {
	return { usage: snippet(usage) };
}
