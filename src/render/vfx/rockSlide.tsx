import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/** 6 tảng đá rơi so le: (ox, oy) lệch quanh mục tiêu, delay = mốc bắt đầu rơi (0..1 của tổng thời gian), r = bán kính, ang = góc mảnh vỡ. */
const BOULDERS = [
  { ox: -22, oy: -14, delay: 0.1, r: 9, ang: 0.2 },
  { ox: 18, oy: -18, delay: 0.16, r: 11, ang: -0.4 },
  { ox: -6, oy: 12, delay: 0.22, r: 12, ang: 0.5 },
  { ox: 24, oy: 10, delay: 0.28, r: 8, ang: -0.3 },
  { ox: -28, oy: 16, delay: 0.35, r: 10, ang: 0.1 },
  { ox: 4, oy: -6, delay: 0.42, r: 13, ang: -0.2 },
];

/**
 * VFX Rock Slide: vùng cảnh báo dưới đất tại mục tiêu, 6 tảng đá tụ sáng rồi rơi tự do (ease bình phương) từ cao 140,
 * mỗi tảng nện đất văng 4 mảnh vỡ; từ ep >= 0.32 có sóng xung kích + 8 cụm bụi. Tiến độ `ep` = age/maxAge (0..1).
 */
export const renderRockSlide: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  const ep = Math.min(1, age / maxAge);
  const rImpact = ev.radius ?? 50;
  const targetX = ev.x2;
  const targetY = ev.y2;

  return (
    <Group key={`rock-slide-${keyBase}`}>
      {/* 1. Vùng cảnh báo triệu hồi dưới đất (Ground Warning Area) */}
      <Circle
        cx={targetX}
        cy={targetY}
        r={rImpact * (0.8 + 0.2 * Math.sin(ep * Math.PI * 4))}
        color={`rgba(217, 119, 6, ${Math.max(0, 0.4 * (1 - ep))})`}
      />
      <Circle cx={targetX} cy={targetY} r={rImpact} color={`rgba(245, 158, 11, ${Math.max(0, 0.7 * (1 - ep))})`} style="stroke" strokeWidth={2} />

      {/* 2. Hàng loạt tảng đá phát sáng từ trên cao lao xuống */}
      {BOULDERS.map((b, bi) => {
        const endX = targetX + b.ox;
        const endY = targetY + b.oy;
        const startY = endY - 140;
        const fallDuration = 0.24;

        if (ep < b.delay) {
          // Pha tụ lực & phát sáng nhẹ trước khi rơi
          const glowP = ep / b.delay;
          const glowAlpha = Math.sin(glowP * Math.PI) * 0.85;
          return (
            <Group key={`rock-glow-${bi}`}>
              <Circle cx={endX} cy={startY + 15} r={b.r * 1.5} color={`rgba(251, 191, 36, ${glowAlpha * 0.4})`} />
              <Circle cx={endX} cy={startY + 15} r={b.r} color={`rgba(120, 53, 15, ${glowAlpha})`} />
              <Circle cx={endX - 2} cy={startY + 13} r={b.r * 0.5} color={`rgba(254, 240, 138, ${glowAlpha * 0.9})`} />
            </Group>
          );
        }

        const fallP = Math.min(1, (ep - b.delay) / fallDuration);
        if (fallP < 1) {
          // Rơi tự do gia tốc trọng trường
          const fallEase = fallP * fallP;
          const curX = endX;
          const curY = startY + (endY - startY) * fallEase;
          return (
            <Group key={`rock-fall-${bi}`}>
              {/* Vệt tốc độ rơi */}
              <Line p1={vec(curX, curY - 24)} p2={vec(curX, curY)} color="rgba(245, 158, 11, 0.65)" strokeWidth={b.r * 1.2} />
              <Line p1={vec(curX, curY - 32)} p2={vec(curX, curY)} color="rgba(254, 243, 199, 0.85)" strokeWidth={b.r * 0.6} />
              {/* Tảng đá phát sáng */}
              <Circle cx={curX} cy={curY} r={b.r} color="rgba(92, 45, 12, 0.95)" />
              <Circle cx={curX - 2} cy={curY - 2} r={b.r * 0.7} color="rgba(180, 83, 9, 0.9)" />
              <Circle cx={curX - 3} cy={curY - 3} r={b.r * 0.35} color="rgba(253, 224, 71, 0.95)" />
            </Group>
          );
        }

        // Đã va chạm xuống đất: Tảng đá nện đất + văng mảnh vỡ
        const hitAge = ep - (b.delay + fallDuration);
        const hitFade = Math.max(0, 1 - hitAge / (1 - (b.delay + fallDuration)));
        return (
          <Group key={`rock-landed-${bi}`}>
            {/* Vết va đập tảng đá trên đất */}
            <Circle cx={endX} cy={endY} r={b.r * 0.9} color={`rgba(69, 26, 3, ${hitFade * 0.85})`} />
            <Circle cx={endX - 2} cy={endY - 2} r={b.r * 0.55} color={`rgba(146, 64, 14, ${hitFade * 0.9})`} />
            {/* Mảnh vỡ đá văng ra */}
            {[0, 1, 2, 3].map((si) => {
              const sAng = (si * Math.PI) / 2 + b.ang;
              const sDist = b.r * (1 + hitAge * 3.5);
              return (
                <Circle
                  key={`rock-shard-${bi}-${si}`}
                  cx={endX + Math.cos(sAng) * sDist}
                  cy={endY + Math.sin(sAng) * sDist}
                  r={2.2 * hitFade}
                  color={`rgba(120, 53, 15, ${hitFade})`}
                />
              );
            })}
          </Group>
        );
      })}

      {/* 3. Bụi mù cuồn cuộn bốc lên kèm sóng chấn động mặt đất */}
      {ep >= 0.32 && (
        <Group>
          {/* Sóng xung kích lở đá */}
          <Circle
            cx={targetX}
            cy={targetY}
            r={15 + rImpact * ((ep - 0.32) / 0.68)}
            color={`rgba(245, 158, 11, ${(1 - ep) * 0.75})`}
            style="stroke"
            strokeWidth={3}
          />
          {/* Bụi mù đất đá (Dust clouds) */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((di) => {
            const dAng = (di * Math.PI) / 4 + di * 0.2;
            const dDist = 12 + (rImpact - 8) * ((ep - 0.32) / 0.68);
            const dustX = targetX + Math.cos(dAng) * dDist;
            const dustY = targetY + Math.sin(dAng) * (dDist * 0.75);
            return (
              <Circle
                key={`dust-${di}`}
                cx={dustX}
                cy={dustY}
                r={(6 + (di % 3) * 3) * (1 - (ep - 0.32) * 0.5)}
                color={`rgba(214, 211, 209, ${Math.max(0, (1 - ep) * 0.65)})`}
              />
            );
          })}
        </Group>
      )}
    </Group>
  );
};
