<script lang="ts" generics="T extends { id: string | number }">
	import { flushSync, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { prefersReducedMotion } from 'svelte/motion';
	import {
		FLING_MS,
		TOUCH_UNIT,
		WHEEL_IDLE_MS,
		clampStart,
		crossings,
		poses,
		spring,
		wheelItems,
		windowRange,
		type ColumnFlowMotion,
		type Grid,
		type Pose,
	} from './flow.js';
	import { createEchoes, type EchoMotion } from './echoes.js';

	type OwnedHandler = 'onkeydown' | 'onwheel' | `onpointer${'down' | 'move' | 'up' | 'cancel'}`;

	type Props = Omit<HTMLAttributes<HTMLDivElement>, OwnedHandler> & {
		items: readonly T[];
		item: Snippet<[T, number]>;
		label: string;
		motion?: ColumnFlowMotion;
		labels?: { previous: string; next: string };
	};

	const SERVER_ITEMS = 120;
	const DRAG_SLOP = 6;
	const FLING_STALE_MS = 50;

	let {
		items,
		item,
		label,
		motion = 'shrink',
		labels = { previous: 'Previous items', next: 'Next items' },
		class: className,
		...rest
	}: Props = $props();

	let grid = $state.raw<Grid>();
	let pos = $state.raw(0);
	let target = $state.raw(0);
	let direction = $state.raw<1 | -1>(1);

	let root: HTMLDivElement;
	let list: HTMLUListElement;
	let echoes: ReturnType<typeof createEchoes>;
	let velocity = 0;
	let frame = 0;
	let lastTime = 0;
	let wheelTimer: ReturnType<typeof setTimeout> | undefined;
	let drag: { id: number; x: number; y: number; time: number; speed: number; captured: boolean } | undefined;

	const shown = $derived(clampStart(pos, items.length));
	const range = $derived(grid ? windowRange(shown, grid, items.length) : { first: 0, end: SERVER_ITEMS });
	const visible = $derived(items.slice(range.first, range.end));
	const near = $derived(Math.abs(clampStart(target, items.length) - shown) <= 1);
	const start = $derived(clampStart(Math.round(target), items.length));

	const offScreen = (slot: number, measured = grid) =>
		measured !== undefined && (slot <= -1 || slot >= measured.rows * measured.cols);

	function keepFocus(position: number, measured: Grid) {
		const focused = list.querySelector(':scope > li:focus-within');
		if (focused && offScreen(Number(focused.getAttribute('aria-posinset')) - 1 - position, measured)) {
			root.focus({ preventScroll: true });
		}
	}

	const echoMotion = (): EchoMotion | undefined =>
		(motion === 'shrink' || motion === 'fade') && !prefersReducedMotion.current ? motion : undefined;

	function leaveEchoes(next: number, echoing: EchoMotion, measured: Grid) {
		for (const crossing of crossings(shown, next, clampStart(target, items.length))) {
			direction = crossing.direction;
			for (let col = 1; col < measured.cols; col++) {
				const slot = col * measured.rows - (direction > 0 ? 0 : 1);
				const row = list.querySelector<HTMLElement>(`:scope > li[aria-posinset="${crossing.from + slot + 1}"]`);
				if (row) echoes.leave(row, poses(echoing, slot, measured, true, direction)[0], slot, direction, echoing);
			}
		}
	}

	function doubleCrossingRows(echoing: EchoMotion, measured: Grid) {
		const wanted = new Map<HTMLElement, Pose>();
		for (const row of list.querySelectorAll<HTMLElement>(':scope > li')) {
			const slot = Number(row.getAttribute('aria-posinset')) - 1 - shown;
			const second = poses(echoing, slot, measured, near, direction)[1];
			if (second) wanted.set(row, second);
		}
		echoes.double(wanted);
	}

	function advance(next: number) {
		if (!grid) return;
		keepFocus(next, grid);
		const echoing = echoMotion();
		if (echoing) leaveEchoes(next, echoing, grid);
		pos = next;
		if (!echoing) return echoes.double(new Map());
		flushSync();
		doubleCrossingRows(echoing, grid);
	}

	function jump() {
		cancelAnimationFrame(frame);
		frame = 0;
		velocity = 0;
		if (prefersReducedMotion.current) echoes.clear();
		advance(Math.round(clampStart(target, items.length)));
	}

	function step(now: number) {
		if (prefersReducedMotion.current) return jump();
		const seconds = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
		lastTime = now;
		const goal = clampStart(target, items.length);
		const next = spring(clampStart(pos, items.length), velocity, goal, seconds);
		velocity = next.velocity;
		if (next.settled) target = goal;
		advance(next.pos);
		frame = next.settled ? 0 : requestAnimationFrame(step);
	}

	function setTarget(next: number) {
		target = clampStart(next, items.length);
		if (prefersReducedMotion.current) return jump();
		if (frame) return;
		lastTime = performance.now();
		frame = requestAnimationFrame(step);
	}

	function turn(screens: number) {
		if (grid) setTarget(start + screens * grid.rows * grid.cols);
	}

	function onkeydown(event: KeyboardEvent) {
		if (!grid || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
		if (event.shiftKey && event.key.startsWith('Arrow')) return;
		if ((event.target as Element).closest('input, textarea, select, [contenteditable]')) return;
		const screen = grid.rows * grid.cols;
		const next = {
			ArrowDown: start + 1,
			ArrowUp: start - 1,
			PageDown: start + screen,
			PageUp: start - screen,
			Home: 0,
			End: items.length - 1,
		}[event.key];
		if (next === undefined) return;
		event.preventDefault();
		setTarget(next);
	}

	function onwheel(event: WheelEvent) {
		if (!grid || event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
		const from = clampStart(target, items.length);
		const next = clampStart(from + wheelItems(event.deltaY, event.deltaMode, list.clientHeight), items.length);
		if (next === from) return;
		event.preventDefault();
		setTarget(next);
		clearTimeout(wheelTimer);
		wheelTimer = setTimeout(() => setTarget(Math.round(target)), WHEEL_IDLE_MS);
	}

	function onpointerdown(event: PointerEvent) {
		if (!grid || event.pointerType === 'mouse' || !event.isPrimary) return;
		const { pointerId: id, clientX: x, clientY: y, timeStamp: time } = event;
		drag = { id, x, y, time, speed: 0, captured: false };
	}

	function onpointermove(event: PointerEvent) {
		if (drag?.id !== event.pointerId) return;
		if (!drag.captured) {
			const across = Math.abs(event.clientX - drag.x);
			const along = Math.abs(event.clientY - drag.y);
			if (Math.max(across, along) < DRAG_SLOP) return;
			if (across > along) {
				drag = undefined;
				return;
			}
			drag.captured = true;
			root.setPointerCapture(event.pointerId);
		}
		const moved = (drag.y - event.clientY) / TOUCH_UNIT;
		drag.speed = 0.7 * (moved / Math.max(1, event.timeStamp - drag.time)) + 0.3 * drag.speed;
		drag.y = event.clientY;
		drag.time = event.timeStamp;
		setTarget(target + moved);
	}

	function onpointerend(event: PointerEvent) {
		if (drag?.id !== event.pointerId) return;
		if (drag.captured) {
			const flung = event.type === 'pointerup' && event.timeStamp - drag.time <= FLING_STALE_MS;
			setTarget(Math.round(clampStart(target, items.length) + (flung ? drag.speed * FLING_MS : 0)));
		}
		drag = undefined;
	}

	function measure(ul: HTMLUListElement) {
		list = ul;
		const observer = new ResizeObserver(() => {
			const style = getComputedStyle(ul);
			const column = parseFloat(style.gridTemplateColumns);
			const row = parseFloat(style.gridTemplateRows);
			const gutter = parseFloat(style.paddingLeft);
			if (!column || !row) return;
			echoes.clear();
			const measured = {
				rows: Math.max(1, Math.round((ul.clientHeight - 2 * gutter) / row)),
				cols: Math.max(1, Math.round((ul.clientWidth - gutter) / column)),
				cellW: column - gutter,
				cellH: row,
				gutter,
			};
			keepFocus(shown, measured);
			grid = measured;
		});
		observer.observe(ul);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			clearTimeout(wheelTimer);
		};
	}
	function attachEchoes(layer: HTMLUListElement) {
		echoes = createEchoes(layer);
		return echoes.clear;
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	{...rest}
	bind:this={root}
	class={['column-flow', className]}
	role="group"
	aria-label={label}
	tabindex="0"
	data-moving={pos !== target || !Number.isInteger(target) || undefined}
	style:--_cell-w={grid && `${grid.cellW}px`}
	style:--_cell-h={grid && `${grid.cellH}px`}
	{onkeydown}
	{onwheel}
	{onpointerdown}
	{onpointermove}
	onpointerup={onpointerend}
	onpointercancel={onpointerend}
>
	<button type="button" class="previous" aria-disabled={start <= 0} onclick={() => turn(-1)}>{labels.previous}</button>
	<ul
		role="list"
		aria-label={label}
		data-measured={grid ? '' : undefined}
		{@attach measure}
	>
		{#each visible as entry, n (entry.id)}
			{@const index = range.first + n}
			{@const pose = grid && poses(motion, index - shown, grid, near, direction)[0]}
			<li
				aria-setsize={items.length}
				aria-posinset={index + 1}
				inert={offScreen(index - shown)}
				data-wrapping={pose?.paper || undefined}
				style:translate={pose && `${pose.x}px ${pose.y}px`}
				style:opacity={pose?.opacity}
				style:clip-path={pose?.clip}
				style:z-index={pose?.z}
			>
				{@render item(entry, index)}
			</li>
		{/each}
	</ul>
	<ul class="echoes" aria-hidden="true" inert {@attach attachEchoes}></ul>
	<button type="button" class="next" aria-disabled={start >= items.length - 1} onclick={() => turn(1)}>{labels.next}</button>
</div>

<style>
	@property --column-flow-gutter {
		syntax: '<length>';
		inherits: true;
		initial-value: 24px;
	}

	:where(.column-flow) {
		position: relative;
		display: grid;
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
		height: 100%;
		isolation: isolate;
		touch-action: pan-x pinch-zoom;
	}

	:where(.column-flow):focus-visible {
		outline: 2px solid;
		outline-offset: -4px;
	}

	ul {
		grid-area: 1 / 1;
		position: relative;
		display: grid;
		box-sizing: border-box;
		height: 100%;
		margin: 0;
		padding: var(--column-flow-gutter, 24px) 0 var(--column-flow-gutter, 24px) var(--column-flow-gutter, 24px);
		overflow: clip;
		list-style: none;
		grid-auto-flow: column;
		grid-template-rows: repeat(auto-fill, minmax(min(var(--column-flow-row, 56px), 100%), 1fr));
		grid-template-columns: repeat(
			auto-fill,
			minmax(min(var(--column-flow-column, 260px) + var(--column-flow-gutter, 24px), 100%), 1fr)
		);
		grid-auto-columns: 0;
	}

	.echoes {
		display: block;
		padding: 0;
		overflow: clip;
		pointer-events: none;
	}

	li,
	.echoes > :global(li) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: center;
		box-sizing: border-box;
		min-width: 0;
		min-height: 0;
		margin-inline-end: var(--column-flow-gutter, 24px);
	}

	[data-measured] > li,
	.echoes > :global(li) {
		position: absolute;
		top: 0;
		left: 0;
		width: var(--_cell-w);
		height: var(--_cell-h);
		margin: 0;
	}

	li[data-wrapping] {
		border-radius: 6px;
		background: var(--column-flow-paper, Canvas);
		box-shadow: 0 2px 10px rgb(0 0 0 / 0.2);
	}

	button {
		position: absolute;
		left: 50%;
		z-index: 4;
		translate: -50% 0;
		padding: 2px 12px;
		border: 1px solid;
		border-radius: 999px;
		background: Canvas;
		color: CanvasText;
		font: inherit;
		white-space: nowrap;
		cursor: pointer;
	}

	button:not(:focus) {
		width: 1px;
		height: 1px;
		padding: 0;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.previous {
		top: 0;
	}

	.next {
		bottom: 0;
	}
</style>
