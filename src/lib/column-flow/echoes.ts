import type { Pose } from './flow.js';

const MAX_ECHOES = 16;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EXIT: KeyframeAnimationOptions = { duration: 320, fill: 'forwards' };
const ENTER: KeyframeAnimationOptions = { duration: 300, delay: 160, easing: EASE_OUT, fill: 'backwards' };

const KEYFRAMES = {
	shrink: (dir: number) => ({
		exit: [
			{ offset: 0.35, opacity: 0.85, transform: `translateY(${dir * -45}%) scale(0.95)`, filter: 'blur(0px)', easing: 'ease-in' },
			{ opacity: 0, transform: `translateY(${dir * -55}%) scale(0.8)`, filter: 'blur(4px)' },
		],
		enter: [{ offset: 0, opacity: 0, transform: 'scale(0.9)', filter: 'blur(4px)' }],
	}),
	fade: (dir: number) => ({
		exit: [
			{ offset: 0.35, opacity: 0.85, transform: `translate(${dir * -6}px, ${dir * -45}%)`, easing: 'ease-in' },
			{ opacity: 0, transform: `translate(${dir * -24}px, ${dir * -55}%)` },
		],
		enter: [{ offset: 0, opacity: 0, transform: `translate(${dir * 24}px, ${dir * 10}px)` }],
	}),
};

export type EchoMotion = keyof typeof KEYFRAMES;

function place(node: HTMLElement, pose: Pose) {
	node.style.translate = `${pose.x}px ${pose.y}px`;
	node.style.opacity = String(pose.opacity);
	node.style.clipPath = pose.clip;
	node.style.zIndex = String(pose.z);
}

function clone(row: HTMLElement) {
	const copy = row.cloneNode(true) as HTMLElement;
	for (const node of [copy, ...copy.querySelectorAll('[id], [name]')]) {
		node.removeAttribute('id');
		node.removeAttribute('name');
	}
	return copy;
}

export function createEchoes(layer: HTMLElement) {
	const copies = new Map<HTMLElement, HTMLElement>();

	function leave(row: HTMLElement, pose: Pose, slot: number, direction: 1 | -1, motion: EchoMotion) {
		const item = row.getAttribute('aria-posinset')!;
		for (const old of layer.querySelectorAll<HTMLElement>('[data-echo]')) {
			if (old.dataset.item === item || old.dataset.slot === String(slot)) old.remove();
		}
		const echo = clone(row);
		place(echo, pose);
		echo.style.opacity = getComputedStyle(row).opacity;
		echo.style.clipPath = 'none';
		echo.style.transformOrigin = direction > 0 ? '0 0' : '100% 100%';
		echo.dataset.echo = '';
		echo.dataset.item = item;
		echo.dataset.slot = String(slot);
		layer.append(echo);

		const { exit, enter } = KEYFRAMES[motion](direction);
		echo.animate(exit, EXIT).onfinish = () => echo.remove();
		for (const running of row.getAnimations()) running.cancel();
		row.style.transformOrigin = direction > 0 ? '100% 100%' : '0 0';
		row.animate(enter, ENTER);

		const echoes = layer.querySelectorAll('[data-echo]');
		for (let n = 0; n < echoes.length - MAX_ECHOES; n++) echoes[n].remove();
	}

	function double(wanted: Map<HTMLElement, Pose>) {
		for (const [row, copy] of copies) {
			if (wanted.has(row)) continue;
			copy.remove();
			copies.delete(row);
		}
		for (const [row, pose] of wanted) {
			let copy = copies.get(row);
			if (!copy) {
				copy = clone(row);
				copy.dataset.copy = '';
				copies.set(row, copy);
				layer.append(copy);
			}
			place(copy, pose);
		}
	}

	function clear() {
		copies.clear();
		layer.replaceChildren();
	}

	return { leave, double, clear };
}
