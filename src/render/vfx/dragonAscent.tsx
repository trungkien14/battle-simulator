import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { SkillCastEvent } from '../../sim/types';
import { ASCENT_SPLIT, dragonAscentMotion } from '../sprites';
import type { CastVfxRenderer } from './vfxTypes';

/** Giây bay lên + lao xuống (khớp dashDuration trong sim). Export để castLifetime.ts tính thời gian sống VFX. */
export const DA_CHARGE_DEFAULT = 0.85;
/** Giây nổ sau khi chạm đích. */
export const DA_EXPLOSION = 0.55;

/**
 * Dragon Ascent (Rayquaza) chuẩn anime, 3 pha nối liền:
 *  1) Bay vút lên: cột sáng xanh lục từ mặt đất tới thân rồng, dải gió xoắn, hào quang bọc thân; vòng cảnh báo hội tụ tại điểm rơi.
 *  2) Lao xuống: vệt năng lượng 4 lớp (xanh lục -> trắng) + vệt tốc độ song song, thân bọc trong quầng sáng chói lọi.
 *  3) Nổ: loé trắng, quả cầu lục bảo, cột sáng bắn lên trời, 3 sóng xung kích + vòng bụi, 10 luồng gió xoáy, nứt đất, mảnh vỡ bật tung.
 * Vị trí sprite lấy từ cùng hàm `dragonAscentMotion` với sprite nên VFX luôn bám đúng thân rồng. ~35 node Skia.
 */
