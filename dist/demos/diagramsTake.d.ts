import type { MotionScene } from '../types.js';
export interface DiagramsDragCoords {
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    label?: string;
}
/**
 * Demo 4 — Real App Showcase: Topo (`diagrams.bebou.app`) hybrid capture + motion design (11s @ 60fps).
 * Uses `media` (captured canvas frames / keyframes from `?record=1`) + `wipe` (Swiss ↔ Sketch Mode)
 * + Screen-Studio auto-zoom camera + synthetic cursor + floating callouts.
 */
export declare function createDiagramsShowcaseScene(assets?: Record<string, string>, drag?: DiagramsDragCoords): MotionScene;
//# sourceMappingURL=diagramsTake.d.ts.map