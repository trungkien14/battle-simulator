import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Dragon Claw: 2 pha. Pha 1 (0 -> 0.22s) 3 vệt vuốt cyan/trắng chém chéo 45° từ trên xuống qua mục tiêu.
 * Pha 2 (từ 0.10s) star-burst flash + 3 vết cào lưu lại + 8 mảnh năng lượng bắn ra. Vẽ quanh (x2, y2) của mục tiêu.
 */
export const renderDragonClaw: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  const clawFade = Math.sin((age / maxAge) * Math.PI);
  const dirSign = ev.x2 >= ev.x1 ? 1 : -1;

  // Góc chém chéo kinh điển của Dragon Claw: chém chéo từ trên xuống dưới (Diagonal 45° Slash)
  const slashDirX = dirSign * 0.707; // cos(45°)
  const slashDirY = 0.707; // sin(45°) luôn chém từ trên xuống
  const perpDirX = -0.707; // vector vuông góc để dàn 3 vệt móng song song
  const perpDirY = dirSign * 0.707;

  // Pha 1 (0 -> 0.22s): Vung 3 lưỡi vuốt rồng chém quét chéo cực nhanh
  const isSlashing = age < 0.22;
  const slashProg = Math.min(1, age / 0.16);

  // Pha 2 (0.10s -> maxAge): Va chạm Star Burst flash + 3 vết cào xé sâu chéo người
  const hasImpact = age >= 0.1;
  const impactAge = age - 0.1;
  const impactDur = maxAge - 0.1;
  const impactProg = Math.min(1, impactAge / impactDur);
  const impactFade = Math.sin(impactProg * Math.PI);
  const starFlash = Math.max(0, 1 - impactAge / 0.25); // Lóe sáng cực mạnh bao trùm mục tiêu

  return (
    <Group key={`claw-${keyBase}`}>
      {/* 1. Pha vung cào: 3 vệt móng vuốt rồng khổng lồ chém chéo quét qua mục tiêu */}
      {isSlashing && (
        <Group opacity={clawFade}>
          {[-15, 0, 15].map((offset, i) => {
            const halfLen = i === 1 ? 40 : 32;
            const mx = ev.x2 + offset * perpDirX;
            const my = ev.y2 + offset * perpDirY;
            // Điểm đầu phía trên
            const p1x = mx - slashDirX * halfLen;
            const p1y = my - slashDirY * halfLen;
            // Điểm quét tiến dần xuống phía dưới
            const curP2x = p1x + slashDirX * halfLen * 2 * slashProg;
            const curP2y = p1y + slashDirY * halfLen * 2 * slashProg;

            return (
              <Group key={`slash-claw-${i}`}>
                {/* Lớp hào quang xanh ngọc / cyan rực rỡ cực dày */}
                <Line p1={vec(p1x, p1y)} p2={vec(curP2x, curP2y)} color="rgba(6, 182, 212, 0.85)" strokeWidth={10} />
                {/* Lưỡi móng vuốt lam ngọc sáng */}
                <Line p1={vec(p1x, p1y)} p2={vec(curP2x, curP2y)} color="rgba(165, 243, 252, 0.95)" strokeWidth={5.5} />
                {/* Lõi móng vuốt trắng tuyết sắc bén chói lòa */}
                <Line p1={vec(p1x, p1y)} p2={vec(curP2x, curP2y)} color="#ffffff" strokeWidth={2.2} />
                {/* Mũi nhọn móng vuốt lóe sáng */}
                <Circle cx={curP2x} cy={curP2y} r={4.5} color="#ffffff" />
              </Group>
            );
          })}
        </Group>
      )}

      {/* 2. Pha trúng đích: Star Burst Flash cực sáng + 3 vết cào xé toạc chéo người + tia năng lượng rồng */}
      {hasImpact && (
        <Group opacity={impactFade}>
          {/* Ba vết cào móng vuốt khổng lồ chém chéo sâu qua cơ thể đối thủ */}
          {[-15, 0, 15].map((offset, i) => {
            const halfLen = i === 1 ? 42 : 33;
            const mx = ev.x2 + offset * perpDirX;
            const my = ev.y2 + offset * perpDirY;
            const p1x = mx - slashDirX * halfLen;
            const p1y = my - slashDirY * halfLen;
            const p2x = mx + slashDirX * halfLen;
            const p2y = my + slashDirY * halfLen;

            return (
              <Group key={`impact-scratch-${i}`}>
                {/* Hào quang vệt cào xanh cyan chuyển sang tím lam nhẹ */}
                <Line p1={vec(p1x, p1y)} p2={vec(p2x, p2y)} color={`rgba(6, 182, 212, ${0.85 * impactFade})`} strokeWidth={9} />
                <Line p1={vec(p1x, p1y)} p2={vec(p2x, p2y)} color={`rgba(165, 243, 252, ${0.95 * impactFade})`} strokeWidth={5} />
                {/* Lõi vết cào trắng tinh sáng rực */}
                <Line
                  p1={vec(p1x + slashDirX * 3, p1y + slashDirY * 3)}
                  p2={vec(p2x - slashDirX * 3, p2y - slashDirY * 3)}
                  color="#ffffff"
                  strokeWidth={2.2}
                />
              </Group>
            );
          })}

          {/* Vụ nổ chớp sáng Star Burst Flash cực lớn tại điểm va chạm */}
          {starFlash > 0 && (
            <Group opacity={starFlash}>
              {/* Quầng sáng trắng chói lòa trung tâm bao trùm cơ thể đối thủ */}
              <Circle cx={ev.x2} cy={ev.y2} r={28 * starFlash} color="#ffffff" />
              <Circle cx={ev.x2} cy={ev.y2} r={42 * starFlash} color="rgba(6, 182, 212, 0.7)" />

              {/* 4 tia chớp sáng hình ngôi sao lens flare xé không gian vút dài */}
              <Line
                p1={vec(ev.x2 - 50 * starFlash, ev.y2)}
                p2={vec(ev.x2 + 50 * starFlash, ev.y2)}
                color="#ffffff"
                strokeWidth={4.5 * starFlash}
              />
              <Line
                p1={vec(ev.x2, ev.y2 - 50 * starFlash)}
                p2={vec(ev.x2, ev.y2 + 50 * starFlash)}
                color="#ffffff"
                strokeWidth={4.5 * starFlash}
              />
              <Line
                p1={vec(ev.x2 - 36 * starFlash, ev.y2 - 36 * starFlash)}
                p2={vec(ev.x2 + 36 * starFlash, ev.y2 + 36 * starFlash)}
                color="rgba(165, 243, 252, 0.95)"
                strokeWidth={3 * starFlash}
              />
              <Line
                p1={vec(ev.x2 - 36 * starFlash, ev.y2 + 36 * starFlash)}
                p2={vec(ev.x2 + 36 * starFlash, ev.y2 - 36 * starFlash)}
                color="rgba(165, 243, 252, 0.95)"
                strokeWidth={3 * starFlash}
              />
            </Group>
          )}

          {/* 8 tia mảnh vụn năng lượng rồng vỡ vụn bắn ra các hướng */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
            const spAng = (k * Math.PI) / 4 + 0.3;
            const spDist = 14 + 35 * impactProg;
            const sx = ev.x2 + Math.cos(spAng) * spDist;
            const sy = ev.y2 + Math.sin(spAng) * spDist;
            return (
              <Line
                key={`claw-sp-${k}`}
                p1={vec(ev.x2 + Math.cos(spAng) * (spDist - 8), ev.y2 + Math.sin(spAng) * (spDist - 8))}
                p2={vec(sx, sy)}
                color={k % 2 === 0 ? 'rgba(165, 243, 252, 0.95)' : '#ffffff'}
                strokeWidth={2.4 * impactFade}
              />
            );
          })}
        </Group>
      )}
    </Group>
  );
};
