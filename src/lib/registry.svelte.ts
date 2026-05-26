import { getContext, hasContext, setContext, type Snippet } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import type { DynamicFloe } from './types.js';

export class FloesRegistry {
	#packs = new SvelteMap<string, SvelteMap<string, Snippet>>();

	push(packId: string, floeId: string, snippet: Snippet): void {
		let pack = this.#packs.get(packId);
		if (!pack) {
			pack = new SvelteMap();
			this.#packs.set(packId, pack);
		}
		pack.set(floeId, snippet);
	}

	remove(packId: string, floeId: string): void {
		this.#packs.get(packId)?.delete(floeId);
	}

	forPack(packId: string): DynamicFloe[] {
		const pack = this.#packs.get(packId);
		if (!pack) return [];
		return [...pack].map(([id, snippet]) => ({ id, snippet }));
	}
}

const FLOES_KEY = Symbol('floes');

export function createFloes(): FloesRegistry {
	const registry = new FloesRegistry();
	setContext(FLOES_KEY, registry);
	return registry;
}

export function useFloes(): FloesRegistry {
	if (!hasContext(FLOES_KEY)) {
		throw new Error('useFloes() called without a parent createFloes() — call createFloes() in your root layout.');
	}
	return getContext<FloesRegistry>(FLOES_KEY);
}

export function getFloesOptional(): FloesRegistry | undefined {
	return hasContext(FLOES_KEY) ? getContext<FloesRegistry>(FLOES_KEY) : undefined;
}
