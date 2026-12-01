import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

const DNA_RAY_COLORS = [
  'rgba(244, 63, 94, 0.95)', // hồng
  'rgba(251, 146, 60, 0.95)', // cam
  'rgba(250, 204, 21, 0.95)', // vàng
  'rgba(52, 211, 153, 0.95)', // lục
  'rgba(56, 189, 248, 0.95)', // lam
  'rgba(168, 85, 247, 0.95)', // tím
  '#ffffff',
  'rgba(56, 189, 248, 0.95)',
];

/**
 * VFX Mega Evolution (1.4s): sóng xung kích + 12 tia sáng quanh người tung, biểu tượng Mega Stone DNA xoắn kép trên đầu
 * (8 tia ngũ sắc), và 4 ngọn lửa xanh neon ở khóe miệng Mega Charizard X. Phần kén năng lượng lúc gồng nằm riêng ở `megaCharging.tsx`.
 */
export const renderMegaEvolution: CastVfxRenderer = ({ ev, age, maxAge, fade, keyBase }) => {
  const mFade = fade;
  const burstProg = Math.min(1, age / maxAge);
  const shockR = 75 * (0.2 + 0.8 * burstProg);
  const iconY = ev.y1 - 36; // Vị trí biểu tượng Mega Stone DNA trên đỉnh đầu
  const iconAlpha = Math.sin(Math.min(1, age / (maxAge * 0.85)) * Math.PI);

  return (
    <Group key={`mega-${keyBase}`}>
      {/* 1. Sóng xung kích nổ bung ánh sáng bốc tỏa (Mega Burst Shockwave) */}
      <Circle
        cx={ev.x1}
        cy={ev.y1}
        r={shockR}
        color={`rgba(56, 189, 248, ${(1 - burstProg) * 0.75})`}
        style="stroke"
        strokeWidth={4.5 * (1 - burstProg)}
      />
      <Circle
        cx={ev.x1}
        cy={ev.y1}
        r={shockR * 0.7}
        color={`rgba(255, 255, 255, ${(1 - burstProg) * 0.9})`}
        style="stroke"
        strokeWidth={2.5 * (1 - burstProg)}
      />
      <Circle cx={ev.x1} cy={ev.y1} r={26 * (1 - burstProg * 0.5)} color={`rgba(255, 255, 255, ${(1 - burstProg) * 0.8})`} />

      {/* 12 Tia sáng bộc phát tỏa đa hướng */}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => {
        const ang = (k * Math.PI) / 6 + age * 6;
        const d = shockR * (0.8 + 0.3 * burstProg);
        return (
          <Line
            key={`m-burst-ray-${k}`}
            p1={vec(ev.x1, ev.y1)}
            p2={vec(ev.x1 + Math.cos(ang) * d, ev.y1 + Math.sin(ang) * d)}
            color={k % 2 === 0 ? `rgba(56, 189, 248, ${(1 - burstProg) * 0.95})` : `rgba(255, 255, 255, ${(1 - burstProg) * 0.95})`}
            strokeWidth={2.5 * (1 - burstProg)}
          />
        );
      })}

      {/* 2. BIỂU TƯỢNG MEGA STONE DNA HELIX TRÊN ĐỈNH ĐẦU */}
      {iconAlpha > 0 && (
        <Group opacity={iconAlpha}>
          {/* Hào quang rực rỡ bao quanh biểu tượng Mega */}
          <Circle cx={ev.x1} cy={iconY} r={16} color="rgba(255, 255, 255, 0.45)" />
          <Circle cx={ev.x1} cy={iconY} r={13} color="rgba(56, 189, 248, 0.55)" />

          {/* 8 Tia hào quang mặt trời ngũ sắc tỏa ra từ tâm biểu tượng */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
            const rayAng = (k * Math.PI) / 4 + age * 1.5;
            const rayLen = 14 + 10 * iconAlpha;
            return (
              <Line
                key={`dna-ray-${k}`}
                p1={vec(ev.x1, iconY)}
                p2={vec(ev.x1 + Math.cos(rayAng) * rayLen, iconY + Math.sin(rayAng) * rayLen)}
                color={DNA_RAY_COLORS[k]}
                strokeWidth={2}
              />
            );
          })}

          {/* Chuỗi xoắn kép DNA (Double Helix): 2 nhánh xoắn chữ S đan xen */}
          {/* Nhánh 1: Hồng Ruby (#f43f5e) */}
          <Line p1={vec(ev.x1 - 4.5, iconY - 9)} p2={vec(ev.x1 + 3.5, iconY - 3)} color="#f43f5e" strokeWidth={3} />
          <Line p1={vec(ev.x1 + 3.5, iconY - 3)} p2={vec(ev.x1 - 3.5, iconY + 3)} color="#f43f5e" strokeWidth={3} />
          <Line p1={vec(ev.x1 - 3.5, iconY + 3)} p2={vec(ev.x1 + 4.5, iconY + 9)} color="#f43f5e" strokeWidth={3} />

          {/* Nhánh 2: Xanh ngọc Cyan (#06b6d4) đan chéo */}
          <Line p1={vec(ev.x1 + 4.5, iconY - 9)} p2={vec(ev.x1 - 3.5, iconY - 3)} color="#06b6d4" strokeWidth={3} />
          <Line p1={vec(ev.x1 - 3.5, iconY - 3)} p2={vec(ev.x1 + 3.5, iconY + 3)} color="#06b6d4" strokeWidth={3} />
          <Line p1={vec(ev.x1 + 3.5, iconY + 3)} p2={vec(ev.x1 - 4.5, iconY + 9)} color="#06b6d4" strokeWidth={3} />

          {/* Lõi sáng trắng giao thoa ở tâm chuỗi DNA */}
          <Circle cx={ev.x1} cy={iconY} r={2.5} color="#ffffff" />
          <Circle cx={ev.x1} cy={iconY - 6} r={1.5} color="#ffffff" />
          <Circle cx={ev.x1} cy={iconY + 6} r={1.5} color="#ffffff" />
        </Group>
      )}

      {/* 3. Ngọn lửa xanh neon đặc trưng của Mega Charizard X bốc cháy hai bên khóe miệng */}
      {[0, 1, 2, 3].map((k) => {
        const flameSide = k % 2 === 0 ? -1 : 1;
        const flameProg = (age * 4 + k * 0.25) % 1;
        const fx = ev.x1 + flameSide * (12 + flameProg * 8);
        const fy = ev.y1 - 10 - flameProg * 22;
        const fR = 3.5 * (1 - flameProg) * mFade;
        return (
          <Group key={`mega-bluefire-${k}`}>
            <Circle cx={fx} cy={fy} r={fR} color="rgba(56, 189, 248, 0.85)" />
            <Circle cx={fx} cy={fy} r={fR * 0.55} color="#ffffff" />
          </Group>
        );
      })}
    </Group>
  );
};
