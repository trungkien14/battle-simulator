import React from 'react';
import { Circle, Group, Rect } from '@shopify/react-native-skia';
import { WORLD } from '../../sim/types';
import type { CastVfxContext } from './vfxTypes';

/**
 * VFX Time Stop (The World) của Dio:
 * 1. KHÔNG chớp trắng toàn màn hình (đã bỏ để tránh hiệu ứng chớp tắt): vòng nở liên tục từ giây 0.
 * 2. Nền ngả vàng kim (golden tint) ổn định trong suốt thời gian đóng băng.
 * 3. Vòng tròn vàng nở ra từ tâm là vị trí Dio, bán kính = ev.radius (đúng bằng tầm ảnh hưởng trong sim).
 * 4. Viền vòng sáng lấp lánh với các hạt năng lượng ngưng đọng.
 */
export function renderTimeStop(ctx: CastVfxContext): React.ReactElement | null {
  const { ev, age, keyBase, now } = ctx;
  const maxR = ev.radius ?? 120;
  const cx = ev.x1;
  const cy = ev.y1; // tâm vòng trùng tâm phạm vi đóng băng trong sim

  // Vòng nở ra liên tục trong 0.35s đầu, rồi giữ nguyên
  const expandProg = Math.min(1, age / 0.35);
  const currentR = maxR * (0.3 + 0.7 * expandProg);

  // Tiến độ mờ dần khi kết thúc
  const dur = ev.chargeDuration ?? 3.0; // thời gian đóng băng thực của sim (Time Stop: 1.75s)
  const isEnding = age >= dur;
  const endFade = isEnding ? Math.max(0, 1 - (age - dur) / 0.2) : 1.0;

  // 12 hạt năng lượng vàng xoay đều quanh toàn vòng tròn
  const particles = Array.from({ length: 12 }, (_, k) => {
    const angle = (k / 12) * Math.PI * 2 + now * 0.6;
    return {
      px: cx + Math.cos(angle) * currentR,
      py: cy + Math.sin(angle) * currentR,
      k,
    };
  });

  return (
    <Group key={`${keyBase}-timestop`}>
      {/* Lớp phủ màn hình chuyển màu ngả vàng kim nhạt (0.12 alpha) */}
      <Rect
        x={0}
        y={0}
        width={WORLD.w}
        height={WORLD.h}
        color={`rgba(234, 179, 8, ${0.12 * endFade})`}
      />

      {/* Lòng vòng tròn vàng sáng trong suốt */}
      <Circle cx={cx} cy={cy} r={currentR} color={`rgba(250, 204, 21, ${0.18 * endFade})`} />

      {/* Vòng hào quang mềm bao quanh mép */}
      <Circle
        cx={cx}
        cy={cy}
        r={currentR}
        color={`rgba(234, 179, 8, ${0.35 * endFade})`}
        style="stroke"
        strokeWidth={7}
      />

      {/* Viền sáng chói lõi vàng kim */}
      <Circle
        cx={cx}
        cy={cy}
        r={currentR}
        color={`rgba(254, 240, 138, ${0.85 * endFade})`}
        style="stroke"
        strokeWidth={2.5}
      />

      {/* Hạt ánh sáng vàng lấp lánh chạy dọc viền vòng */}
      {particles.map((pt) => (
        <Group key={`${keyBase}-tp-${pt.k}`}>
          <Circle cx={pt.px} cy={pt.py} r={3.5} color={`rgba(254, 240, 138, ${0.9 * endFade})`} />
          <Circle cx={pt.px} cy={pt.py} r={1.8} color="#ffffff" />
        </Group>
      ))}

      {/* Vòng gợn sóng thời gian từ tâm */}
      <Circle
        cx={cx}
        cy={cy}
        r={currentR * (0.3 + 0.1 * Math.sin(now * 8))}
        color={`rgba(250, 204, 21, ${0.25 * endFade})`}
        style="stroke"
        strokeWidth={1.5}
      />
    </Group>
  );
}
