export const COLUMN_FLOW_MOTIONS = ['move', 'wrap', 'shrink', 'fade'] as const;
export type ColumnFlowMotion = (typeof COLUMN_FLOW_MOTIONS)[number];

export const WHEEL_IDLE_MS = 140;
export const TOUCH_UNIT = 48;
export const FLING_MS = 220;
const SPRING = 22;
const WHEEL_UNIT = 60;
const MAX_ITEMS_PER_WHEEL_EVENT = 3;
const WRAP_ARC_SAMPLES = 48;
const WRAP_SHARE_OVER = 0.4;
const WRAP_SHARE_UNDER = 0.35;

export interface Grid {
	rows: number;
	cols: number;
	cellW: number;
	cellH: number;
	gutter: number;
}

export interface Spot {
	col: number;
	row: number;
}

export interface Pose {
	x: number;
	y: number;
	opacity: number;
	clip: string;
	z: number;
	paper?: boolean;
}

export interface Crossing {
	from: number;
	direction: 1 | -1;
}

export function gridSpot(slot: number, { rows, cols }: Pick<Grid, 'rows' | 'cols'>): Spot {
	if (slot < 0) return { col: 0, row: slot };
	if (slot >= rows * cols) return { col: cols - 1, row: rows + slot - rows * cols };
	return { col: Math.floor(slot / rows), row: slot % rows };
}

function wrapArc(centerX: number, centerY: number, radiusX: number, radiusY: number, from: number, share: number) {
	const points: { x: number; y: number; at: number }[] = [];
	let length = 0;
	for (let n = 0; n <= WRAP_ARC_SAMPLES; n++) {
		const phi = (Math.PI * n) / WRAP_ARC_SAMPLES;
		const x = centerX + radiusX * Math.cos(phi);
		const y = centerY + radiusY * Math.sin(phi);
		const previous = points.at(-1);
		if (previous) length += Math.hypot(x - previous.x, y - previous.y);
		points.push({ x, y, at: length });
	}
	return points.map((point) => ({ ...point, at: from + (share * point.at) / length }));
}

export function wrapPoint(t: number, { rows, cellW, cellH, gutter }: Grid): { x: number; y: number } {
	console.assert(t >= 0 && t <= 1, 'wrap progress out of range', t);
	const half = (cellW + gutter) / 2;
	const radiusY = cellH * 0.45;
	const points = [
		...wrapArc(-half / 2, 0, half / 2, -radiusY, 0, WRAP_SHARE_OVER),
		...wrapArc((-3 * half) / 2, (rows - 1) * cellH, half / 2, radiusY, 1 - WRAP_SHARE_UNDER, WRAP_SHARE_UNDER),
	];
	let n = 1;
	while (n < points.length - 1 && points[n].at < t) n++;
	const p = points[n - 1];
	const q = points[n];
	const f = q.at === p.at ? 0 : (t - p.at) / (q.at - p.at);
	return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
}

export function poses(motion: ColumnFlowMotion, slot: number, grid: Grid, near: boolean, direction: 1 | -1): Pose[] {
	const { rows, cellW, cellH, gutter } = grid;
	const spotX = (col: number) => gutter + col * (cellW + gutter);
	const spotY = (row: number) => gutter + row * cellH;
	const edgeOpacity = (row: number) => Math.max(0, 1 - Math.max(0, -row, row - (rows - 1)));
	const clipped = (col: number, row: number): Pose => {
		const top = Math.max(0, -row) * cellH;
		const bottom = Math.max(0, row - (rows - 1)) * cellH;
		return { x: spotX(col), y: spotY(row), opacity: edgeOpacity(row), clip: `inset(${top}px 0 ${bottom}px 0)`, z: 1 };
	};

	const k = Math.floor(slot);
	const f = slot - k;
	const a = gridSpot(k, grid);
	const b = gridSpot(k + 1, grid);
	const crossing = a.col !== b.col && f !== 0;

	if (motion === 'wrap' && crossing) {
		const point = wrapPoint(1 - f, grid);
		return [{ x: spotX(b.col) + point.x, y: spotY(b.row) + point.y, opacity: 1, clip: 'none', z: 3, paper: true }];
	}
	if (motion === 'move' || motion === 'wrap') {
		const mix = (from: number, to: number) => from + (to - from) * f;
		return [
			{
				x: mix(spotX(a.col), spotX(b.col)),
				y: mix(spotY(a.row), spotY(b.row)),
				opacity: mix(edgeOpacity(a.row), edgeOpacity(b.row)),
				clip: 'none',
				z: 1,
			},
		];
	}
	if (!crossing) return [clipped(a.col, a.row + f)];
	const leaving = clipped(a.col, a.row + f);
	const arriving = clipped(b.col, b.row - 1 + f);
	if (near) return [direction > 0 ? leaving : arriving];
	return [leaving, arriving];
}

export function windowRange(pos: number, { rows, cols }: Grid, count: number): { first: number; end: number } {
	return { first: Math.max(0, Math.floor(pos) - 1), end: Math.min(count, Math.ceil(pos) + rows * cols + 1) };
}

export function crossings(previous: number, next: number, target: number): Crossing[] {
	const crossed: Crossing[] = [];
	for (let step = Math.ceil(previous); step < Math.ceil(next); step++) {
		if (Math.abs(target - (step + 0.5)) <= 1) crossed.push({ from: step, direction: 1 });
	}
	for (let step = Math.floor(previous); step > Math.floor(next); step--) {
		if (Math.abs(target - (step - 0.5)) <= 1) crossed.push({ from: step, direction: -1 });
	}
	return crossed;
}

export function spring(pos: number, velocity: number, target: number, seconds: number) {
	const offset = pos - target;
	const decay = Math.exp(-SPRING * seconds);
	const nextOffset = (offset + (velocity + SPRING * offset) * seconds) * decay;
	const nextVelocity = (velocity - SPRING * (velocity + SPRING * offset) * seconds) * decay;
	const settled = Math.abs(nextOffset) < 0.002 && Math.abs(nextVelocity) < 0.02;
	return { pos: settled ? target : target + nextOffset, velocity: settled ? 0 : nextVelocity, settled };
}

export function clampStart(value: number, count: number): number {
	return Math.max(0, Math.min(count - 1, value));
}

export function wheelItems(deltaY: number, deltaMode: number, pageHeight: number): number {
	const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? pageHeight : 1;
	return Math.max(-MAX_ITEMS_PER_WHEEL_EVENT, Math.min(MAX_ITEMS_PER_WHEEL_EVENT, (deltaY * unit) / WHEEL_UNIT));
}
