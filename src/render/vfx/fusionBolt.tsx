import React from 'react';
import { Circle, Group, Line, Rect, vec } from '@shopify/react-native-skia';
import { FB_RISE_SPLIT, fusionBoltMotion } from '../sprites';
import type { CastVfxRenderer } from './vfxTypes';

const HELIX_STEPS = [0, 1, 2, 3, 4, 5, 6, 7];
const SPEED_LINES = [
  { oy: -24, w: 38, ox: -16 },
  { oy: -14, w: 52, ox: 8 },
  { oy: -4, w: 46, ox: -12 },
  { oy: 6, w: 36, ox: 14 },
  { oy: 15, w: 28, ox: -6 },
];
const FORK_BRANCHES = [
  { startFrac: 0.22, midX: -32, midY: -135, endX: -58, endY: -72 },
  { startFrac: 0.35, midX: 34, midY: -112, endX: 62, endY: -54 },
  { startFrac: 0.55, midX: -40, midY: -68, endX: -68, endY: -16 },
  { startFrac: 0.68, midX: 38, midY: -48, endX: 66, endY: -6 },
];
const GROUND_BOLTS = [
  { midX: -28, midY: -4, endX: -62, endY: 5 },
  { midX: 28, midY: -4, endX: 62, endY: 5 },
  { midX: -22, midY: 7, endX: -50, endY: 14 },
  { midX: 22, midY: 7, endX: 50, endY: 14 },
];
const DEBRIS = [
  { ang: -2.7, dist: 48, peak: 22, size: 8, rot: 0.4 },
  { ang: -2.2, dist: 40, peak: 34, size: 7, rot: 1.1 },
  { ang: -1.7, dist: 28, peak: 38, size: 7, rot: 0.7 },
  { ang: -1.3, dist: 32, peak: 36, size: 6, rot: 1.8 },
  { ang: -0.9, dist: 42, peak: 30, size: 8, rot: 0.2 },
  { ang: -0.4, dist: 50, peak: 20, size: 7, rot: 1.4 },
];
const SPARKS = [
  { ang: -2.9, dist: 64, lift: 24, r: 2.6 },
  { ang: -2.5, dist: 56, lift: 42, r: 2.2 },
  { ang: -2.1, dist: 48, lift: 56, r: 2.8 },
  { ang: -1.8, dist: 34, lift: 64, r: 2.0 },
  { ang: -1.4, dist: 38, lift: 62, r: 2.5 },
  { ang: -1.0, dist: 50, lift: 52, r: 2.2 },
  { ang: -0.6, dist: 60, lift: 38, r: 2.7 },
  { ang: -0.2, dist: 66, lift: 20, r: 2.1 },
  { ang: 0.3, dist: 58, lift: 10, r: 2.4 },
  { ang: 0.8, dist: 44, lift: 8, r: 1.9 },
  { ang: 2.3, dist: 46, lift: 10, r: 2.3 },
  { ang: 2.8, dist: 60, lift: 14, r: 2.0 },
  { ang: -2.3, dist: 72, lift: 30, r: 1.8 },
  { ang: -1.5, dist: 52, lift: 70, r: 2.4 },
  { ang: -0.8, dist: 70, lift: 32, r: 1.9 },
  { ang: -0.35, dist: 42, lift: 46, r: 2.5 },
];

/**
 * VFX Fusion Bolt (Black Kyurem) khớp video mẫu (không tối nền trời, không chớp nháy):
 * 1) Tụ điện: luồng sét xanh cyan xoắn quanh thân Black Kyurem.
 * 2) Lướt vệt & Giáng xuống: vệt tốc độ ngang khi biến mất lên cao, rồi lao xuống kèm vệt điện.
 * 3) Cột sét xoắn kép từ trời: 2 dải sét trắng-cyan xoắn kép giáng thẳng xuống tâm + nhánh sét rẽ nhánh.
 * 4) Nổ mặt đất & Hạt điện: sóng xung kích, sét lan mặt đất, mảnh đá văng và hạt điện phát sáng bung tỏa.
 */
