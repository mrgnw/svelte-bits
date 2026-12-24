<script lang="ts">
	import { ColumnFlow, type ColumnFlowMotion } from '#lib/column-flow/index.ts';

	let {
		count = 40,
		width = 600,
		height = 216,
		gutter,
		motion,
		onpick = () => {},
		onrowmount = () => {},
	}: {
		count?: number;
		width?: number;
		height?: number;
		gutter?: string;
		motion?: ColumnFlowMotion;
		onpick?: (id: number) => void;
		onrowmount?: (id: number) => void;
	} = $props();

	const people = $derived(Array.from({ length: count }, (_, n) => ({ id: n, name: `Person ${n + 1}` })));
</script>

<div style:width="{width}px" style:height="{height}px" style:--column-flow-gutter={gutter}>
	<ColumnFlow items={people} label="People" {motion}>
		{#snippet item(person)}
			<span id="row-{person.id}" {@attach () => onrowmount(person.id)}>
				<a
					href="#person-{person.id}"
					onclick={(event) => {
						event.preventDefault();
						onpick(person.id);
					}}>{person.name}</a
				>
				<input type="radio" name="pick" aria-label="Pick {person.name}" />
				<input type="text" aria-label="Note for {person.name}" size="4" />
			</span>
		{/snippet}
	</ColumnFlow>
</div>
