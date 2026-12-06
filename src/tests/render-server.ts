import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';


export interface RenderPage {
	props: Record<string, unknown>;
	ssr?: boolean;
}

const page: Plugin = {
	name: 'slideshow-render-page',
	configureServer(dev) {
		dev.middlewares.use('/render', async (req, res) => {
			const query = new URL(req.url ?? '', 'http://localhost').searchParams;
			const props = JSON.parse(Buffer.from(query.get('p') ?? '', 'base64url').toString('utf-8'));
			const ssr = query.get('ssr') === '1';
			const fixture = `/src/tests/${props.view === 'container' ? 'Container' : 'Design'}Fixture.svelte`;
			let head = '';
			let body = '';
			if (ssr) {
				const [{ render }, { default: Fixture }] = await Promise.all([dev.ssrLoadModule('svelte/server'), dev.ssrLoadModule(fixture)]);
				({ head, body } = render(Fixture, { props }));
			}
			const json = JSON.stringify(props).replace(/</g, '\\u003c');
			const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>slideshow</title><link rel="icon" href="data:,">
<style>html,body{margin:0;background:#000}main{padding:56px 16px 16px}</style>${head}</head>
<body><main id="app">${body}</main>
<script>
window.__props = ${json};
window.__announced = [];
new MutationObserver((records) => {
	const touched = new Set(records.map((r) => (r.target.nodeType === 1 ? r.target : r.target.parentElement)?.closest('[aria-live]')).filter(Boolean));
	for (const live of touched) window.__announced.push(live.textContent);
}).observe(document.getElementById('app'), { subtree: true, childList: true, characterData: true });
</script>
<script type="module">import { ${ssr ? 'hydrate' : 'mount'} as start } from 'svelte'; import Fixture from '${fixture}'; start(Fixture, { target: document.getElementById('app'), props: window.__props }); window.__started = true;</script>
</body></html>`;
			res.setHeader('content-type', 'text/html');
			res.end(await dev.transformIndexHtml(req.originalUrl ?? '/render', html));
		});
	},
};

export async function startRenderServer(): Promise<{ server: ViteDevServer; url: (page: RenderPage) => string }> {
	const server = await createServer({
		configFile: false,
		root: process.cwd(),
		logLevel: 'silent',
		plugins: [svelte({ emitCss: false, compilerOptions: { css: 'injected', runes: true } }), page],
		server: { port: 0, strictPort: false, host: 'localhost' },
	});
	await server.listen();
	const base = server.resolvedUrls!.local[0];
	return {
		server,
		url: ({ props, ssr = true }) => new URL(`render?ssr=${ssr ? 1 : 0}&p=${Buffer.from(JSON.stringify(props)).toString('base64url')}`, base).href,
	};
}
