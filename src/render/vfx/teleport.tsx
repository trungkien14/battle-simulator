import React from 'react';
import { Circle, Group, Rect } from '@shopify/react-native-skia';
import type { CastVfxContext } from './vfxTypes';

/** Thời gian sống của VFX Teleport (giây); khớp `castMaxAge` trong castLifetime.ts. */
export const TELEPORT_VFX_SEC = 0.5;

/**
 * VFX Teleport của Dio (ev.x1,y1 = điểm đi, ev.x2,y2 = điểm đến):
 * - Điểm đi: vòng vàng thu nhỏ + cột sáng mảnh mờ dần.
 * - Điểm đến: chớp trắng, vòng vàng nở ra + cột sáng.
 * Chỉ dùng Circle/Rect (cùng bộ với Time Stop) nên nhẹ, không hạt.
 */
export function renderTeleport(ctx: CastVfxContext): React.ReactElement | null {
  const { ev, age, keyBase } = ctx;
  if (age > TELEPORT_VFX_SEC) return null;
  const p = age / TELEPORT_VFX_SEC;
  const fade = 1 - p;
  const r = ev.radius ?? 24;
  const beamW = 6 * fade;

  return (
    <Group key={`${keyBase}-teleport`}>
      {/* Điểm đi */}
      <Circle cx={ev.x1} cy={ev.y1} r={r * (1 - 0.8 * p)} color={`rgba(250, 204, 21, ${0.55 * fade})`} style="stroke" strokeWidth={3} />
      <Rect x={ev.x1 - beamW / 2} y={ev.y1 - 36} width={beamW} height={40} color={`rgba(254, 240, 138, ${0.6 * fade})`} />

      {/* Điểm đến */}
      <Circle cx={ev.x2} cy={ev.y2} r={r * (0.9 * fade + 0.2)} color={`rgba(255, 255, 255, ${0.7 * fade * fade})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={r * (0.4 + 1.3 * p)} color={`rgba(250, 204, 21, ${0.8 * fade})`} style="stroke" strokeWidth={3} />
      <Rect x={ev.x2 - beamW / 2} y={ev.y2 - 36} width={beamW} height={40} color={`rgba(254, 240, 138, ${0.7 * fade})`} />
    </Group>
  );
}
