import React from 'react';
import { Circle, Group, Line, Path, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

const SPIKE_ANGLES = [0.2, 0.9, 1.55, 2.2, 2.9, 3.6, 4.3, 5.1, 5.8];
const SHARD_ANGLES = [0.15, 0.65, 1.15, 1.7, 2.25, 2.8, 3.35, 3.9, 4.45, 5.0, 5.6, 6.05];
const SHARD_COLORS = ['236, 72, 153', '168, 85, 247', '56, 189, 248', '250, 204, 21'];

/**
 * VFX Secret Sword (Keldeo):
 * - Pha 1 (0 -> 0.26s): Tia kiếm năng lượng vàng cam phóng từ Keldeo tới mục tiêu + nhát chém lưỡi liềm (crescent) sắc lẹm.
 * - Pha 2 (0.07s -> 0.46s): Nhát chém chéo thứ 2 tạo dấu X + vòng sóng xung kích + lóe sáng hình sao.
 * - Pha 3 (0.14s -> maxAge): Các mảnh vỡ không gian hồng/tím/xanh/vàng bắn tỏa mạnh quanh điểm chém.
 */
export const renderSecretSword: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  if (age < 0 || age > maxAge) return null;
  const dirSign = ev.x2 >= ev.x1 ? 1 : -1;
  const tx = ev.x2;
  const ty = ev.y2 - 4;
  const sx0 = ev.x1;
  const sy0 = ev.y1 - 8;

  // Tia kiếm phóng từ Keldeo -> mục tiêu (sáng ngay từ đầu, mờ dần sau 0.18s)
  const thrustProg = Math.min(1, age / 0.08);
  const thrustFade = age < 0.14 ? 1 : Math.max(0, 1 - (age - 0.14) / 0.18);
  const thrustX = sx0 + (tx - sx0) * thrustProg;
  const thrustY = sy0 + (ty - sy0) * thrustProg;

  // Nhát chém chính 1 (chém chéo từ trên xuống, dạng lưỡi liềm cong sắc bén)
  const slash1Prog = Math.min(1, age / 0.11);
  const slash1Fade = age < 0.22 ? 1 : Math.max(0, 1 - (age - 0.22) / 0.22);
  const s1x = dirSign * 0.72;
  const s1y = -0.69;
  const len1 = 56;
  const a1x = tx - s1x * len1;
  const a1y = ty - s1y * len1;
  const b1x = a1x + s1x * len1 * 2 * slash1Prog;
  const b1y = a1y + s1y * len1 * 2 * slash1Prog;
  const mid1x = (a1x + b1x) * 0.5 - dirSign * 14 * slash1Prog;
  const mid1y = (a1y + b1y) * 0.5 - 14 * slash1Prog;

  const makeCrescent = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, halfW: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * halfW;
    const ny = (dx / d) * halfW;
    return `M ${ax} ${ay} Q ${cx + nx} ${cy + ny} ${bx} ${by} Q ${cx - nx * 0.35} ${cy - ny * 0.35} ${ax} ${ay} Z`;
  };

  // Nhát chém phụ 2 (chéo ngược lại tạo chữ X, trễ 0.06s)
  const age2 = age - 0.06;
  const slash2Prog = age2 > 0 ? Math.min(1, age2 / 0.11) : 0;
  const slash2Fade = age2 <= 0 ? 0 : age2 < 0.2 ? 1 : Math.max(0, 1 - (age2 - 0.2) / 0.22);
  const s2x = dirSign * 0.68;
  const s2y = 0.73;
  const len2 = 46;
  const a2x = tx - s2x * len2;
  const a2y = ty - s2y * len2;
  const b2x = a2x + s2x * len2 * 2 * slash2Prog;
  const b2y = a2y + s2y * len2 * 2 * slash2Prog;

  // Vòng sóng xung kích (0.04s -> 0.44s)
  const ringAge = age - 0.04;
  const ringProg = ringAge > 0 ? Math.min(1, ringAge / 0.4) : 0;
  const ringFade = ringAge > 0 ? Math.max(0, 1 - ringProg) : 0;

  // Lóe sáng tâm va chạm + tia sao 4 cánh
  const flashAge = age - 0.03;
  const flashFade = flashAge >= 0 && flashAge < 0.24 ? 1 - flashAge / 0.24 : 0;

  // Mảnh vỡ không gian bung tỏa (0.12s -> maxAge)
  const shatterAge = age - 0.12;
  const shatterProg = shatterAge > 0 ? Math.min(1, shatterAge / Math.max(0.1, maxAge - 0.12)) : 0;
  const shatterFade = shatterAge > 0 ? Math.max(0, 1 - shatterProg) : 0;

  return (
    <Group key={`ssw-${keyBase}`}>
      {/* Tia kiếm năng lượng nối từ Keldeo tới mục tiêu */}
      {thrustFade > 0 && Math.hypot(tx - sx0, ty - sy0) > 4 && (
        <Group opacity={thrustFade}>
          <Line p1={vec(sx0, sy0)} p2={vec(thrustX, thrustY)} color="rgba(249, 115, 22, 0.75)" strokeWidth={12} strokeCap="round" />
          <Line p1={vec(sx0, sy0)} p2={vec(thrustX, thrustY)} color="rgba(253, 224, 71, 0.95)" strokeWidth={6} strokeCap="round" />
          <Line p1={vec(sx0, sy0)} p2={vec(thrustX, thrustY)} color="#ffffff" strokeWidth={2.5} strokeCap="round" />
        </Group>
      )}

      {/* Nhát chém lưỡi liềm chính */}
      {slash1Fade > 0 && (
        <Group opacity={slash1Fade}>
          <Path path={makeCrescent(a1x, a1y, b1x, b1y, mid1x, mid1y, 13)} color="rgba(249, 115, 22, 0.85)" />
          <Path path={makeCrescent(a1x, a1y, b1x, b1y, mid1x, mid1y, 7.5)} color="rgba(250, 204, 21, 0.96)" />
          <Path path={makeCrescent(a1x, a1y, b1x, b1y, mid1x, mid1y, 3.2)} color="#ffffff" />

          {/* Các tia gai vàng bùng tỏa tại tâm chém */}
          {age >= 0.04 &&
            SPIKE_ANGLES.map((ang, i) => {
              const rOut = (22 + (i % 3) * 12) * Math.min(1, age / 0.14);
              return (
                <Line
                  key={`ssw-spk-${i}`}
                  p1={vec(tx, ty)}
                  p2={vec(tx + Math.cos(ang) * rOut, ty + Math.sin(ang) * rOut)}
                  color={i % 2 === 0 ? 'rgba(253, 224, 71, 0.95)' : 'rgba(249, 115, 22, 0.9)'}
                  strokeWidth={3}
                  strokeCap="round"
                />
              );
            })}
        </Group>
      )}

      {/* Nhát chém chéo thứ 2 (chữ X) */}
      {slash2Fade > 0 && (
        <Group opacity={slash2Fade}>
          <Line p1={vec(a2x, a2y)} p2={vec(b2x, b2y)} color="rgba(249, 115, 22, 0.82)" strokeWidth={13} strokeCap="round" />
          <Line p1={vec(a2x, a2y)} p2={vec(b2x, b2y)} color="rgba(253, 224, 71, 0.95)" strokeWidth={7} strokeCap="round" />
          <Line p1={vec(a2x, a2y)} p2={vec(b2x, b2y)} color="#ffffff" strokeWidth={2.8} strokeCap="round" />
        </Group>
      )}

      {/* Vòng sóng xung kích lan tỏa */}
      {ringFade > 0 && (
        <Group>
          <Circle
            cx={tx}
            cy={ty}
            r={10 + ringProg * 36}
            color={`rgba(250, 204, 21, ${ringFade * 0.75})`}
            style="stroke"
            strokeWidth={4 * ringFade + 1}
          />
          <Circle
            cx={tx}
            cy={ty}
            r={6 + ringProg * 26}
            color={`rgba(56, 189, 248, ${ringFade * 0.65})`}
            style="stroke"
            strokeWidth={2.2 * ringFade + 0.8}
          />
        </Group>
      )}

      {/* Lóe sáng tâm va chạm + tia sao 4 cánh */}
      {flashFade > 0 && (
        <Group opacity={flashFade}>
          <Circle cx={tx} cy={ty} r={16 * flashFade} color="rgba(254, 240, 138, 0.7)" />
          <Circle cx={tx} cy={ty} r={9 * flashFade} color="#ffffff" />
          <Line p1={vec(tx - 24 * flashFade, ty)} p2={vec(tx + 24 * flashFade, ty)} color="#ffffff" strokeWidth={3 * flashFade} strokeCap="round" />
          <Line p1={vec(tx, ty - 24 * flashFade)} p2={vec(tx, ty + 24 * flashFade)} color="#ffffff" strokeWidth={3 * flashFade} strokeCap="round" />
        </Group>
      )}

      {/* Mảnh vỡ không gian hồng/tím/xanh/vàng bắn tỏa tứ phía */}
      {shatterFade > 0 && (
        <Group>
          {SHARD_ANGLES.map((ang, i) => {
            const c = SHARD_COLORS[i % SHARD_COLORS.length];
            const dist0 = 10 + shatterProg * (26 + (i % 3) * 12);
            const dist1 = dist0 + 8 + (1 - shatterProg) * 6;
            return (
              <Line
                key={`ssw-sh-${i}`}
                p1={vec(tx + Math.cos(ang) * dist0, ty + Math.sin(ang) * dist0)}
                p2={vec(tx + Math.cos(ang) * dist1, ty + Math.sin(ang) * dist1)}
                color={`rgba(${c}, ${shatterFade * 0.95})`}
                strokeWidth={3.5 * shatterFade + 1.2}
                strokeCap="round"
              />
            );
          })}
        </Group>
      )}
    </Group>
  );
};
