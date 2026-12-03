import { Prop } from '../reactive.js';

export type LookKind = 'spatialGlass' | 'dither' | 'ascii' | 'halftone' | 'pixel';

export interface BaseStageLook {
  readonly kind: LookKind;
  readonly mix: Prop<number>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getProps(): Prop<any>[];
}

export interface NodeGlassOptions {
  enabled?: boolean;
  ior?: number;
  roughness?: number;
  tint?: string;
  rimSpecular?: number;
}

/** Resolves a numeric value or existing reactive `Prop<number>` into a `Prop<number>`. */
export function resolveLookProp(
  val: number | Prop<number> | undefined,
  fallback: number
): Prop<number> {
  if (val instanceof Prop) {
    return val;
  }
  return new Prop<number>(val ?? fallback, 'number');
}

/** Resolves a hex color string or existing reactive `Prop<string>` into a color `Prop<string>`. */
export function resolveLookColorProp(
  val: string | Prop<string> | undefined,
  fallback: string
): Prop<string> {
  if (val instanceof Prop) {
    return val;
  }
  return new Prop<string>(val ?? fallback, 'color');
}

/** Evaluates a reactive prop at time `t`, honoring live imperative overrides when active. */
export function evalLookProp<T>(prop: Prop<T>, t: number): T {
  return prop.isLive ? prop.value : prop.at(t);
}
