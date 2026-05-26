import type { Snippet } from 'svelte';

export const PACK_POSITIONS = [
	'top-right',
	'bottom-right',
	'bottom-center',
	'top-left',
	'bottom-left'
] as const;
export type PackPosition = (typeof PACK_POSITIONS)[number];

export type FloeExpand = 'single' | 'multi';

export interface DynamicFloe {
	id: string;
	snippet: Snippet;
}
