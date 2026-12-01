import React from 'react';
import { Circle, Group, Line, Rect, vec } from '@shopify/react-native-skia';
import type { CastVfxContext } from './vfxTypes';

/**
 * Hiệu ứng va chạm đòn đấm Muda Muda:
 * - Tia sáng trắng-vàng hình ngôi sao nhỏ tại điểm trúng
 * - Vài mảnh bụi nhỏ bay văng
 * - Chữ "MUDA" nhỏ bay lên mờ dần theo nhịp đấm
 */
export function renderMudaHit(ctx: CastVfxContext): React.ReactElement | null {
  const { ev, age, maxAge, keyBase } = ctx;
  const p = Math.max(0, Math.min(1, age / maxAge));
  const fade = 1 - p;

  const hitX = ev.x2;
  const hitY = ev.y2;
  const starR = (6 + 8 * Math.sin(p * Math.PI));

  // Vài hạt bụi bay lệch góc
  const dustOffsets = [
    { ox: -6 * p, oy: -8 * p },
    { ox: 8 * p, oy: -5 * p },
    { ox: -4 * p, oy: 6 * p },
    { ox: 7 * p, oy: 7 * p },
  ];

  // Chữ MUDA bay lên nhẹ
  const textY = hitY - 14 - (p * 14);

  return (
    <Group key={`${keyBase}-mudahit`}>
      {/* 4 tia sáng ngôi sao chữ thập trắng - vàng */}
      <Line
        p1={vec(hitX - starR, hitY)}
        p2={vec(hitX + starR, hitY)}
        color={`rgba(254, 240, 138, ${0.95 * fade})`}
        strokeWidth={2.5}
      />
      <Line
        p1={vec(hitX, hitY - starR)}
        p2={vec(hitX, hitY + starR)}
        color={`rgba(254, 240, 138, ${0.95 * fade})`}
        strokeWidth={2.5}
      />

      {/* 4 tia chéo phụ */}
      <Line
        p1={vec(hitX - starR * 0.6, hitY - starR * 0.6)}
        p2={vec(hitX + starR * 0.6, hitY + starR * 0.6)}
        color={`rgba(250, 204, 21, ${0.8 * fade})`}
        strokeWidth={1.8}
      />
      <Line
        p1={vec(hitX - starR * 0.6, hitY + starR * 0.6)}
        p2={vec(hitX + starR * 0.6, hitY - starR * 0.6)}
        color={`rgba(250, 204, 21, ${0.8 * fade})`}
        strokeWidth={1.8}
      />

      {/* Điểm tâm trắng chói lòa */}
      <Circle cx={hitX} cy={hitY} r={3 * fade} color="#ffffff" />

      {/* Các mảnh bụi nhỏ */}
      {dustOffsets.map((d, i) => (
        <Circle
          key={`${keyBase}-dust-${i}`}
          cx={hitX + d.ox}
          cy={hitY + d.oy}
          r={1.5}
          color={`rgba(254, 240, 138, ${0.7 * fade})`}
        />
      ))}
    </Group>
  );
}
