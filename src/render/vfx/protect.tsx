import React from 'react';
import { Circle, Group } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Protect: quả cầu khiên xanh bao quanh người tung (nền mờ + viền sáng + viền trắng trong), hơi "thở" theo thời gian.
 * Chỉ là hiệu ứng lúc dựng khiên; khiên đang hoạt động được vẽ riêng quanh quân trong BattleCanvas (theo protectUntil).
 */
export const renderProtect: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  const pFade = Math.sin(Math.min(1, age / maxAge) * Math.PI);
  const r = (ev.radius ?? 26) * (0.95 + 0.05 * Math.sin(age * 12));
  return (
    <Group key={`protect-${keyBase}`}>
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(59, 130, 246, ${pFade * 0.25})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(147, 197, 253, ${pFade * 0.85})`} style="stroke" strokeWidth={3} />
      <Circle cx={ev.x1} cy={ev.y1} r={r * 0.75} color={`rgba(255, 255, 255, ${pFade * 0.6})`} style="stroke" strokeWidth={1.5} />
    </Group>
  );
};
