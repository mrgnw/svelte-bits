<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes, HTMLAnchorAttributes } from 'svelte/elements';

	type Props = {
		active?: boolean;
		compact?: boolean;
		disabled?: boolean;
		loading?: boolean;
		badge?: string | number;
		href?: string;
		class?: string;
		children: Snippet;
	} & Omit<HTMLButtonAttributes & HTMLAnchorAttributes, 'class'>;

	let {
		active = false,
		compact = false,
		disabled = false,
		loading = false,
		badge,
		href,
		class: className = '',
		children,
		...rest
	}: Props = $props();
</script>

{#if href}
	<a
		{href}
		class="floe-pill {className}"
		class:active
		class:compact
		aria-disabled={disabled || loading || undefined}
		aria-busy={loading || undefined}
		tabindex={disabled || loading ? -1 : undefined}
		{...rest}
		onclick={(e) => {
			if (disabled || loading) e.preventDefault();
		}}
	>
		{@render children()}
		{#if badge !== undefined}<span class="floe-pill__badge">{badge}</span>{/if}
	</a>
{:else}
	<button
		type="button"
		class="floe-pill {className}"
		class:active
		class:compact
		disabled={disabled || loading}
		aria-busy={loading || undefined}
		{...rest}
	>
		{#if loading}<span class="floe-pill__spinner" aria-hidden="true"></span>{/if}
		{@render children()}
		{#if badge !== undefined}<span class="floe-pill__badge">{badge}</span>{/if}
	</button>
{/if}

<style>
	.floe-pill {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		height: 2.25rem;
		min-width: 2.25rem;
		padding-inline: 0.75rem;
		font-size: 0.875rem;
		font-family: inherit;
		color: var(--floe-fg);
		background: var(--floe-bg);
		border: 1px solid var(--floe-border);
		border-radius: var(--floe-radius-pill);
		box-shadow: var(--floe-shadow);
		backdrop-filter: blur(8px);
		white-space: nowrap;
		cursor: pointer;
		text-decoration: none;
		transition:
			color 0.15s,
			background 0.15s,
			border-color 0.15s,
			scale 0.1s;
		-webkit-tap-highlight-color: transparent;
	}
	.floe-pill:hover {
		color: var(--floe-primary);
		border-color: var(--floe-primary);
	}
	.floe-pill.active {
		color: var(--floe-primary-fg);
		background: var(--floe-primary);
		border-color: var(--floe-primary);
	}
	.floe-pill:active {
		scale: 0.97;
	}
	.floe-pill:disabled,
	.floe-pill[aria-disabled='true'] {
		opacity: 0.55;
		cursor: default;
	}
	.floe-pill.compact {
		padding-inline: 0.5rem;
		aspect-ratio: 1;
	}
	.floe-pill__badge {
		font-size: 0.7rem;
		line-height: 1;
		padding: 0.1rem 0.35rem;
		border-radius: 9999px;
		background: var(--floe-primary);
		color: var(--floe-primary-fg);
	}
	.floe-pill.active .floe-pill__badge {
		background: var(--floe-bg);
		color: var(--floe-fg);
	}
	.floe-pill__spinner {
		width: 0.8rem;
		height: 0.8rem;
		border: 2px solid currentColor;
		border-top-color: transparent;
		border-radius: 9999px;
		animation: floe-spin 0.7s linear infinite;
	}
	@keyframes floe-spin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.floe-pill {
			transition: none;
		}
		.floe-pill:active {
			scale: 1;
		}
		.floe-pill__spinner {
			animation-duration: 1.5s;
		}
	}
	/* Glass relies on translucency + color, both dropped in forced-colors mode.
	   Keep the active pill distinguishable with a system-honored outline. */
	@media (forced-colors: active) {
		.floe-pill.active {
			outline: 2px solid SelectedItem;
			outline-offset: -2px;
		}
	}
</style>
