export function photoAttrs(i: number, main: boolean, verb = 'Show', { marked = true, shown = main } = {}) {
	return {
		'data-slideshow-photo': marked ? '' : undefined,
		'data-main': main || undefined,
		'aria-current': main ? ('true' as const) : undefined,
		'aria-label': shown ? `Photo ${i + 1}, shown` : `${verb} photo ${i + 1}`,
	}
}
