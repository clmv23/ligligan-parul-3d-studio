import { memo } from 'react';
import { motifOutline, placeMotifs, transformPoint } from '../domain/geometry';
import type { ParolGeometry } from '../domain/schema';

/** Front-view SVG thumbnail generated from the same geometry functions as the 3D model. */
export const ParolThumb = memo(function ParolThumb({ geometry, size = 64 }: { geometry: ParolGeometry; size?: number }) {
  const R = geometry.radius * 1.05;
  // draw back-to-front so nearer layers overlap farther ones, like in 3D
  const layers = [...geometry.layers].sort((a, b) => a.depthZ - b.depthZ);
  return (
    <svg width={size} height={size} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden focusable="false">
      <circle r={geometry.radius * 0.98} fill="#140c30" stroke={geometry.frameColor ?? '#c9a45a'} strokeWidth={0.08} />
      {layers.map((l) => {
        if (l.motif === 'ring') {
          return <circle key={l.id} r={l.radius * (geometry.radius / 4)} fill="none" stroke={l.panelColor} strokeWidth={Math.max(0.12, l.thickness * 1.6)} />;
        }
        const outline = motifOutline(l.motif);
        return placeMotifs(geometry, l).map((m) => (
          <polygon
            key={`${l.id}-${m.index}`}
            points={outline
              .map((p) => transformPoint(p, m))
              .map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`)
              .join(' ')}
            fill={l.panelColor}
            stroke="#f6deb0"
            strokeWidth={0.03}
            opacity={0.95}
          />
        ));
      })}
    </svg>
  );
});
