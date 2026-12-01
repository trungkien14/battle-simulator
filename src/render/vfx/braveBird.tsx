import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Brave Bird: pha 1 (0 -> chargeDuration, mặc định 0.28s) bóng chim xanh lao từ (x1,y1) tới (x2,y2) kèm 4 vệt đuôi và 2 tia gió;
 * pha 2 (0.45s) nổ tại (x2,y2): sóng xanh, flash, vòng viền, 6 tia, 3 cung gió xoáy. Tổng = dashDur + impactDur; quá thì không vẽ (null).
 */
export const renderBraveBird: CastVfxRenderer = ({ ev, age, fade, keyBase }) => {
  // dashDur lấy từ chargeDuration (được set = dashDuration = 0.28s trong sim)
  const dashDur = ev.chargeDuration ?? 0.28;
  const impactDur = 0.45; // thời gian hiệu ứng nổ sau khi va chạm
  const totalBBDur = dashDur + impactDur;
  if (age < 0 || age > totalBBDur) return null;

  const bbdx = ev.x2 - ev.x1;
  const bbdy = ev.y2 - ev.y1;
  const bbdist = Math.hypot(bbdx, bbdy) || 1;
  const bbux = bbdx / bbdist; // unit vector dọc trục lao
  const bbuy = bbdy / bbdist;
  const bbnx = -bbuy; // unit vector vuông góc (cho vệt gió)
  const bbny = bbux;

  if (age < dashDur) {
    // === Phase 1: Dash — silhouette chim lao từ x1,y1 → x2,y2 ===
    const t = age / dashDur; // 0..1
    const cx = ev.x1 + bbdx * t;
    const cy = ev.y1 + bbdy * t;
    // Độ dài thân chim lao (world units), birdHalf = bán kính ngang
    const birdLen = 28;
    const birdHalf = 7;
    const headX = cx + bbux * birdLen * 0.5;
    const headY = cy + bbuy * birdLen * 0.5;
    const tailX = cx - bbux * birdLen * 0.5;
    const tailY = cy - bbuy * birdLen * 0.5;

    // Vệt đuôi năng lượng (trail): 4 segment mờ dần phía sau
    const trailSegs = [0.18, 0.32, 0.46, 0.62];
    const trailAlphas = [0.5, 0.35, 0.22, 0.1];

    return (
      <Group key={`bravebird-${keyBase}`}>
        {/* Trail năng lượng xanh lam phía sau */}
        {trailSegs.map((offset, ti) => {
          const tx = cx - bbux * birdLen * offset;
          const ty = cy - bbuy * birdLen * offset;
          return (
            <Line
              key={`trail-${ti}`}
              p1={vec(tx + bbnx * birdHalf * (1 - offset), ty + bbny * birdHalf * (1 - offset))}
              p2={vec(tx - bbnx * birdHalf * (1 - offset), ty - bbny * birdHalf * (1 - offset))}
              color={`rgba(147, 197, 253, ${trailAlphas[ti] * fade})`}
              strokeWidth={3 * (1 - offset * 0.6)}
            />
          );
        })}
        {/* Thân chim — bầu dục nhọn màu xanh lam đậm → trắng xanh */}
        <Line
          p1={vec(tailX + bbnx * birdHalf, tailY + bbny * birdHalf)}
          p2={vec(headX, headY)}
          color={`rgba(59, 130, 246, ${fade * 0.9})`}
          strokeWidth={birdHalf * 2}
        />
        <Line
          p1={vec(tailX - bbnx * birdHalf, tailY - bbny * birdHalf)}
          p2={vec(headX, headY)}
          color={`rgba(224, 242, 254, ${fade * 0.95})`}
          strokeWidth={birdHalf * 0.9}
        />
        {/* Tia sáng gió chạy song song hai bên thân */}
        {[-1, 1].map((side) => (
          <Line
            key={`wind-${side}`}
            p1={vec(cx - bbux * birdLen * 0.6 + bbnx * birdHalf * 2.2 * side, cy - bbuy * birdLen * 0.6 + bbny * birdHalf * 2.2 * side)}
            p2={vec(cx + bbux * birdLen * 0.3 + bbnx * birdHalf * 1.5 * side, cy + bbuy * birdLen * 0.3 + bbny * birdHalf * 1.5 * side)}
            color={`rgba(191, 219, 254, ${fade * 0.6})`}
            strokeWidth={1.5}
          />
        ))}
        {/* Mũi nhọn trắng sáng tại đầu chim */}
        <Circle cx={headX} cy={headY} r={3.5} color={`rgba(255, 255, 255, ${fade * 0.95})`} />
      </Group>
    );
  }

  // === Phase 2: Impact — vụ nổ + tia sáng + gió tại ev.x2, ev.y2 ===
  const impactAge = age - dashDur; // 0..impactDur
  const impactFade = Math.max(0, 1 - impactAge / impactDur);
  const baseR = ev.radius ?? 32;
  const outerR = baseR * (0.5 + (impactAge / impactDur) * 1.4);
  const innerR = baseR * (0.3 + (impactAge / impactDur) * 0.6);

  // 6 tia bắn tứ phía
  const rayAngles = [0, 60, 120, 180, 240, 300];
  const rayLen = baseR * (0.6 + (impactAge / impactDur) * 1.6);

  return (
    <Group key={`bravebird-${keyBase}`}>
      {/* Outer shockwave xanh lam mờ */}
      <Circle cx={ev.x2} cy={ev.y2} r={outerR} color={`rgba(147, 197, 253, ${impactFade * 0.4})`} />
      {/* Flash trắng xanh trung tâm */}
      <Circle cx={ev.x2} cy={ev.y2} r={innerR} color={`rgba(224, 242, 254, ${impactFade * 0.85})`} />
      {/* Ring viền trắng */}
      <Circle cx={ev.x2} cy={ev.y2} r={outerR * 0.75} color={`rgba(255, 255, 255, ${impactFade * 0.75})`} style="stroke" strokeWidth={2} />
      {/* Tia sáng bắn tứ phía */}
      {rayAngles.map((deg, ri) => {
        const rad = (deg * Math.PI) / 180;
        const rx = Math.cos(rad);
        const ry = Math.sin(rad);
        return (
          <Line
            key={`ray-${ri}`}
            p1={vec(ev.x2 + rx * innerR * 0.4, ev.y2 + ry * innerR * 0.4)}
            p2={vec(ev.x2 + rx * rayLen, ev.y2 + ry * rayLen)}
            color={ri % 2 === 0 ? `rgba(255,255,255,${impactFade * 0.9})` : `rgba(191,219,254,${impactFade * 0.75})`}
            strokeWidth={ri % 2 === 0 ? 2.5 : 1.8}
          />
        );
      })}
      {/* 3 arc gió xoáy ra ngoài */}
      {[0, 120, 240].map((startDeg, ai) => {
        const arcR = outerR * (0.5 + ai * 0.18);
        const aRad = (startDeg + impactAge * 180) * (Math.PI / 180);
        const ax1 = ev.x2 + Math.cos(aRad) * arcR;
        const ay1 = ev.y2 + Math.sin(aRad) * arcR;
        const ax2 = ev.x2 + Math.cos(aRad + 1.1) * arcR;
        const ay2 = ev.y2 + Math.sin(aRad + 1.1) * arcR;
        return (
          <Line
            key={`arc-${ai}`}
            p1={vec(ax1, ay1)}
            p2={vec(ax2, ay2)}
            color={`rgba(191, 219, 254, ${impactFade * 0.65})`}
            strokeWidth={2}
          />
        );
      })}
    </Group>
  );
};
