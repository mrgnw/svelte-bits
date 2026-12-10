import { to_html } from '@twinkleplop/core';
import { tokenize } from '@twinkleplop/svelte';

const highlight = tokenize();

export type Highlighted = { code: string; html: string };

export function snippet(source: string): Highlighted {
	const code = source.replaceAll("'#lib'", "'@mrgnw/svelte-bits'");
	return { code, html: to_html(code, highlight(code)) };
}
