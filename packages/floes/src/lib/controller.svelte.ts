import { createContext } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import type { FloeExpand } from './types.js';

export class FloeController {
	#expand: FloeExpand;
	#open = new SvelteSet<string>();

	constructor(expand: FloeExpand = 'single') {
		this.#expand = expand;
	}

	isOpen(id: string): boolean {
		return this.#open.has(id);
	}

	toggle(id: string): void {
		if (this.#open.has(id)) {
			this.#open.delete(id);
			return;
		}
		if (this.#expand === 'single') this.#open.clear();
		this.#open.add(id);
	}

	closeAll(): void {
		this.#open.clear();
	}
}

export const [getFloeController, setFloeController] = createContext<FloeController>();
