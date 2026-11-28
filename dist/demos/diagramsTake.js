import { springTo } from '../timeline.js';
/**
 * Demo 4 — Real App Showcase: Topo (`diagrams.bebou.app`) hybrid capture + motion design (11s @ 60fps).
 * Uses `media` (captured canvas frames / keyframes from `?record=1`) + `wipe` (Swiss ↔ Sketch Mode)
 * + Screen-Studio auto-zoom camera + synthetic cursor + floating callouts.
 */
export function createDiagramsShowcaseScene(assets, drag) {
    // Media frame sits at (96, 74) with 34px browser chrome -> content top-left is (96, 108)
    const contentX = 96;
    const contentY = 108;
    const sx = drag ? contentX + drag.startX : 645;
    const sy = drag ? contentY + drag.startY : 365;
    const ex = drag ? contentX + drag.endX : 745;
    const ey = drag ? contentY + drag.endY : 310;
    return {
        id: 'diagrams-showcase',
        title: 'Topo — App Showcase & Sketch Wipe',
        description: 'Hybrid capture + motion design: real Topo frames with auto-zoom, synthetic cursor, and Swiss ↔ Sketch wipe.',
        width: 1280,
        height: 720,
        fps: 60,
        duration: 11.0,
        background: '#F5F5F7',
        shutterAngle: 180,
        camera: [
            { t: 0.0, x: 640, y: 360, zoom: 1.06 },
            { t: 1.0, x: 640, y: 360, zoom: 1.0, easing: 'springGentle' },
            { t: 2.3, x: 640, y: 360, zoom: 1.0 },
            // Zoom into active dragged node region during physics drag beat
            { t: 3.0, x: sx, y: sy, zoom: 1.44, easing: 'springGentle' },
            { t: 5.2, x: ex, y: ey, zoom: 1.44, easing: 'springGentle' },
            // Pull back cleanly for Before/After Swiss ↔ Sketch wipe
            { t: 6.1, x: 640, y: 360, zoom: 1.0, easing: 'springGentle' },
            { t: 11.0, x: 640, y: 360, zoom: 1.0 },
        ],
        layers: [
            {
                id: 'stage-grid',
                type: 'grid',
                spacing: 32,
                color: '#E4E4E7',
                variant: 'dots',
                dotRadius: 1.2,
            },
            // Clean fixed top backdrop strip so zoomed window chrome never collides with header
            {
                id: 'hdr-strip',
                type: 'rect',
                x: 0,
                y: 0,
                width: 1280,
                height: 64,
                fill: '#F5F5F7',
                fixed: true,
            },
            // Clean title bar above framed app
            {
                id: 'app-title',
                type: 'text',
                from: 0.08,
                x: 96,
                y: 22,
                text: 'diagrams.bebou.app',
                fontSize: 22,
                fontWeight: 800,
                color: '#18181B',
                letterSpacing: -0.6,
                fixed: true,
            },
            {
                id: 'app-badge',
                type: 'badge',
                from: 0.15,
                x: 944,
                y: 20,
                text: 'Rust/WASM · 120 Hz Force Layout',
                fill: '#FFFFFF',
                color: '#2B1A10',
                stroke: '#E4E4E7',
                dotColor: '#D3336A',
                fontSize: 12,
                fixed: true,
            },
            // Phase 1 (0.0s - 6.3s): Live deterministic capture of Topo settling + node drag
            {
                id: 'topo-live',
                type: 'media',
                from: 0.0,
                to: 6.35,
                assetId: 'topo-drag',
                x: 96,
                y: 74,
                width: 1088,
                height: 576,
                radius: 18,
                stroke: '#E4E4E7',
                strokeWidth: 1.5,
                chromeTitle: 'diagrams.bebou.app — Swiss Clean · 90° Obstacle Routing',
                chromeTheme: 'light',
                fit: 'cover',
                shadow: { color: 'rgba(15, 23, 42, 0.14)', blur: 42, offsetY: 20 },
                opacity: [
                    { t: 0.0, value: 0 },
                    { t: 0.3, value: 1, easing: 'easeOutCubic' },
                    { t: 6.1, value: 1 },
                    { t: 6.35, value: 0, easing: 'easeOutCubic' },
                ],
            },
            // Floating callout during force settle
            {
                id: 'callout-settle',
                type: 'callout',
                from: 0.55,
                to: 2.3,
                x: 136,
                y: 136,
                text: 'Obstacle-aware 90° edge routing',
                subtext: 'Zero node overlap · deterministic 1/120s steps',
                fill: '#18181B',
                color: '#FFFFFF',
                subColor: '#A1A1AA',
                accent: '#FFD23F',
                pointer: 'none',
                opacity: [
                    { t: 0.55, value: 0 },
                    { t: 0.85, value: 1, easing: 'springSnappy' },
                    { t: 2.05, value: 1 },
                    { t: 2.3, value: 0 },
                ],
            },
            // Floating callout during node drag zoom
            {
                id: 'callout-drag',
                type: 'callout',
                from: 3.1,
                to: 5.7,
                x: 820,
                y: 230,
                text: 'Live drag & instant re-route',
                subtext: 'Captured cursor-less · styled in motion studio',
                fill: '#18181B',
                color: '#FFFFFF',
                subColor: '#A1A1AA',
                accent: '#D3336A',
                pointer: 'left',
                opacity: [
                    { t: 3.1, value: 0 },
                    { t: 3.4, value: 1, easing: 'springSnappy' },
                    { t: 5.4, value: 1 },
                    { t: 5.7, value: 0 },
                ],
            },
            // Synthetic cursor synced pixel-for-pixel to the node drag beat (2.9s - 4.5s)
            {
                id: 'topo-cursor',
                type: 'cursor',
                from: 2.1,
                to: 5.8,
                size: 28,
                fill: '#FFFFFF',
                stroke: '#111113',
                rippleColor: '#D3336A',
                waypoints: [
                    { t: 2.1, x: Math.max(160, sx - 190), y: Math.min(620, sy + 130) },
                    { t: 2.9, x: sx, y: sy, click: true, arc: 0.2 },
                    { t: 4.5, x: ex, y: ey, drag: true, arc: 0.08 },
                    { t: 5.4, x: Math.min(1140, ex + 58), y: Math.max(120, ey - 32), arc: 0.16 },
                ],
                opacity: [
                    { t: 2.2, value: 0 },
                    { t: 2.45, value: 1 },
                    { t: 5.5, value: 1 },
                    { t: 5.8, value: 0 },
                ],
            },
            // Phase 2 (6.15s - 11.0s): Crisp Before/After Wipe (Swiss Clean ↔ Hand-Drawn Sketch)
            {
                id: 'topo-wipe',
                type: 'wipe',
                from: 6.15,
                to: 11.0,
                beforeAssetId: 'topo-swiss',
                afterAssetId: 'topo-sketch',
                beforeLabel: 'Swiss Clean',
                afterLabel: 'Sketch Mode',
                x: 96,
                y: 88,
                width: 1088,
                height: 590,
                radius: 18,
                stroke: '#E4E4E7',
                dividerColor: '#18181B',
                shadow: { color: 'rgba(15, 23, 42, 0.14)', blur: 42, offsetY: 20 },
                split: [
                    { t: 6.25, value: 0.88 },
                    { t: 8.1, value: 0.14, easing: 'easeInOutCubic' },
                    { t: 8.7, value: 0.14 },
                    { t: 9.85, value: 0.5, easing: 'springGentle' },
                ],
                opacity: springTo(6.15, 0, 1, { duration: 0.35 }),
            },
            // Keycap hint (`K` toggles Sketch Mode in Topo)
            {
                id: 'sketch-keycap',
                type: 'keycap',
                from: 6.45,
                to: 8.9,
                x: 122,
                y: 616,
                keys: ['K'],
                pressed: [
                    { t: 6.75, value: 0 },
                    { t: 6.84, value: 1 },
                    { t: 7.02, value: 0, easing: 'springSnappy' },
                ],
                fixed: true,
                opacity: [
                    { t: 6.45, value: 0 },
                    { t: 6.7, value: 1 },
                    { t: 8.6, value: 1 },
                    { t: 8.9, value: 0 },
                ],
            },
            {
                id: 'sketch-caption',
                type: 'callout',
                from: 6.55,
                to: 10.8,
                x: 172,
                y: 612,
                text: 'Seeded Sketch Mode — zero jitter at 120 fps',
                fill: '#18181B',
                color: '#FFFFFF',
                accent: '#FFD23F',
                fixed: true,
                opacity: [
                    { t: 6.55, value: 0 },
                    { t: 6.85, value: 1, easing: 'springSnappy' },
                    { t: 10.5, value: 1 },
                    { t: 10.8, value: 0 },
                ],
            },
        ],
        assets: assets ?? {},
    };
}
//# sourceMappingURL=diagramsTake.js.map