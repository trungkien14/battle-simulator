import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Dash/Blink: vòng chớp thu nhỏ ở điểm xuất phát, vệt lướt 2 lớp (xanh + trắng) nối điểm đi với điểm đến,
 * và vòng nén khí nở ra ở điểm đến.
 */
export const renderDash: CastVfxRenderer = ({ ev, age, maxAge, fade, keyBase }) => (
  <Group key={`dash-${keyBase}`}>
    {/* Vòng chớp tốc biến tại điểm xuất phát x1, y1 */}
    <Circle cx={ev.x1} cy={ev.y1} r={16 * (1 - age / maxAge)} color={`rgba(56, 189, 248, ${fade * 0.7})`} style="stroke" strokeWidth={2.5} />
    <Circle cx={ev.x1} cy={ev.y1} r={8 * fade} color="#ffffff" />
    {/* Vệt lướt tốc độ cao (motion trail streak) */}
    <Line p1={vec(ev.x1, ev.y1)} p2={vec(ev.x2, ev.y2)} color={`rgba(56, 189, 248, ${fade * 0.85})`} strokeWidth={4} />
    <Line p1={vec(ev.x1, ev.y1)} p2={vec(ev.x2, ev.y2)} color={`rgba(255, 255, 255, ${fade * 0.95})`} strokeWidth={1.8} />
    {/* Vòng nén khí xuất hiện tại điểm đến x2, y2 */}
    <Circle cx={ev.x2} cy={ev.y2} r={18 * (0.4 + 0.6 * (age / maxAge))} color={`rgba(56, 189, 248, ${fade * 0.75})`} style="stroke" strokeWidth={2} />
    <Circle cx={ev.x2} cy={ev.y2} r={7 * fade} color="#ffffff" />
  </Group>
);
