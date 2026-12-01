import React from 'react';
import { Circle, Group } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Recover: vòng xanh lá tỏa quanh người tung (thở theo `fade`) cùng 3 đốm sáng bay lên.
 */
export const renderRecover: CastVfxRenderer = ({ ev, age, fade, keyBase }) => {
  const r = (ev.radius ?? 36) * (0.6 + fade * 0.4);
  return (
    <Group key={`recover-${keyBase}`}>
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(74, 222, 128, ${fade * 0.35})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(187, 247, 208, ${fade * 0.85})`} style="stroke" strokeWidth={2.5} />
      <Circle cx={ev.x1 - 10} cy={ev.y1 - 15 - age * 25} r={2} color={`rgba(74, 222, 128, ${fade * 0.9})`} />
      <Circle cx={ev.x1 + 12} cy={ev.y1 - 10 - age * 30} r={2.5} color={`rgba(187, 247, 208, ${fade * 0.9})`} />
      <Circle cx={ev.x1} cy={ev.y1 - 20 - age * 20} r={2} color={`rgba(255, 255, 255, ${fade * 0.95})`} />
    </Group>
  );
};
