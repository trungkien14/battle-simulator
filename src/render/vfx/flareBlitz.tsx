import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Flare Blitz: pha lao (0 -> chargeDuration, mặc định 0.24s) quả cầu lửa + đuôi lửa + tàn lửa bay từ (x1,y1) tới (x2,y2);
 * sau đó pha nổ (0.52s) tại (x2,y2): sóng nhiệt, vụ nổ nhiều lớp, 8 tia lửa, 4 cụm khói tro. `now` dùng cho độ rung/tàn lửa.
 */
export const renderFlareBlitz: CastVfxRenderer = ({ ev, age, now, keyBase }) => {
  const dashDur = ev.chargeDuration ?? 0.24;
  const expDur = 0.52;
  const angle = Math.atan2(ev.y2 - ev.y1, ev.x2 - ev.x1);
  const cosD = Math.cos(angle);
  const sinD = Math.sin(angle);
  const nxD = -sinD;
  const nyD = cosD;

  if (age < dashDur) {
    const p = Math.min(1, age / dashDur);
    const curX = ev.x1 + (ev.x2 - ev.x1) * p;
    const curY = ev.y1 + (ev.y2 - ev.y1) * p;

    // Chiều dài đuôi lửa kéo dài phía sau
    const tailLen = Math.min(Math.hypot(curX - ev.x1, curY - ev.y1), 50);
    const tailX = curX - cosD * tailLen;
    const tailY = curY - sinD * tailLen;

    return (
      <Group key={`fb-dash-${keyBase}`}>
        {/* 1. Dải đuôi lửa cuồn cuộn quét dài phía sau viên đạn lửa */}
        <Line p1={vec(tailX, tailY)} p2={vec(curX, curY)} color="rgba(220, 38, 38, 0.45)" strokeWidth={28} />
        <Line p1={vec(tailX, tailY)} p2={vec(curX, curY)} color="rgba(249, 115, 22, 0.75)" strokeWidth={18} />
        <Line p1={vec(tailX, tailY)} p2={vec(curX, curY)} color="rgba(253, 224, 71, 0.95)" strokeWidth={9} />
        <Line p1={vec(tailX, tailY)} p2={vec(curX, curY)} color="#ffffff" strokeWidth={3} />

        {/* 2. Quả cầu lửa / Viên đạn thú lửa khổng lồ bao bọc toàn thân Pokémon */}
        <Circle cx={curX} cy={curY} r={28 + Math.sin(now * 35) * 3} color="rgba(220, 38, 38, 0.65)" />
        <Circle cx={curX} cy={curY} r={22 + Math.sin(now * 25) * 2} color="rgba(249, 115, 22, 0.85)" />
        <Circle cx={curX} cy={curY} r={14} color="rgba(253, 224, 71, 0.95)" />
        <Circle cx={curX} cy={curY} r={7} color="#ffffff" />

        {/* Mũi nhọn đạn lửa lao về phía trước */}
        <Circle cx={curX + cosD * 22} cy={curY + sinD * 22} r={11} color="rgba(254, 240, 138, 0.95)" />
        <Circle cx={curX + cosD * 22} cy={curY + sinD * 22} r={5} color="#ffffff" />

        {/* Tàn lửa bay tản ngược về sau đuôi đạn lửa */}
        {[1, 2, 3, 4, 5].map((k) => {
          const sparkDist = k * 8 + ((now * 60) % 12);
          const spread = Math.sin(k * 1.7 + now * 15) * 10;
          return (
            <Circle
              key={`fb-tail-spark-${k}`}
              cx={curX - cosD * sparkDist + nxD * spread}
              cy={curY - sinD * sparkDist + nyD * spread}
              r={2.5}
              color="rgba(253, 224, 71, 0.9)"
            />
          );
        })}
      </Group>
    );
  }

  const expAge = age - dashDur;
  const ep = Math.min(1, expAge / expDur);
  const expFade = Math.sin((1 - ep) * Math.PI * 0.5);

  // 1. Sóng nhiệt khổng lồ lan tỏa
  const rHeat1 = 14 + 44 * ep;
  const rHeat2 = 10 + 32 * ep;

  // 2. Vụ nổ lửa lớn nhiều lớp
  const r = 46 * (0.35 + 0.65 * ep);

  return (
    <Group key={`fb-exp-${keyBase}`}>
      {/* Sóng nhiệt tỏa rộng kèm luồng nhiệt méo */}
      <Circle cx={ev.x2} cy={ev.y2} r={rHeat1} color={`rgba(254, 215, 170, ${(1 - ep) * 0.8})`} style="stroke" strokeWidth={3} />
      <Circle cx={ev.x2} cy={ev.y2} r={rHeat2} color={`rgba(251, 146, 60, ${(1 - ep) * 0.55})`} style="stroke" strokeWidth={2} />

      {/* Vụ nổ lửa lớn rực cháy */}
      <Circle cx={ev.x2} cy={ev.y2} r={r} color={`rgba(220, 38, 38, ${expFade * 0.55})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={r * 0.75} color={`rgba(249, 115, 22, ${expFade * 0.8})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={r * 0.45} color={`rgba(253, 224, 71, ${expFade * 0.95})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={11 * expFade} color="#ffffff" />

      {/* 8 tia lửa bùng nổ văng ra các hướng */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const ang = (k * Math.PI) / 4 + ep * 3;
        const d = r * (0.8 + 0.35 * ep);
        return (
          <Circle
            key={`fb-spark-${k}`}
            cx={ev.x2 + Math.cos(ang) * d}
            cy={ev.y2 + Math.sin(ang) * d}
            r={3.5 * expFade}
            color={`rgba(254, 240, 138, ${expFade * 0.95})`}
          />
        );
      })}

      {/* 3. Luồng khói tro dày đặc cuộn bốc lên cao */}
      {[0, 1, 2, 3].map((k) => {
        const smokeProg = ep;
        const smX = ev.x2 + Math.sin(k * 1.8 + 1) * 16 * smokeProg;
        const smY = ev.y2 - 8 - smokeProg * 32 + Math.cos(k * 1.5) * 8;
        const smR = 9 + 14 * smokeProg;
        return <Circle key={`fb-smoke-${k}`} cx={smX} cy={smY} r={smR} color={`rgba(55, 65, 81, ${(1 - smokeProg) * 0.6})`} />;
      })}
    </Group>
  );
};
