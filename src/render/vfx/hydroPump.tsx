import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

const RING_FRACS = [0.2, 0.45, 0.7, 0.92];
const SPLASH_ANGLES = [-1.2, -0.6, -0.2, 0.2, 0.6, 1.2];

/**
 * VFX Hydro Pump (Keldeo) theo video mẫu:
 * - Tia nước áp lực cao màu xanh dương/cyan/lõi trắng tinh xuyên hàng
 * - Các vòng xoáy nước chạy dọc theo thân tia
 * - Tia nước trắng + bọt nước bắn tung tóe mạnh tại điểm va chạm
 */
export const renderHydroPump: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  if (age < 0 || age > maxAge) return null;
  const dx = ev.x2 - ev.x1;
  const dy = ev.y2 - ev.y1;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const reach = Math.min(1, age / 0.12);
  const tipX = ev.x1 + dx * reach;
  const tipY = ev.y1 + dy * reach;
  const fade = age < 0.42 ? 1 : Math.max(0, 1 - (age - 0.42) / Math.max(0.05, maxAge - 0.42));
  const wScale = age < 0.12 ? 0.7 + 0.3 * reach : fade;

  return (
    <Group key={`hp-${keyBase}`}>
      {/* Tâm bắn: lóe sáng xanh dương */}
      <Circle cx={ev.x1} cy={ev.y1} r={12 * fade} color={`rgba(37, 99, 235, ${fade * 0.65})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={6 * fade} color={`rgba(224, 242, 254, ${fade * 0.95})`} />

      {/* Thân tia nước 3 lớp: xanh biển -> cyan -> lõi trắng */}
      <Line p1={vec(ev.x1, ev.y1)} p2={vec(tipX, tipY)} color={`rgba(2, 132, 199, ${fade * 0.7})`} strokeWidth={18 * wScale} strokeCap="round" />
      <Line p1={vec(ev.x1, ev.y1)} p2={vec(tipX, tipY)} color={`rgba(56, 189, 248, ${fade * 0.9})`} strokeWidth={10 * wScale} strokeCap="round" />
      <Line p1={vec(ev.x1, ev.y1)} p2={vec(tipX, tipY)} color={`rgba(255, 255, 255, ${fade * 0.95})`} strokeWidth={4 * wScale} strokeCap="round" />

      {/* Vòng xoáy nước chạy dọc tia */}
      {RING_FRACS.map((f, i) => {
        const t = (f + age * 2.4) % 1;
        if (t > reach) return null;
        const rx = ev.x1 + dx * t;
        const ry = ev.y1 + dy * t;
        const rSize = (7 + (i % 2) * 3) * wScale;
        return (
          <Line
            key={`hp-ring-${i}`}
            p1={vec(rx - nx * rSize, ry - ny * rSize)}
            p2={vec(rx + nx * rSize, ry + ny * rSize)}
            color={`rgba(224, 242, 254, ${fade * 0.85})`}
            strokeWidth={2.2}
            strokeCap="round"
          />
        );
      })}

      {/* Bắn nước trắng xóa tại đầu tia */}
      {age >= 0.08 && (
        <Group>
          <Circle cx={tipX} cy={tipY} r={14 * fade} color={`rgba(56, 189, 248, ${fade * 0.55})`} />
          <Circle cx={tipX} cy={tipY} r={7 * fade} color={`rgba(255, 255, 255, ${fade * 0.9})`} />
          {SPLASH_ANGLES.map((ang, i) => {
            const c = Math.cos(ang);
            const s = Math.sin(ang);
            const sx = ux * c - uy * s;
            const sy = ux * s + uy * c;
            const spProg = Math.min(1, (age - 0.08) / 0.35);
            const r0 = 5 + spProg * 8;
            const r1 = 14 + spProg * 18;
            return (
              <Line
                key={`hp-sp-${i}`}
                p1={vec(tipX + sx * r0, tipY + sy * r0)}
                p2={vec(tipX + sx * r1, tipY + sy * r1)}
                color={`rgba(224, 242, 254, ${fade * 0.9})`}
                strokeWidth={2.2 * fade}
                strokeCap="round"
              />
            );
          })}
        </Group>
      )}
    </Group>
  );
};
