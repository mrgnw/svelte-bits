// Writes the deterministic synthetic photos the slideshow visual tests use.
//   node scripts/slideshow-fixtures.mjs              -> src/tests/fixtures/slideshow/
//   node scripts/slideshow-fixtures.mjs --lab <dir>  -> a galerina lab photos dir (manifest.json, grid/, thumb/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const LONG_EDGE = 400;
const RATIOS = [
	[633, 1400], [1400, 787], [787, 1400], [1400, 875], [1400, 1025], [1400, 787], [1050, 1400], [1400, 1050],
	[962, 1400], [1400, 894], [787, 1400], [1050, 1400], [1400, 989], [1400, 787], [1400, 875], [875, 1400],
];

function hsl(h, s, l) {
	const a = s * Math.min(l, 1 - l);
	const f = (n) => {
		const k = (n + h / 30) % 12;
		return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
	};
	return [f(0), f(8), f(4)];
}

function chunk(type, data) {
	const head = Buffer.alloc(8);
	head.writeUInt32BE(data.length, 0);
	head.write(type, 4, 'latin1');
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0);
	return Buffer.concat([head, data, crc]);
}

function png(width, height, pixel) {
	const raw = Buffer.alloc((width * 3 + 1) * height);
	for (let y = 0; y < height; y++) {
		const row = y * (width * 3 + 1);
		for (let x = 0; x < width; x++) raw.set(pixel(x, y), row + 1 + x * 3);
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr.set([8, 2, 0, 0, 0], 8);
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk('IHDR', ihdr),
		chunk('IDAT', deflateSync(raw, { level: 9 })),
		chunk('IEND', Buffer.alloc(0)),
	]);
}

function photo(k) {
	const [rw, rh] = RATIOS[k];
	const scale = LONG_EDGE / Math.max(rw, rh);
	const width = Math.round(rw * scale);
	const height = Math.round(rh * scale);
	const hue = (k * 360) / RATIOS.length;
	const ground = hsl(hue, 0.65, 0.5);
	const band = hsl(hue, 0.7, 0.28);
	const dot = hsl((hue + 180) % 360, 0.8, 0.85);
	const radius = Math.min(width, height) * 0.18;
	const [cx, cy] = [width * (0.3 + 0.03 * (k % 5)), height * (0.35 + 0.03 * (k % 4))];
	const bars = k + 1;
	const bytes = png(width, height, (x, y) => {
		if ((x - cx) ** 2 + (y - cy) ** 2 < radius ** 2) return dot;
		if (y > height - 24 && y < height - 8 && x > 8 && (x - 8) % 14 < 9 && (x - 8) / 14 < bars) return [255, 255, 255];
		if (Math.abs(x / width - y / height) < 0.12) return band;
		return ground;
	});
	const name = `p${String(k + 1).padStart(2, '0')}`;
	const lqip = `data:image/png;base64,${png(1, 1, () => ground).toString('base64')}`;
	return { name, width, height, bytes, lqip };
}

const photos = RATIOS.map((_, k) => photo(k));
const lab = process.argv.indexOf('--lab');
if (lab > 0) {
	const dir = process.argv[lab + 1];
	if (!dir) throw new Error('usage: --lab <dir>');
	for (const variant of ['grid', 'thumb']) {
		mkdirSync(join(dir, variant), { recursive: true });
		for (const p of photos) for (const ext of ['jpg', 'avif']) writeFileSync(join(dir, variant, `${p.name}.${ext}`), p.bytes);
	}
	writeFileSync(join(dir, 'manifest.json'), JSON.stringify(photos.map((p) => ({ id: p.name, w: p.width, h: p.height, lqip: p.lqip }))));
	console.log(`${photos.length} lab photos in ${dir}`);
} else {
	const dir = new URL('../src/tests/fixtures/slideshow/', import.meta.url);
	mkdirSync(dir, { recursive: true });
	for (const p of photos) writeFileSync(new URL(`${p.name}.png`, dir), p.bytes);
	writeFileSync(new URL('photos.json', dir), `${JSON.stringify(photos.map((p) => ({ name: p.name, w: p.width, h: p.height, placeholder: `url(${p.lqip})` })), null, '\t')}\n`);
	console.log(`${photos.length} photos in ${dir.pathname}`);
}
