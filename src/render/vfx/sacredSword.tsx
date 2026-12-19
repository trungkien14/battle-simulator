import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

const SPARKS = [
  [-12, -10],
  [12, -12],
  [-14, 4],
  [14, 2],
  [0, -18],
];

/**
 * VFX kích hoạt Sacred Sword (Keldeo): tia sao lóe sáng + hạt năng lượng vàng cam bốc lên (không vẽ vòng tròn hay cột dọc).
 */
export const renderSacredSword: CastVfxRenderer = ({ ev, age, maxAge, fade, keyBase }) => {
  if (age < 0 || age > maxAge) return null;
  const prog = age / maxAge;
  const starR = 12 * Math.sin(Math.min(1, prog * 1.4) * Math.PI);
  return (
    <Group key={`sacred-sw-${keyBase}`}>
      {starR > 0.5 && (
        <Group>
          <Line p1={vec(ev.x1 - starR, ev.y1 - 12)} p2={vec(ev.x1 + starR, ev.y1 - 12)} color={`rgba(254, 240, 138, ${fade})`} strokeWidth={2.2} strokeCap="round" />
          <Line p1={vec(ev.x1, ev.y1 - 12 - starR)} p2={vec(ev.x1, ev.y1 - 12 + starR)} color={`rgba(254, 240, 138, ${fade})`} strokeWidth={2.2} strokeCap="round" />
        </Group>
      )}
      {SPARKS.map(([ox, oy], i) => (
        <Circle
          key={`ss-sp-${i}`}
          cx={ev.x1 + ox * (0.7 + prog * 0.5)}
          cy={ev.y1 + oy - prog * 14}
          r={2.4 * fade}
          color={i % 2 === 0 ? `rgba(251, 146, 60, ${fade * 0.9})` : `rgba(254, 240, 138, ${fade * 0.95})`}
        />
      ))}
    </Group>
  );
};
