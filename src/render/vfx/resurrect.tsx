import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Resurrect (passive Ho-oh, 0.9s): chớp trắng-vàng tại chỗ, 2 vòng lửa thánh tỏa ra lệch pha, đôi cánh phượng hoàng
 * (2 x 3 chùm lông bằng Line) xòe dần hai bên, và 8 đốm lửa bay lên. Chỉ dùng Circle/Line như các VFX khác nên không thêm tài nguyên.
 */
export const renderResurrect: CastVfxRenderer = ({ ev, age, maxAge, fade, keyBase }) => {
  const p = Math.min(1, age / maxAge);
  const flash = (1 - p) * (1 - p);
  const p2 = Math.max(0, (p - 0.2) / 0.8); // vòng thứ hai trễ 20%

  return (
    <Group key={`resurrect-${keyBase}`}>
      {/* 1. Chớp sáng hồi sinh */}
      <Circle cx={ev.x1} cy={ev.y1} r={30 * (1 - p * 0.4)} color={`rgba(255, 244, 200, ${flash * 0.85})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={16} color={`rgba(255, 255, 255, ${flash})`} />

      {/* 2. Hai vòng lửa thánh tỏa ra */}
      <Circle cx={ev.x1} cy={ev.y1} r={8 + 52 * p} color={`rgba(251, 146, 60, ${(1 - p) * 0.95})`} style="stroke" strokeWidth={4 * (1 - p) + 0.5} />
      {p2 > 0 && (
        <Circle cx={ev.x1} cy={ev.y1} r={6 + 40 * p2} color={`rgba(250, 204, 21, ${(1 - p2) * 0.95})`} style="stroke" strokeWidth={3 * (1 - p2) + 0.5} />
      )}

      {/* 3. Đôi cánh phượng hoàng xòe dần (3 chùm lông mỗi bên) */}
      {[-1, 1].map((side) =>
        [0, 1, 2].map((j) => {
          const reach = (12 + j * 6) + 22 * Math.min(1, p * 1.6);
          const lift = 4 + j * 7;
          return (
            <Line
              key={`res-wing-${side}-${j}`}
              p1={vec(ev.x1 + side * 3, ev.y1 - 4)}
              p2={vec(ev.x1 + side * reach, ev.y1 - lift - p * 8)}
              color={j === 1 ? `rgba(250, 204, 21, ${fade})` : `rgba(239, 68, 68, ${fade})`}
              strokeWidth={3 - j * 0.6}
            />
          );
        })
      )}

      {/* 4. Đốm lửa bay lên */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const rise = p * (28 + (k % 3) * 10);
        const fr = 3.2 * (1 - p) + 0.4;
        return (
          <Circle
            key={`res-ember-${k}`}
            cx={ev.x1 + (k - 3.5) * 4.5}
            cy={ev.y1 - 6 - rise}
            r={fr}
            color={k % 2 === 0 ? `rgba(251, 146, 60, ${fade})` : `rgba(253, 224, 71, ${fade})`}
          />
        );
      })}
    </Group>
  );
};
