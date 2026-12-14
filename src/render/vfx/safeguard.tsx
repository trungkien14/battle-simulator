import React from 'react';
import { Circle, Group } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Safeguard: sóng khiên xanh lá tỏa ra quanh Cresselia khi kích hoạt bảo vệ đồng minh.
 */
export const renderSafeguard: CastVfxRenderer = ({ ev, age, fade, keyBase }) => {
  const maxR = ev.radius ?? 130;
  const r = maxR * Math.min(1, 0.25 + age * 2.2);
  return (
    <Group key={`safeguard-${keyBase}`}>
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(34, 197, 94, ${fade * 0.14})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(74, 222, 128, ${fade * 0.85})`} style="stroke" strokeWidth={2.5} />
      <Circle cx={ev.x1} cy={ev.y1} r={r * 0.65} color={`rgba(187, 247, 208, ${fade * 0.55})`} style="stroke" strokeWidth={1.5} />
    </Group>
  );
};
