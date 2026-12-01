import React from 'react';
import { Circle, Group, Line, Rect, vec } from '@shopify/react-native-skia';
import { FS_CHARGE_SPLIT, FS_RISE_SPLIT, freezeShockMotion } from '../sprites';
import type { CastVfxRenderer } from './vfxTypes';

const SPARK_ANGLES = [0, 0.63, 1.26, 1.88, 2.51, 3.14, 3.77, 4.4, 5.03, 5.65];
const SPIKE_ANGLES = [-2.28, -1.57, -0.86]; // 3 gai băng khổng lồ vút lên từ tâm nổ
const GROUND_BOLTS = [
  { mx1: -26, my1: -2, mx2: -56, my2: 4, ex: -90, ey: 1 },
  { mx1: 26, my1: -2, mx2: 56, my2: 4, ex: 90, ey: 1 },
  { mx1: -22, my1: 6, mx2: -50, my2: 2, ex: -82, ey: 9 },
  { mx1: 22, my1: 6, mx2: 50, my2: 2, ex: 82, ey: 9 },
  { mx1: -18, my1: 12, mx2: -44, my2: 15, ex: -72, ey: 13 },
  { mx1: 18, my1: 12, mx2: 44, my2: 15, ex: 72, ey: 13 },
];
const DEBRIS = [
  { ang: -2.6, dist: 52, peak: 26, size: 9, rot: 0.4, ice: false },
  { ang: -2.1, dist: 44, peak: 38, size: 7, rot: 1.1, ice: true },
  { ang: -1.7, dist: 30, peak: 44, size: 8, rot: 0.7, ice: false },
  { ang: -1.3, dist: 34, peak: 42, size: 6, rot: 1.9, ice: true },
  { ang: -0.9, dist: 46, peak: 34, size: 9, rot: 0.2, ice: false },
  { ang: -0.5, dist: 54, peak: 22, size: 7, rot: 1.4, ice: true },
  { ang: -2.9, dist: 38, peak: 14, size: 6, rot: 2.2, ice: false },
  { ang: -0.2, dist: 40, peak: 14, size: 6, rot: 0.9, ice: true },
];
const MIST_PUFFS = [
  { ox: -36, oy: -12, r: 16 },
  { ox: -16, oy: -26, r: 18 },
  { ox: 0, oy: -32, r: 20 },
  { ox: 18, oy: -25, r: 17 },
  { ox: 36, oy: -12, r: 15 },
];

/**
 * VFX Freeze Shock (Black Kyurem) khớp video mẫu (không tối nền trời, không chớp nháy):
 * 1) Tụ điện: tia sét xanh lam quanh thân Black Kyurem trên mặt đất.
 * 2) Cầu băng & nhảy cao: quả cầu băng xanh lam rực sáng bao bọc, Black Kyurem vọt lên cao.
 * 3) Giáng xuống: lao mạnh kèm vệt năng lượng xuống đích (x2, y2).
 * 4) Nổ: 3 gai băng khổng lồ vút lên, sét lan mặt đất, vòm sóng xung kích trắng-xanh, mảnh đá/băng văng và sương băng.
 */
