import { Prop } from '../reactive.js';
/** Resolves a numeric value or existing reactive `Prop<number>` into a `Prop<number>`. */
export function resolveLookProp(val, fallback) {
    if (val instanceof Prop) {
        return val;
    }
    return new Prop(val ?? fallback, 'number');
}
/** Resolves a hex color string or existing reactive `Prop<string>` into a color `Prop<string>`. */
export function resolveLookColorProp(val, fallback) {
    if (val instanceof Prop) {
        return val;
    }
    return new Prop(val ?? fallback, 'color');
}
/** Evaluates a reactive prop at time `t`, honoring live imperative overrides when active. */
export function evalLookProp(prop, t) {
    return prop.isLive ? prop.value : prop.at(t);
}
//# sourceMappingURL=types.js.map