/** Mutable per-frame stats for the optional ?debug=1 overlay (no React state per frame). */
export const frameStats = { bulbs: 0, timeMs: 0, fps: 0, calls: 0 };

/** The live WebGL canvas, for PNG capture and WebM recording. */
export const canvasRef: { current: HTMLCanvasElement | null; capture: null | (() => Promise<Blob>) } = { current: null, capture: null };
