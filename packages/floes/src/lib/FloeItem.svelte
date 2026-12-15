<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getFloeController } from './controller.svelte.js';
	import FloePill from './FloePill.svelte';
	import FloeSubsection from './FloeSubsection.svelte';

	type Props = {
		id: string;
		label?: string;
		href?: string;
		expandable?: boolean;
		loading?: boolean;
		disabled?: boolean;
		badge?: string | number;
		icon?: Snippet;
		subsection?: Snippet;
	};

	let {
		id,
		label,
		href,
		expandable = false,
		loading = false,
		disabled = false,
		badge,
		icon,
		subsection
	}: Props = $props();

	const controller = getFloeController();
	const panelId = $derived(`floe-${id}-panel`);
	const isSplit = $derived(!!href && expandable);
	const open = $derived(controller?.isOpen(id) ?? false);

	function toggle() {
		controller?.toggle(id);
	}
</script>

<div class="floe-item">
	{#if isSplit}
		<span class="floe-item__split">
			<FloePill {href} compact aria-label={`open ${label} page`}>
				{#if icon}{@render icon()}{:else}<span aria-hidden="true">↗</span>{/if}
			</FloePill>
			<FloePill
				active={open}
				{loading}
				{disabled}
				{badge}
				aria-expanded={open}
				aria-controls={panelId}
				onclick={toggle}
			>
				{#snippet children()}{label}{/snippet}
			</FloePill>
		</span>
	{:else if expandable}
		<FloePill
			active={open}
			{loading}
			{disabled}
			{badge}
			aria-expanded={open}
			aria-controls={panelId}
			onclick={toggle}
		>
			{#snippet children()}
				{#if icon}{@render icon()}{/if}{label}
			{/snippet}
		</FloePill>
	{:else}
		<FloePill {href} {loading} {disabled} {badge}>
			{#snippet children()}
				{#if icon}{@render icon()}{/if}{label}
			{/snippet}
		</FloePill>
	{/if}

	{#if expandable && open && subsection}
		<FloeSubsection id={panelId}>
			{@render subsection()}
		</FloeSubsection>
	{/if}
</div>

<style>
	.floe-item {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.25rem;
	}
	.floe-item__split {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		align-self: flex-end;
	}
</style>
