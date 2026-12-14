import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Moonlight: luồng ánh trăng vàng nhạt rọi từ trên xuống vùng hồi máu cùng vòng sáng mặt trăng và hạt lấp lánh.
 */
export const renderMoonlight: CastVfxRenderer = ({ ev, age, fade, keyBase }) => {
  const r = ev.radius ?? 120;
  const pulse = 0.75 + 0.25 * Math.sin(age * 10);
  return (
    <Group key={`moonlight-${keyBase}`}>
      <Circle cx={ev.x1} cy={ev.y1} r={r * (0.4 + 0.6 * Math.min(1, age * 3))} color={`rgba(254, 240, 138, ${fade * 0.16})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(253, 224, 71, ${fade * 0.55})`} style="stroke" strokeWidth={2} />
      {[-36, -12, 12, 36].map((dx, i) => (
        <Line
          key={i}
          p1={vec(ev.x1 + dx - 18, ev.y1 - 95)}
          p2={vec(ev.x1 + dx, ev.y1 + 10)}
          color={`rgba(254, 249, 195, ${fade * (0.35 + 0.15 * (i % 2)) * pulse})`}
          strokeWidth={6 - (i % 2) * 2}
        />
      ))}
      <Circle cx={ev.x1 - 24} cy={ev.y1 - 12 - age * 28} r={2.5} color={`rgba(255, 255, 255, ${fade * 0.9})`} />
      <Circle cx={ev.x1 + 22} cy={ev.y1 - 18 - age * 24} r={2.5} color={`rgba(254, 240, 138, ${fade * 0.9})`} />
      <Circle cx={ev.x1} cy={ev.y1 - 26 - age * 32} r={3} color={`rgba(255, 255, 255, ${fade * 0.95})`} />
    </Group>
  );
};
