import { createContext, type Snippet } from 'svelte';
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

const [getFloes, setFloes] = createContext<FloesRegistry>();

export function createFloes(): FloesRegistry {
	const registry = new FloesRegistry();
	setFloes(registry);
	return registry;
}

export function useFloes(): FloesRegistry {
	const registry = getFloes();
	if (!registry) {
		throw new Error('useFloes() called without a parent createFloes() — call createFloes() in your root layout.');
	}
	return registry;
}

export function getFloesOptional(): FloesRegistry | undefined {
	return getFloes();
}