export const renderFusionBolt: CastVfxRenderer = ({ ev, age, maxAge, now, keyBase }) => {
  if (age < 0 || age > maxAge) return null;
  const chargeDur = ev.chargeDuration ?? 0.72;
  const rImpact = ev.radius ?? 62;

  if (age < chargeDur) {
    const p = age / chargeDur;
    const m = fusionBoltMotion(ev.x1, ev.y1, ev.x2, ev.y2, p);
    const hx = ev.x1 + m.ox;
    const hy = ev.y1 - 4 + m.oy;

    // Pha 1: Tụ điện quanh thân
    if (m.phase === 'charge') {
      const q = m.q;
      return (
        <Group key={`fb-chg-${keyBase}`}>
          <Circle cx={hx} cy={hy} r={14 + 10 * q} color={`rgba(34, 211, 238, ${0.26 + 0.32 * q})`} />
          <Circle cx={hx} cy={hy} r={7 + 4 * q} color="rgba(224, 242, 254, 0.85)" />
          {[0, 1, 2, 3, 4].map((i) => {
            const ang = i * ((Math.PI * 2) / 5) + now * 18;
            const mx = hx + Math.cos(ang) * 16;
            const my = hy + Math.sin(ang) * 14;
            const ex = hx + Math.cos(ang + 0.55) * 30;
            const ey = hy + Math.sin(ang + 0.55) * 24;
            return (
              <Group key={`fb-c-${i}`}>
                <Line p1={vec(hx, hy)} p2={vec(mx, my)} color="rgba(34, 211, 238, 0.95)" strokeWidth={2.6} />
                <Line p1={vec(mx, my)} p2={vec(ex, ey)} color="rgba(236, 254, 255, 0.95)" strokeWidth={1.6} />
              </Group>
            );
          })}
        </Group>
      );
    }

    // Pha 2: Lướt vệt tốc độ lên cao rồi giáng xuống đích
    const isDive = m.phase === 'dive';
    const tailP = isDive ? Math.max(FB_RISE_SPLIT, p - 0.14) : p;
    const tm = fusionBoltMotion(ev.x1, ev.y1, ev.x2, ev.y2, tailP);
    const tx = ev.x1 + tm.ox;
    const ty = ev.y1 - 4 + tm.oy;

    return (
      <Group key={`fb-air-${keyBase}`}>
        {!isDive && SPEED_LINES.map((sl, i) => {
          const sx = hx + sl.ox - sl.w * 0.5;
          const sy = hy + sl.oy;
          return (
            <Line
              key={`fb-sl-${i}`}
              p1={vec(sx, sy)}
              p2={vec(sx + sl.w, sy)}
              color={`rgba(103, 232, 249, ${0.65 * (1 - m.q * 0.4)})`}
              strokeWidth={2.2}
            />
          );
        })}
        {isDive && (
          <>
            <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(34, 211, 238, 0.5)" strokeWidth={24} strokeCap="round" />
            <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(224, 242, 254, 0.92)" strokeWidth={8} strokeCap="round" />
          </>
        )}
        <Circle cx={hx} cy={hy} r={22} color="rgba(34, 211, 238, 0.35)" />
        <Circle cx={hx} cy={hy} r={12} color="rgba(236, 254, 255, 0.88)" />
      </Group>
    );
  }

  // Pha 3 & 4: Cột sét xoắn kép từ trời + Nổ mặt đất + Mảnh vỡ + Hạt điện
  const ep = Math.min(1, (age - chargeDur) / Math.max(0.1, maxAge - chargeDur));
  const alpha = Math.max(0, 1 - ep);
  const boltFade = ep < 0.58 ? 1 - ep / 0.58 : 0;
  const strikeFrac = Math.min(1, ep / 0.07);
  const skyTopY = ev.y2 - 220;
  const ringR = rImpact * (0.38 + 0.95 * Math.pow(ep, 0.5));

  return (
    <Group key={`fb-boom-${keyBase}`}>
      {/* Cột sét xoắn kép khổng lồ giáng từ trên trời */}
      {boltFade > 0 && (
        <Group>
          {HELIX_STEPS.map((step) => {
            const t0 = (step / HELIX_STEPS.length) * strikeFrac;
            const t1 = ((step + 1) / HELIX_STEPS.length) * strikeFrac;
            const y0 = skyTopY + (ev.y2 - skyTopY) * t0;
            const y1 = skyTopY + (ev.y2 - skyTopY) * t1;
            const amp0 = (1 - t0 * 0.55) * 18;
            const amp1 = (1 - t1 * 0.55) * 18;
            const ph0 = t0 * Math.PI * 3.2 - now * 14;
            const ph1 = t1 * Math.PI * 3.2 - now * 14;

            const ax0 = ev.x2 + Math.sin(ph0) * amp0;
            const ax1 = ev.x2 + Math.sin(ph1) * amp1;
            const bx0 = ev.x2 + Math.sin(ph0 + Math.PI) * amp0;
            const bx1 = ev.x2 + Math.sin(ph1 + Math.PI) * amp1;

            return (
              <Group key={`fb-hx-${step}`}>
                <Line p1={vec(ax0, y0)} p2={vec(ax1, y1)} color={`rgba(34, 211, 238, ${boltFade * 0.72})`} strokeWidth={11 * boltFade} strokeCap="round" />
                <Line p1={vec(ax0, y0)} p2={vec(ax1, y1)} color={`rgba(255, 255, 255, ${boltFade * 0.96})`} strokeWidth={4.5 * boltFade} strokeCap="round" />
                <Line p1={vec(bx0, y0)} p2={vec(bx1, y1)} color={`rgba(56, 189, 248, ${boltFade * 0.68})`} strokeWidth={9.5 * boltFade} strokeCap="round" />
                <Line p1={vec(bx0, y0)} p2={vec(bx1, y1)} color={`rgba(240, 253, 255, ${boltFade * 0.92})`} strokeWidth={3.8 * boltFade} strokeCap="round" />
              </Group>
            );
          })}

          {/* Nhánh sét phụ rẽ nhánh từ cột sét chính */}
          {FORK_BRANCHES.map((fb, i) => {
            const sy = skyTopY + (ev.y2 - skyTopY) * fb.startFrac;
            const mx = ev.x2 + fb.midX * strikeFrac;
            const my = ev.y2 + fb.midY;
            const ex = ev.x2 + fb.endX * strikeFrac;
            const ey = ev.y2 + fb.endY;
            return (
              <Group key={`fb-fk-${i}`}>
                <Line p1={vec(ev.x2, sy)} p2={vec(mx, my)} color={`rgba(34, 211, 238, ${boltFade * 0.85})`} strokeWidth={3.2} />
                <Line p1={vec(ev.x2, sy)} p2={vec(mx, my)} color={`rgba(255, 255, 255, ${boltFade * 0.95})`} strokeWidth={1.4} />
                <Line p1={vec(mx, my)} p2={vec(ex, ey)} color={`rgba(103, 232, 249, ${boltFade * 0.8})`} strokeWidth={2.2} />
                <Line p1={vec(mx, my)} p2={vec(ex, ey)} color={`rgba(255, 255, 255, ${boltFade * 0.9})`} strokeWidth={1.0} />
              </Group>
            );
          })}
        </Group>
      )}

      {/* Quầng nổ điện tại tâm & vòng sóng xung kích mặt đất */}
      <Circle cx={ev.x2} cy={ev.y2} r={ringR * 0.72} color={`rgba(34, 211, 238, ${alpha * 0.42})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={ringR * 0.38} color={`rgba(236, 254, 255, ${alpha * 0.78})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={ringR} color={`rgba(165, 243, 252, ${alpha * 0.92})`} style="stroke" strokeWidth={3} />

      {/* Tia sét lan trên mặt đất */}
      {GROUND_BOLTS.map((gb, i) => {
        const sc = Math.min(1, ep / 0.12 + 0.35);
        const mx = ev.x2 + gb.midX * sc;
        const my = ev.y2 + gb.midY * sc;
        const ex = ev.x2 + gb.endX * sc;
        const ey = ev.y2 + gb.endY * sc;
        return (
          <Group key={`fb-gb-${i}`}>
            <Line p1={vec(ev.x2, ev.y2)} p2={vec(mx, my)} color={`rgba(34, 211, 238, ${alpha * 0.9})`} strokeWidth={3.2} />
            <Line p1={vec(mx, my)} p2={vec(ex, ey)} color={`rgba(236, 254, 255, ${alpha * 0.95})`} strokeWidth={2.0} />
          </Group>
        );
      })}

      {/* Mảnh đá vỡ văng khỏi hố nổ */}
      {DEBRIS.map((d, i) => {
        const travel = Math.min(1, ep * 1.45);
        const dx = ev.x2 + Math.cos(d.ang) * d.dist * travel;
        const dy = ev.y2 + Math.sin(d.ang) * d.dist * 0.35 * travel - Math.sin(travel * Math.PI) * d.peak;
        const s = d.size * (1 - ep * 0.25);
        return (
          <Group
            key={`fb-deb-${i}`}
            transform={[{ translateX: dx }, { translateY: dy }, { rotate: d.rot + ep * 1.6 }]}
          >
            <Rect x={-s / 2} y={-s / 2} width={s} height={s * 0.76} color={`rgba(203, 213, 225, ${alpha * 0.92})`} />
          </Group>
        );
      })}

      {/* Hạt điện phát sáng bung tỏa và bay lên */}
      {SPARKS.map((sp, i) => {
        const travel = Math.pow(ep, 0.65);
        const sx = ev.x2 + Math.cos(sp.ang) * sp.dist * travel;
        const sy = ev.y2 + Math.sin(sp.ang) * sp.dist * 0.42 * travel - sp.lift * travel;
        return (
          <Group key={`fb-sp-${i}`}>
            <Circle cx={sx} cy={sy} r={sp.r * 2.2} color={`rgba(34, 211, 238, ${alpha * 0.45})`} />
            <Circle cx={sx} cy={sy} r={sp.r} color={`rgba(255, 255, 255, ${alpha * 0.95})`} />
          </Group>
        );
      })}
    </Group>
  );
};