export const renderFreezeShock: CastVfxRenderer = ({ ev, age, maxAge, now, keyBase }) => {
  if (age < 0 || age > maxAge) return null;
  const chargeDur = ev.chargeDuration ?? 0.95;
  const rImpact = ev.radius ?? 55;

  if (age < chargeDur) {
    const p = age / chargeDur;
    const m = freezeShockMotion(ev.x1, ev.y1, ev.x2, ev.y2, p);
    const hx = ev.x1 + m.ox;
    const hy = ev.y1 - 4 + m.oy;

    // Pha 1: Tụ điện quanh thân trước khi bật nhảy
    if (m.phase === 'charge') {
      const q = m.q;
      const orbGrow = q > 0.55 ? (q - 0.55) / 0.45 : 0;
      return (
        <Group key={`fs-chg-${keyBase}`}>
          <Circle cx={hx} cy={hy} r={14 + 10 * q} color={`rgba(56, 189, 248, ${0.25 + 0.35 * q})`} />
          <Circle cx={hx} cy={hy} r={8 + 4 * q} color="rgba(224, 242, 254, 0.85)" />
          {[0, 1, 2, 3].map((i) => {
            const ang = i * (Math.PI / 2) + now * 16;
            const mx = hx + Math.cos(ang) * 16;
            const my = hy + Math.sin(ang) * 16;
            const ex = hx + Math.cos(ang + 0.45) * 28;
            const ey = hy + Math.sin(ang + 0.45) * 28;
            return (
              <Group key={`fs-elec-${i}`}>
                <Line p1={vec(hx, hy)} p2={vec(mx, my)} color="rgba(56, 189, 248, 0.95)" strokeWidth={2.5} />
                <Line p1={vec(mx, my)} p2={vec(ex, ey)} color="rgba(224, 242, 254, 0.95)" strokeWidth={1.6} />
              </Group>
            );
          })}
          {orbGrow > 0 && (
            <>
              <Circle cx={hx} cy={hy} r={14 + 22 * orbGrow} color={`rgba(125, 211, 252, ${0.45 * orbGrow})`} />
              <Circle cx={hx} cy={hy} r={14 + 22 * orbGrow} color={`rgba(224, 242, 254, ${0.8 * orbGrow})`} style="stroke" strokeWidth={2} />
            </>
          )}
        </Group>
      );
    }

    // Pha 2 & 3: Cầu băng khổng lồ bay lên cao rồi lao xuống
    const sphereR = m.phase === 'rise' ? 36 + 10 * m.q : 44 - 6 * m.q;
    const isDive = m.phase === 'dive';
    const tailP = isDive ? Math.max(FS_RISE_SPLIT, p - 0.12) : FS_CHARGE_SPLIT;
    const tm = freezeShockMotion(ev.x1, ev.y1, ev.x2, ev.y2, tailP);
    const tx = ev.x1 + tm.ox;
    const ty = ev.y1 - 4 + tm.oy;

    return (
      <Group key={`fs-air-${keyBase}`}>
        {/* Vòng định vị tại điểm giáng xuống */}
        <Circle
          cx={ev.x2}
          cy={ev.y2}
          r={isDive ? 32 - 16 * m.q : 32}
          color={`rgba(56, 189, 248, ${isDive ? 0.45 + 0.4 * m.q : 0.25})`}
          style="stroke"
          strokeWidth={2}
        />
        {/* Vệt năng lượng & tia sét khi lao xuống */}
        {isDive && (
          <>
            <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(56, 189, 248, 0.45)" strokeWidth={34} strokeCap="round" />
            <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(186, 230, 253, 0.8)" strokeWidth={18} strokeCap="round" />
            <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(255, 255, 255, 0.95)" strokeWidth={6} strokeCap="round" />
            {[-1, 1].map((side, i) => {
              const jx = (tx + hx) * 0.5 + side * (16 + 6 * Math.sin(now * 35 + i));
              const jy = (ty + hy) * 0.5;
              const bx = hx + side * 24;
              const by = hy - 14;
              return (
                <Group key={`fs-dive-bolt-${i}`}>
                  <Line p1={vec(tx + side * 8, ty)} p2={vec(jx, jy)} color="rgba(56, 189, 248, 0.95)" strokeWidth={4} />
                  <Line p1={vec(jx, jy)} p2={vec(bx, by)} color="rgba(224, 242, 254, 0.98)" strokeWidth={2.2} />
                </Group>
              );
            })}
          </>
        )}
        {/* Quả cầu băng khổng lồ bao bọc Black Kyurem */}
        <Circle cx={hx} cy={hy} r={sphereR + 10} color="rgba(56, 189, 248, 0.32)" />
        <Circle cx={hx} cy={hy} r={sphereR} color="rgba(125, 211, 252, 0.62)" />
        <Circle cx={hx} cy={hy} r={sphereR} color="rgba(224, 242, 254, 0.92)" style="stroke" strokeWidth={2.5} />
        {/* Tia sét & vân băng xoáy bên trong quả cầu */}
        {[0, 1, 2, 3].map((i) => {
          const ang = i * (Math.PI / 2) + now * 12;
          const rIn = sphereR * 0.25;
          const rMid = sphereR * 0.65;
          const rOut = sphereR * 0.95;
          return (
            <Group key={`fs-in-${i}`}>
              <Line
                p1={vec(hx + Math.cos(ang) * rIn, hy + Math.sin(ang) * rIn)}
                p2={vec(hx + Math.cos(ang + 0.4) * rMid, hy + Math.sin(ang + 0.4) * rMid)}
                color="rgba(255, 255, 255, 0.9)"
                strokeWidth={2}
              />
              <Line
                p1={vec(hx + Math.cos(ang + 0.4) * rMid, hy + Math.sin(ang + 0.4) * rMid)}
                p2={vec(hx + Math.cos(ang + 0.1) * rOut, hy + Math.sin(ang + 0.1) * rOut)}
                color="rgba(186, 230, 253, 0.85)"
                strokeWidth={1.6}
              />
            </Group>
          );
        })}
        {/* Hạt băng trắng bung quanh viền cầu */}
        {SPARK_ANGLES.map((a, i) => {
          const ang = a + now * 3.5;
          const dist = sphereR + 3 + ((i * 5 + Math.floor(now * 18)) % 9);
          return (
            <Circle
              key={`fs-sp-${i}`}
              cx={hx + Math.cos(ang) * dist}
              cy={hy + Math.sin(ang) * dist}
              r={i % 2 === 0 ? 2.2 : 1.5}
              color="rgba(240, 249, 255, 0.92)"
            />
          );
        })}
      </Group>
    );
  }

  // Pha 4: Va chạm & Vụ nổ băng giá
  const ep = Math.min(1, (age - chargeDur) / Math.max(0.1, maxAge - chargeDur));
  const alpha = Math.max(0, 1 - ep);
  const domeR = rImpact * (0.35 + 1.0 * Math.pow(ep, 0.55));
  const spikeFade = ep < 0.55 ? 1 - ep / 0.55 : 0;
  const boltFade = ep < 0.72 ? 1 - ep / 0.72 : 0;

  return (
    <Group key={`fs-boom-${keyBase}`}>
      {/* Vòm sóng xung kích trắng - xanh lam khổng lồ */}
      <Circle cx={ev.x2} cy={ev.y2} r={domeR} color={`rgba(186, 230, 253, ${alpha * 0.36})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={domeR} color={`rgba(240, 249, 255, ${alpha * 0.92})`} style="stroke" strokeWidth={3.2} />

      {/* 3 gai băng khổng lồ phóng chéo lên trời */}
      {spikeFade > 0 && SPIKE_ANGLES.map((ang, i) => {
        const len = rImpact * (1.25 + (i === 1 ? 0.2 : 0)) * Math.min(1, ep / 0.12 + 0.35);
        const ex = ev.x2 + Math.cos(ang) * len;
        const ey = ev.y2 + Math.sin(ang) * len;
        return (
          <Group key={`fs-spk-${i}`}>
            <Line p1={vec(ev.x2, ev.y2)} p2={vec(ex, ey)} color={`rgba(56, 189, 248, ${spikeFade * 0.75})`} strokeWidth={11 * spikeFade} strokeCap="round" />
            <Line p1={vec(ev.x2, ev.y2)} p2={vec(ex, ey)} color={`rgba(255, 255, 255, ${spikeFade * 0.95})`} strokeWidth={4.5 * spikeFade} strokeCap="round" />
          </Group>
        );
      })}

      {/* Cụm sương mù băng giá bốc lên */}
      {MIST_PUFFS.map((m, i) => {
        const mx = ev.x2 + m.ox * (0.4 + 0.8 * ep);
        const my = ev.y2 + m.oy * (0.3 + 0.9 * ep) - 10 * ep;
        return (
          <Circle
            key={`fs-mist-${i}`}
            cx={mx}
            cy={my}
            r={m.r * (0.6 + 0.5 * ep)}
            color={`rgba(125, 211, 252, ${alpha * 0.42})`}
          />
        );
      })}

      {/* Tia sét xanh lam lan tỏa mạnh trên mặt đất & xung quanh tâm nổ (vẽ đè lên vòm/sương) */}
      {boltFade > 0 && GROUND_BOLTS.map((b, i) => {
        const sc = Math.min(1, ep / 0.12 + 0.35);
        const x1 = ev.x2 + b.mx1 * sc;
        const y1 = ev.y2 + b.my1 * sc;
        const x2 = ev.x2 + b.mx2 * sc;
        const y2 = ev.y2 + b.my2 * sc;
        const x3 = ev.x2 + b.ex * sc;
        const y3 = ev.y2 + b.ey * sc;
        return (
          <Group key={`fs-gb-${i}`}>
            <Line p1={vec(ev.x2, ev.y2)} p2={vec(x1, y1)} color={`rgba(56, 189, 248, ${boltFade * 0.95})`} strokeWidth={4.5} strokeCap="round" />
            <Line p1={vec(x1, y1)} p2={vec(x2, y2)} color={`rgba(56, 189, 248, ${boltFade * 0.95})`} strokeWidth={4} strokeCap="round" />
            <Line p1={vec(x2, y2)} p2={vec(x3, y3)} color={`rgba(56, 189, 248, ${boltFade * 0.85})`} strokeWidth={3} strokeCap="round" />
            <Line p1={vec(ev.x2, ev.y2)} p2={vec(x1, y1)} color={`rgba(240, 249, 255, ${boltFade})`} strokeWidth={2} strokeCap="round" />
            <Line p1={vec(x1, y1)} p2={vec(x2, y2)} color={`rgba(240, 249, 255, ${boltFade})`} strokeWidth={1.8} strokeCap="round" />
            <Line p1={vec(x2, y2)} p2={vec(x3, y3)} color={`rgba(240, 249, 255, ${boltFade * 0.95})`} strokeWidth={1.4} strokeCap="round" />
          </Group>
        );
      })}

      {/* Mảnh đá và tảng băng vỡ văng ra rồi rơi xuống đất */}
      {DEBRIS.map((d, i) => {
        const travel = Math.min(1, ep * 1.35);
        const dx = ev.x2 + Math.cos(d.ang) * d.dist * travel;
        const dy = ev.y2 + Math.sin(d.ang) * d.dist * 0.35 * travel - Math.sin(travel * Math.PI) * d.peak;
        const s = d.size * (1 - ep * 0.25);
        return (
          <Group
            key={`fs-deb-${i}`}
            transform={[{ translateX: dx }, { translateY: dy }, { rotate: d.rot + ep * 1.5 }]}
          >
            <Rect
              x={-s / 2}
              y={-s / 2}
              width={s}
              height={s * 0.78}
              color={d.ice ? `rgba(186, 230, 253, ${alpha * 0.95})` : `rgba(226, 232, 240, ${alpha * 0.95})`}
            />
          </Group>
        );
      })}
    </Group>
  );
};
