import React from 'react';
import { Circle, Group } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Dragon Dance: 4 hạt đỏ/xanh xoay quanh người tung rồi bay lên + một vòng cam mảnh co giãn theo `fade`.
 */
export const renderDragonDance: CastVfxRenderer = ({ ev, age, maxAge, fade, keyBase }) => (
  <Group key={`dd-${keyBase}`}>
    {[0, 1, 2, 3].map((k) => {
      const ang = (k * Math.PI) / 2 + age * 8;
      const dist = 14 + (age / maxAge) * 16;
      const px = ev.x1 + Math.cos(ang) * dist;
      const py = ev.y1 + Math.sin(ang) * (dist * 0.6) - age * 24;
      return (
        <Circle
          key={`dd-p-${k}`}
          cx={px}
          cy={py}
          r={3.5 * fade}
          color={k % 2 === 0 ? `rgba(239, 68, 68, ${fade * 0.85})` : `rgba(59, 130, 246, ${fade * 0.85})`}
        />
      );
    })}
    <Circle cx={ev.x1} cy={ev.y1} r={28 * (0.6 + 0.4 * fade)} color={`rgba(249, 115, 22, ${fade * 0.3})`} style="stroke" strokeWidth={2} />
  </Group>
);