function drawDragonAscent(ev: SkillCastEvent, age: number, now: number, key: string) {
  const T = ev.chargeDuration ?? DA_CHARGE_DEFAULT;
  const { x1, y1, x2, y2 } = ev;

  if (age < T) {
    const p = age / T;
    const m = dragonAscentMotion(x1, y1, x2, y2, p);
    const hx = x1 + m.ox; // tâm sprite (sprite vẽ tại u.y - 4 + dy)
    const hy = y1 - 4 + m.oy;
    const warnR = 30 - 16 * p; // vòng cảnh báo thu nhỏ dần tại điểm rơi
    const warn = (
      <>
        <Circle cx={x2} cy={y2} r={warnR} color={`rgba(52, 211, 153, ${0.35 + 0.5 * p})`} style="stroke" strokeWidth={2} />
        <Circle cx={x2} cy={y2} r={warnR * 0.45} color={`rgba(209, 250, 229, ${0.2 + 0.4 * p})`} />
      </>
    );

    if (m.phase === 'rise') {
      const q = m.q;
      const fade = 1 - q;
      return (
        <Group key={key}>
          {warn}
          {/* Bùng khí dưới đất lúc phóng */}
          <Circle cx={x1} cy={y1} r={10 + 34 * q} color={`rgba(167, 243, 208, ${fade * 0.8})`} style="stroke" strokeWidth={3} />
          <Circle cx={x1} cy={y1} r={16 * fade + 2} color={`rgba(52, 211, 153, ${fade * 0.6})`} />
          {/* Cột sáng xanh lục nối mặt đất lên thân rồng */}
          <Line p1={vec(x1, y1)} p2={vec(hx, hy + 8)} color="rgba(16, 185, 129, 0.35)" strokeWidth={24 - 8 * q} />
          <Line p1={vec(x1, y1)} p2={vec(hx, hy + 8)} color="rgba(110, 231, 183, 0.65)" strokeWidth={13 - 4 * q} />
          <Line p1={vec(x1, y1)} p2={vec(hx, hy + 8)} color="rgba(255, 255, 255, 0.9)" strokeWidth={4} />
          {/* Dải gió năng lượng xoắn quanh cột */}
          {[0, 1, 2, 3, 4, 5].map((k) => {
            const t = (k + 1) / 7;
            const py = y1 + (hy + 8 - y1) * t;
            const px = x1 + Math.sin(now * 20 + k * 1.3) * (12 - 5 * t);
            return <Circle key={`da-spin-${k}`} cx={px} cy={py} r={2.6} color={k % 2 === 0 ? 'rgba(209, 250, 229, 0.95)' : 'rgba(52, 211, 153, 0.9)'} />;
          })}
          {/* Hào quang bọc thân */}
          <Circle cx={hx} cy={hy} r={30 + Math.sin(now * 30) * 2} color="rgba(16, 185, 129, 0.35)" />
          <Circle cx={hx} cy={hy} r={20} color="rgba(110, 231, 183, 0.5)" />
          <Circle cx={hx} cy={hy} r={26 + 6 * q} color="rgba(255, 255, 255, 0.7)" style="stroke" strokeWidth={1.5} />
        </Group>
      );
    }

    // Pha lao xuống
    const q = m.q;
    const tm = dragonAscentMotion(x1, y1, x2, y2, Math.max(ASCENT_SPLIT, p - 0.14)); // điểm đuôi của vệt năng lượng
    const tx = x1 + tm.ox;
    const ty = y1 - 4 + tm.oy;
    const len = Math.hypot(hx - tx, hy - ty) || 1;
    const nx = -(hy - ty) / len; // pháp tuyến để dàn vệt tốc độ song song
    const ny = (hx - tx) / len;
    return (
      <Group key={key}>
        {warn}
        {/* Vệt năng lượng 4 lớp: xanh lục -> trắng chói */}
        <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(16, 185, 129, 0.4)" strokeWidth={36} />
        <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(52, 211, 153, 0.7)" strokeWidth={24} />
        <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(209, 250, 229, 0.95)" strokeWidth={12} />
        <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="#ffffff" strokeWidth={4} />
        {/* Vệt tốc độ song song */}
        {[-24, -14, 14, 24].map((off) => (
          <Line
            key={`da-sp-${off}`}
            p1={vec(tx + nx * off, ty + ny * off)}
            p2={vec(hx + nx * off * 0.3, hy + ny * off * 0.3)}
            color="rgba(255, 255, 255, 0.6)"
            strokeWidth={1.5}
          />
        ))}
        {/* Quầng sáng chói lọi bao bọc thân (sprite vẽ đè lên trên) */}
        <Circle cx={hx} cy={hy} r={36 + Math.sin(now * 40) * 3} color="rgba(16, 185, 129, 0.45)" />
        <Circle cx={hx} cy={hy} r={27} color="rgba(110, 231, 183, 0.6)" />
        <Circle cx={hx} cy={hy} r={20 + 30 * q} color={`rgba(255, 255, 255, ${0.25 * q + 0.1})`} />
        {/* Tia năng lượng xoáy quanh thân */}
        {[0, 1, 2, 3].map((k) => {
          const a = now * 30 + (k * Math.PI) / 2;
          return <Circle key={`da-orb-${k}`} cx={hx + Math.cos(a) * 26} cy={hy + Math.sin(a) * 26} r={3} color={k % 2 === 0 ? 'rgba(254, 249, 195, 0.95)' : 'rgba(52, 211, 153, 0.95)'} />;
        })}
      </Group>
    );
  }

  // Pha nổ tại điểm rơi
  const expAge = age - T;
  const ep = Math.min(1, expAge / DA_EXPLOSION);
  const fade = 1 - ep;
  const out = 1 - Math.pow(1 - ep, 2); // easeOut: bùng nhanh rồi chậm dần
  const flash = Math.max(0, 1 - expAge / 0.16); // loé trắng chói lóa ngay lúc chạm
  const R = 56 * (0.3 + 0.7 * out);
  return (
    <Group key={key}>
      <Circle cx={x2} cy={y2} r={34 + 46 * ep} color={`rgba(255, 255, 255, ${flash * flash * 0.95})`} />
      {/* Cột sáng bắn thẳng lên trời */}
      <Line p1={vec(x2, y2)} p2={vec(x2, y2 - 110 * out)} color={`rgba(52, 211, 153, ${fade * 0.55})`} strokeWidth={24 * fade + 2} />
      <Line p1={vec(x2, y2)} p2={vec(x2, y2 - 110 * out)} color={`rgba(255, 255, 255, ${fade * 0.9})`} strokeWidth={9 * fade + 1} />
      {/* Quả cầu nổ lục bảo */}
      <Circle cx={x2} cy={y2} r={R} color={`rgba(16, 185, 129, ${fade * 0.65})`} />
      <Circle cx={x2} cy={y2} r={R * 0.72} color={`rgba(110, 231, 183, ${fade * 0.8})`} />
      <Circle cx={x2} cy={y2} r={R * 0.42} color={`rgba(254, 249, 195, ${fade * 0.95})`} />
      {/* Sóng xung kích + vòng bụi mặt đất */}
      <Circle cx={x2} cy={y2} r={18 + 74 * out} color={`rgba(209, 250, 229, ${fade * 0.3})`} style="stroke" strokeWidth={8} />
      <Circle cx={x2} cy={y2} r={16 + 88 * out} color={`rgba(52, 211, 153, ${fade * 0.85})`} style="stroke" strokeWidth={5} />
      <Circle cx={x2} cy={y2} r={10 + 62 * out} color={`rgba(254, 249, 195, ${fade * 0.9})`} style="stroke" strokeWidth={3} />
      <Circle cx={x2} cy={y2} r={6 + 40 * out} color={`rgba(255, 255, 255, ${fade * 0.95})`} style="stroke" strokeWidth={2} />
      {/* Nứt đất */}
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k * Math.PI) / 3 + 0.3;
        const l = 14 + 44 * out;
        return <Line key={`da-cr-${k}`} p1={vec(x2, y2)} p2={vec(x2 + Math.cos(a) * l, y2 + Math.sin(a) * l * 0.8)} color={`rgba(6, 78, 59, ${fade * 0.9})`} strokeWidth={3} />;
      })}
      {/* 10 luồng gió xoáy quét ra ngoài */}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => {
        const a = (k * Math.PI * 2) / 10 + ep * 0.9;
        const r0 = 22 + 62 * out;
        const r1 = r0 + 20 + 8 * fade;
        return (
          <Line
            key={`da-wind-${k}`}
            p1={vec(x2 + Math.cos(a) * r0, y2 + Math.sin(a) * r0 * 0.8)}
            p2={vec(x2 + Math.cos(a) * r1, y2 + Math.sin(a) * r1 * 0.8)}
            color={`rgba(236, 253, 245, ${fade * 0.8})`}
            strokeWidth={2.5}
          />
        );
      })}
      {/* Mảnh vỡ / tia sáng bật tung */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const a = (k * Math.PI) / 4 + 0.35;
        const d = (10 + 58 * out) * (0.7 + (k % 3) * 0.18);
        const lift = Math.sin(ep * Math.PI) * 24 * (0.6 + (k % 2) * 0.4);
        return <Circle key={`da-deb-${k}`} cx={x2 + Math.cos(a) * d} cy={y2 + Math.sin(a) * d * 0.8 - lift} r={2.4 * fade + 0.4} color={k % 2 === 0 ? `rgba(254, 249, 195, ${fade})` : `rgba(52, 211, 153, ${fade})`} />;
      })}
    </Group>
  );
}

/** Đăng ký trong vfx/index.tsx: bọc hàm vẽ 3 pha cho khớp giao diện `CastVfxRenderer`. */
export const renderDragonAscent: CastVfxRenderer = ({ ev, age, now, keyBase }) => drawDragonAscent(ev, age, now, `da-${keyBase}`);
