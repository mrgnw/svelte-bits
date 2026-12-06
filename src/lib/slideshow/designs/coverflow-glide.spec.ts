import { describe, expect, it } from 'vitest';
import { glideStep } from './coverflow-glide.js';

const OMEGA = 15;

describe('glideStep', () => {
	it('leaves a settled glide where it is', () => {
		expect(glideStep({ x: 40, v: 0 }, 40, 0.016, OMEGA)).toEqual({ x: 40, v: 0 });
	});

	it('is the identity for zero elapsed time', () => {
		const state = { x: 10, v: 25 };
		const next = glideStep(state, 100, 0, OMEGA);
		expect(next.x).toBeCloseTo(state.x, 9);
		expect(next.v).toBeCloseTo(state.v, 9);
	});

	it('converges on the target from rest without overshooting', () => {
		let state = { x: 0, v: 0 };
		for (let frame = 0; frame < 120; frame++) {
			state = glideStep(state, 300, 1 / 60, OMEGA);
			expect(state.x).toBeLessThanOrEqual(300 + 1e-9);
		}
		expect(state.x).toBeCloseTo(300, 3);
		expect(Math.abs(state.v)).toBeLessThan(1e-3);
	});

	it('gives the same result in one step or many', () => {
		let many = { x: 0, v: 0 };
		for (let frame = 0; frame < 30; frame++) many = glideStep(many, -200, 0.01, OMEGA);
		const one = glideStep({ x: 0, v: 0 }, -200, 0.3, OMEGA);
		expect(many.x).toBeCloseTo(one.x, 6);
		expect(many.v).toBeCloseTo(one.v, 6);
	});
});
