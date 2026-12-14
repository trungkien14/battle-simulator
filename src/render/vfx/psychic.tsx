import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

const PSYCHIC_RAYS = [0, 0.785, 1.57, 2.356, 3.14, 3.927, 4.712, 5.498];
const WAVE_RING_FRACS = [0.28, 0.56, 0.84];

/**
 * VFX Psychic: luồng sóng tâm linh đa lớp kèm nhẫn nén dọc đường bắn và xung chấn bùng nổ mạnh tại đích.
 */
export const renderPsychic: CastVfxRenderer = ({ ev, age, fade, keyBase }) => {
  const r = ev.radius ?? 34;
  const reach = Math.min(1, age / 0.14);
  const expand = Math.min(1, age * 4.2);
  const dx = ev.x2 - ev.x1;
  const dy = ev.y2 - ev.y1;
  const tipX = ev.x1 + dx * reach;
  const tipY = ev.y1 + dy * reach;
  const muzzle = Math.max(0, 1 - age / 0.3);

  return (
    <Group key={`psychic-${keyBase}`}>
      {muzzle > 0 && (
        <>
          <Circle cx={ev.x1} cy={ev.y1} r={11 * muzzle} color={`rgba(217, 70, 239, ${muzzle * 0.5})`} />
          <Circle cx={ev.x1} cy={ev.y1} r={5 * muzzle} color={`rgba(255, 255, 255, ${muzzle * 0.9})`} />
        </>
      )}

      {/* Luồng sóng tâm linh 3 lớp */}
      <Line p1={vec(ev.x1, ev.y1)} p2={vec(tipX, tipY)} color={`rgba(168, 85, 247, ${fade * 0.45})`} strokeWidth={11 * fade + 3} strokeCap="round" />
      <Line p1={vec(ev.x1, ev.y1)} p2={vec(tipX, tipY)} color={`rgba(232, 121, 249, ${fade * 0.85})`} strokeWidth={5.5 * fade + 1.5} strokeCap="round" />
      <Line p1={vec(ev.x1, ev.y1)} p2={vec(tipX, tipY)} color={`rgba(255, 255, 255, ${fade * 0.95})`} strokeWidth={2.2 * fade + 0.5} strokeCap="round" />

      {/* Nhẫn sóng nén dọc đường bắn */}
      {WAVE_RING_FRACS.map((f, idx) => {
        if (reach < f) return null;
        const rx = ev.x1 + dx * f;
        const ry = ev.y1 + dy * f;
        return (
          <Circle
            key={`ring-${idx}`}
            cx={rx}
            cy={ry}
            r={5 + idx * 2.5 + 4 * expand}
            color={`rgba(240, 171, 252, ${fade * (0.75 - idx * 0.12)})`}
            style="stroke"
            strokeWidth={1.8}
          />
        );
      })}

      {/* Xung chấn & tia bùng nổ tại đích */}
      <Circle cx={ev.x2} cy={ev.y2} r={r * 1.15 * expand} color={`rgba(168, 85, 247, ${fade * 0.34})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={r * 1.15 * expand} color={`rgba(240, 171, 252, ${fade * 0.95})`} style="stroke" strokeWidth={3.2 * fade + 0.8} />
      <Circle cx={ev.x2} cy={ev.y2} r={r * 0.72 * (1.15 - expand * 0.25)} color={`rgba(232, 121, 249, ${fade * 0.9})`} style="stroke" strokeWidth={2.4} />
      <Circle cx={ev.x2} cy={ev.y2} r={11 * fade} color={`rgba(255, 255, 255, ${fade * 0.92})`} />

      {PSYCHIC_RAYS.map((ang, idx) => {
        const l0 = 6 + r * 0.25 * expand;
        const l1 = 10 + r * 1.18 * expand;
        return (
          <Line
            key={`ray-${idx}`}
            p1={vec(ev.x2 + Math.cos(ang) * l0, ev.y2 + Math.sin(ang) * l0)}
            p2={vec(ev.x2 + Math.cos(ang) * l1, ev.y2 + Math.sin(ang) * l1)}
            color={idx % 2 === 0 ? `rgba(255, 255, 255, ${fade * 0.9})` : `rgba(232, 121, 249, ${fade * 0.85})`}
            strokeWidth={1.2 + 1.8 * fade}
            strokeCap="round"
          />
        );
      })}
    </Group>
  );
};
