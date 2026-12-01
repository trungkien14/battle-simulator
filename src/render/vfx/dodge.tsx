import React from 'react';
import { Circle, Group } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Né đòn: vòng sáng trắng-vàng nở nhanh quanh quân vừa né + hai chấm tàn ảnh bắn ra hai bên (ý "vụt qua").
 * Chữ "Né!" do lớp chữ nổi trong App.tsx vẽ (đọc skillName của sự kiện), nên ở đây chỉ vẽ phần hình.
 */
export const renderDodge: CastVfxRenderer = ({ ev, age, maxAge, fade, keyBase }) => {
  const t = Math.min(1, age / maxAge);
  const base = (ev.radius ?? 14) * 0.5;
  const r = base * (0.8 + t * 1.2);
  const off = base * (0.4 + t * 1.6);
  return (
    <Group key={`dodge-${keyBase}`}>
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(253, 224, 71, ${fade * 0.9})`} style="stroke" strokeWidth={2} />
      <Circle cx={ev.x1 - off} cy={ev.y1} r={2.5} color={`rgba(255, 255, 255, ${fade * 0.8})`} />
      <Circle cx={ev.x1 + off} cy={ev.y1} r={2.5} color={`rgba(255, 255, 255, ${fade * 0.8})`} />
    </Group>
  );
};
