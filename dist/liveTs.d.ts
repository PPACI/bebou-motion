/**
 * Zero-dependency, sub-15ms live TypeScript scene compiler for Bebou Motion v2.
 *
 * Strips TypeScript syntax in a single linear scanner pass without corrupting
 * string literals, template literals, regex literals, or comments, and evaluates
 * the resulting JavaScript with the full `bebou-motion` runtime injected in scope.
 */
import type { Stage } from './stage.js';
export type LiveSceneFn = (stage: Stage) => Record<string, unknown> | void;
export interface CompileLiveSceneSuccess {
    ok: true;
    sceneFn: LiveSceneFn;
    elapsedMs: number;
    strippedJs: string;
}
export interface CompileLiveSceneFailure {
    ok: false;
    error: string;
    line?: number;
    elapsedMs: number;
}
export type CompileLiveSceneResult = CompileLiveSceneSuccess | CompileLiveSceneFailure;
/**
 * Strips TypeScript syntax from `source` in `<5 ms` without external dependencies.
 * Preserves strings, template literals, regex literals, comments, and line numbers.
 * Transforms `export default ...` into `return ...` so the output executes as a module body.
 */
export declare function stripTypeScript(source: string): string;
/**
 * Compiles a TypeScript Bebou Motion scene string into an executable `LiveSceneFn`
 * in `<5 ms` with zero external dependencies.
 */
export declare function compileLiveSceneTs(source: string, runtimeModule?: Record<string, unknown>): CompileLiveSceneResult;
//# sourceMappingURL=liveTs.d.ts.map