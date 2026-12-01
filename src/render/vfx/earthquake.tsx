import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Earthquake: 8 vết nứt đất tỏa từ người tung + 3 vòng chấn động mở rộng + tâm chấn bụi + 10 mảnh đá/bụi văng lên.
 * Tất cả phụ thuộc `ep` (tiến độ 0..1) và hằng số theo chỉ số k nên không cần rng.
 */
export const renderEarthquake: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  const ep = Math.min(1, age / maxAge);
  const eqFade = Math.sin((1 - ep) * Math.PI * 0.5);

  // Sóng chấn động lan rộng ra xung quanh
  const rSeismic1 = 12 + 65 * ep;
  const rSeismic2 = 8 + 48 * ep;
  const rSeismic3 = 6 + 32 * ep;

  return (
    <Group key={`eq-${keyBase}`}>
      {/* 1. Các vệt nứt toác mặt đất màu nâu vàng chạy dọc (Fissures) */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const baseAngle = (k * Math.PI) / 4 + Math.sin(k * 2.3) * 0.2;
        const crackLen = (18 + 48 * ep) * (0.8 + Math.sin(k * 1.5) * 0.25);
        const midX = ev.x1 + Math.cos(baseAngle) * (crackLen * 0.5) + Math.sin(k * 3.1) * 6;
        const midY = ev.y1 + Math.sin(baseAngle) * (crackLen * 0.5) + Math.cos(k * 2.7) * 4;
        const endX = ev.x1 + Math.cos(baseAngle) * crackLen;
        const endY = ev.y1 + Math.sin(baseAngle) * crackLen;
        return (
          <Group key={`eq-crack-${k}`}>
            {/* Vết nứt đất sâu */}
            <Line p1={vec(ev.x1, ev.y1)} p2={vec(midX, midY)} color={`rgba(69, 26, 3, ${eqFade * 0.85})`} strokeWidth={4} />
            <Line p1={vec(midX, midY)} p2={vec(endX, endY)} color={`rgba(69, 26, 3, ${eqFade * 0.85})`} strokeWidth={3} />
            {/* Vệt sáng màu nâu vàng chạy dọc vết nứt */}
            <Line p1={vec(ev.x1, ev.y1)} p2={vec(midX, midY)} color={`rgba(245, 158, 11, ${eqFade * 0.95})`} strokeWidth={2} />
            <Line p1={vec(midX, midY)} p2={vec(endX, endY)} color={`rgba(251, 191, 36, ${eqFade * 0.9})`} strokeWidth={1.5} />
          </Group>
        );
      })}

      {/* 2. Đợt chấn động lan rộng (Rung chấn mặt đất) */}
      <Circle cx={ev.x1} cy={ev.y1} r={rSeismic1} color={`rgba(180, 83, 9, ${(1 - ep) * 0.85})`} style="stroke" strokeWidth={4.5} />
      <Circle cx={ev.x1} cy={ev.y1} r={rSeismic2} color={`rgba(245, 158, 11, ${(1 - ep) * 0.9})`} style="stroke" strokeWidth={3} />
      <Circle cx={ev.x1} cy={ev.y1} r={rSeismic3} color={`rgba(254, 240, 138, ${(1 - ep) * 0.95})`} style="stroke" strokeWidth={2} />

      {/* Tâm chấn nổ đá bụi bốc lên */}
      <Circle cx={ev.x1} cy={ev.y1} r={24 * (1 - ep * 0.5)} color={`rgba(120, 53, 15, ${eqFade * 0.7})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={16 * (1 - ep * 0.5)} color={`rgba(245, 158, 11, ${eqFade * 0.85})`} />

      {/* 3. Đá và bụi tung toé bay lên */}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => {
        const ang = (k * Math.PI) / 5 + k * 0.3;
        const flyDist = (15 + 45 * ep) * (0.7 + (k % 4) * 0.15);
        const rockX = ev.x1 + Math.cos(ang) * flyDist;
        const rockY = ev.y1 + Math.sin(ang) * (flyDist * 0.75) - ep * 18; // Đá văng tung lên trời
        return (
          <Group key={`eq-debris-${k}`}>
            {/* Bụi mù */}
            <Circle cx={rockX} cy={rockY + 2} r={4.5 * (1 - ep * 0.3)} color={`rgba(168, 162, 158, ${(1 - ep) * 0.6})`} />
            {/* Đá văng */}
            <Circle cx={rockX} cy={rockY} r={2.5 * (1 - ep * 0.4)} color={`rgba(92, 45, 12, ${eqFade * 0.95})`} />
          </Group>
        );
      })}
    </Group>
  );
};
