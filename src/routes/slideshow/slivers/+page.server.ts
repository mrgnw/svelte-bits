import { designSource } from '../examples.server';

export const load = () => ({ source: designSource('slivers', ' drift="sync" transition="auto" seed={7}') });
