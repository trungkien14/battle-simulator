import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Sacred Fire (Ho-oh), 3 pha: (1) tụ lực quanh thân + quả cầu lửa nén tại mỏ (chargeDuration, mặc định 0.25s);
 * (2) bay 0.16s: beam lửa 4 lớp + 2 cánh chim lửa + cầu lửa dẫn đầu từ mỏ tới (x2,y2); (3) nổ 0.4s: biển lửa đồng tâm,
 * 12 tia, vòng shockwave thứ 2 và 6 tàn lửa tại đích. Quá tổng thời gian thì trả null.
 */
export const renderSacredFire: CastVfxRenderer = ({ ev, age, keyBase }) => {
  const sfChargeDur = ev.chargeDuration ?? 0.25;
  const sfFlyDur = 0.16;
  const sfExpDur = 0.4;
  const sfTotal = sfChargeDur + sfFlyDur + sfExpDur;
  if (age > sfTotal) return null;

  const sfdx = ev.x2 - ev.x1;
  const sfdy = ev.y2 - ev.y1;
  const sfdist = Math.hypot(sfdx, sfdy) || 1;
  const sfux = sfdx / sfdist; // unit vector hướng bắn
  const sfuy = sfdy / sfdist;
  const sfnx = -sfuy; // vector vuông góc (cánh chim)
  const sfny = sfux;
  const casterDir = sfux >= 0 ? 1 : -1;
  const bodyX = ev.x1 - casterDir * 20; // tâm thân Ho-oh
  const bodyY = ev.y1 + 8;

  // ── Phase 1: Tụ lực — Vầng hào quang lửa bao phủ toàn thân ──
  if (age < sfChargeDur) {
    const cp = age / sfChargeDur; // charge progress 0→1
    // Nhiều vòng hào quang đồng tâm rung rinh — cảm giác "nén lực"
    const r1 = 44 * (0.7 + 0.3 * cp);
    const r2 = 30 * (0.6 + 0.4 * cp);
    const r3 = 18 * (0.5 + 0.5 * cp);
    // Quả cầu lửa tụ tại mỏ
    const orbR = 4 + 10 * cp;
    // 8 hạt lửa hút xoáy về mỏ từ xa
    const particleCount = 8;

    return (
      <Group key={`sf-ch-${keyBase}`}>
        {/* Vầng sáng lửa rộng bao quanh thân (glow) */}
        <Circle cx={bodyX} cy={bodyY} r={r1 * 1.3} color={`rgba(239, 68, 68, ${cp * 0.18})`} />
        {/* Vòng hào quang ngoài — đỏ cam */}
        <Circle cx={bodyX} cy={bodyY} r={r1} color={`rgba(249, 115, 22, ${0.35 + 0.45 * cp})`} style="stroke" strokeWidth={3.5} />
        {/* Vòng hào quang giữa — cam vàng */}
        <Circle cx={bodyX} cy={bodyY} r={r2} color={`rgba(251, 191, 36, ${0.5 + 0.4 * cp})`} style="stroke" strokeWidth={2.5} />
        {/* Vòng hào quang trong — vàng trắng */}
        <Circle cx={bodyX} cy={bodyY} r={r3} color={`rgba(254, 240, 138, ${0.65 + 0.35 * cp})`} style="stroke" strokeWidth={2} />

        {/* 6 tia chớp lửa xoay trên vòng ngoài */}
        {[0, 1, 2, 3, 4, 5].map((k) => {
          const fAng = (k * Math.PI * 2) / 6 + age * 14;
          const fx1 = bodyX + Math.cos(fAng) * r1;
          const fy1 = bodyY + Math.sin(fAng) * r1;
          const fx2 = bodyX + Math.cos(fAng + 0.4) * (r1 + 5);
          const fy2 = bodyY + Math.sin(fAng + 0.4) * (r1 + 5);
          return <Line key={`fl-${k}`} p1={vec(fx1, fy1)} p2={vec(fx2, fy2)} color={`rgba(255, 200, 50, ${0.7 + 0.3 * cp})`} strokeWidth={2.2} />;
        })}

        {/* 8 hạt lửa hút xoáy vào mỏ */}
        {Array.from({ length: particleCount }, (_, k) => {
          const pAng = (k * Math.PI * 2) / particleCount + age * 10;
          const pDist = (1 - cp) * 32 + 5;
          return (
            <Circle
              key={`pt-${k}`}
              cx={ev.x1 + Math.cos(pAng) * pDist}
              cy={ev.y1 + Math.sin(pAng) * pDist}
              r={2.2 + cp * 1.5}
              color={`rgba(252, 165, 0, ${0.6 + 0.4 * cp})`}
            />
          );
        })}

        {/* Quả cầu lửa nén tại mỏ — 3 lớp đỏ→cam→vàng trắng */}
        <Circle cx={ev.x1} cy={ev.y1} r={orbR + 6} color={`rgba(239, 68, 68, ${0.5 + 0.4 * cp})`} />
        <Circle cx={ev.x1} cy={ev.y1} r={orbR + 3} color={`rgba(249, 115, 22, ${0.75 + 0.25 * cp})`} />
        <Circle cx={ev.x1} cy={ev.y1} r={orbR} color={`rgba(253, 224, 71, ${0.9})`} />
        <Circle cx={ev.x1} cy={ev.y1} r={orbR * 0.45} color="#ffffff" />

        {/* Dấu sao lóe sáng tại mỏ */}
        {[0, 1, 2].map((s) => {
          const sAng = (s * Math.PI) / 3 + age * 8;
          const sLen = 5 + 9 * cp;
          return (
            <Line
              key={`st-${s}`}
              p1={vec(ev.x1 - Math.cos(sAng) * sLen, ev.y1 - Math.sin(sAng) * sLen)}
              p2={vec(ev.x1 + Math.cos(sAng) * sLen, ev.y1 + Math.sin(sAng) * sLen)}
              color="#ffffff"
              strokeWidth={1.8}
            />
          );
        })}
      </Group>
    );
  }

  // ── Phase 2: Bay — Hình chim lửa khổng lồ lao tới đích ──
  if (age < sfChargeDur + sfFlyDur) {
    const flyAge = age - sfChargeDur;
    const fp = Math.min(1, flyAge / sfFlyDur); // fly progress 0→1
    // Đầu chim lao đến ev.x2/y2; đuôi tại mỏ
    const headX = ev.x1 + sfdx * fp;
    const headY = ev.y1 + sfdy * fp;
    const tailX = ev.x1;
    const tailY = ev.y1;
    const mouthFlash = Math.max(0, 1 - flyAge / 0.08);
    // Độ rộng thân lửa tại điểm giữa (đỉnh cánh)
    const wingHalf = 18; // world units — cánh xòe rộng
    const midX = (headX + tailX) / 2;
    const midY = (headY + tailY) / 2;

    return (
      <Group key={`sf-fly-${keyBase}`}>
        {/* Lõi lửa chính — beam dày đỏ cam */}
        <Line p1={vec(tailX, tailY)} p2={vec(headX, headY)} color="rgba(239, 68, 68, 0.75)" strokeWidth={14} />
        <Line p1={vec(tailX, tailY)} p2={vec(headX, headY)} color="rgba(249, 115, 22, 0.9)" strokeWidth={9} />
        <Line p1={vec(tailX, tailY)} p2={vec(headX, headY)} color="rgba(253, 224, 71, 0.95)" strokeWidth={5} />
        <Line p1={vec(tailX, tailY)} p2={vec(headX, headY)} color="#ffffff" strokeWidth={2.5} />

        {/* Cánh chim lửa xòe — 2 cánh từ điểm giữa thân */}
        <Line p1={vec(midX, midY)} p2={vec(midX + sfnx * wingHalf, midY + sfny * wingHalf)} color="rgba(239, 68, 68, 0.7)" strokeWidth={8} />
        <Line p1={vec(midX, midY)} p2={vec(midX - sfnx * wingHalf, midY - sfny * wingHalf)} color="rgba(239, 68, 68, 0.7)" strokeWidth={8} />
        {/* Viền cánh vàng */}
        <Line
          p1={vec(midX, midY)}
          p2={vec(midX + sfnx * wingHalf * 0.65, midY + sfny * wingHalf * 0.65)}
          color="rgba(251, 191, 36, 0.85)"
          strokeWidth={3.5}
        />
        <Line
          p1={vec(midX, midY)}
          p2={vec(midX - sfnx * wingHalf * 0.65, midY - sfny * wingHalf * 0.65)}
          color="rgba(251, 191, 36, 0.85)"
          strokeWidth={3.5}
        />

        {/* Đầu chim — cầu lửa dẫn đầu */}
        <Circle cx={headX} cy={headY} r={9} color="rgba(239, 68, 68, 0.9)" />
        <Circle cx={headX} cy={headY} r={6} color="rgba(253, 224, 71, 0.95)" />
        <Circle cx={headX} cy={headY} r={3} color="#ffffff" />

        {/* Vệt lửa rộng hai bên beam (flame gutter) */}
        {[-1, 1].map((side) => (
          <Line
            key={`fg-${side}`}
            p1={vec(tailX + sfnx * 7 * side, tailY + sfny * 7 * side)}
            p2={vec(headX + sfnx * 4 * side, headY + sfny * 4 * side)}
            color="rgba(252, 100, 0, 0.55)"
            strokeWidth={5}
          />
        ))}

        {/* Lóe nòng mỏ khi vừa bắn */}
        {mouthFlash > 0 && <Circle cx={ev.x1} cy={ev.y1} r={16 * mouthFlash} color={`rgba(253, 224, 71, ${0.7 * mouthFlash})`} />}
      </Group>
    );
  }

  // ── Phase 3: Nổ — Biển lửa bùng khổng lồ tại đích ──
  const sfExpAge = age - sfChargeDur - sfFlyDur;
  const sfExpProg = sfExpAge / sfExpDur;
  const sfExpFade = Math.sin(sfExpProg * Math.PI);
  const baseR = ev.radius ?? 55;
  // Các vòng lửa đồng tâm mở rộng
  const outerR = baseR * (0.3 + 0.9 * sfExpProg); // vòng ngoài đỏ
  const midR = baseR * (0.2 + 0.7 * sfExpProg); // vòng giữa cam
  const innerR = baseR * (0.15 + 0.5 * sfExpProg); // vòng trong vàng
  const coreR = baseR * (0.1 + 0.25 * sfExpProg); // lõi trắng

  return (
    <Group key={`sf-exp-${keyBase}`}>
      {/* Vầng sáng glow lửa cực rộng (huyền thoại) */}
      <Circle cx={ev.x2} cy={ev.y2} r={outerR * 1.5} color={`rgba(239, 68, 68, ${sfExpFade * 0.2})`} />
      {/* Biển lửa đỏ cam — vòng ngoài */}
      <Circle cx={ev.x2} cy={ev.y2} r={outerR} color={`rgba(239, 68, 68, ${sfExpFade * 0.6})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={outerR} color={`rgba(249, 115, 22, ${sfExpFade * 0.85})`} style="stroke" strokeWidth={4} />
      {/* Vòng cam vàng giữa */}
      <Circle cx={ev.x2} cy={ev.y2} r={midR} color={`rgba(251, 146, 60, ${sfExpFade * 0.75})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={midR} color={`rgba(251, 191, 36, ${sfExpFade * 0.9})`} style="stroke" strokeWidth={3} />
      {/* Lõi vàng trắng rực */}
      <Circle cx={ev.x2} cy={ev.y2} r={innerR} color={`rgba(253, 224, 71, ${sfExpFade * 0.9})`} />
      <Circle cx={ev.x2} cy={ev.y2} r={coreR} color={`rgba(255, 255, 255, ${sfExpFade * 0.95})`} />

      {/* 12 tia lửa bung tứ phía — xen kẽ dài ngắn */}
      {Array.from({ length: 12 }, (_, k) => {
        const fAng = (k * Math.PI * 2) / 12 + sfExpAge * 3;
        const isLong = k % 2 === 0;
        const fLen = (isLong ? outerR * 1.2 : outerR * 0.75) * (0.4 + sfExpProg * 0.6);
        const fStart = innerR * 0.3;
        return (
          <Line
            key={`sfr-${k}`}
            p1={vec(ev.x2 + Math.cos(fAng) * fStart, ev.y2 + Math.sin(fAng) * fStart)}
            p2={vec(ev.x2 + Math.cos(fAng) * fLen, ev.y2 + Math.sin(fAng) * fLen)}
            color={isLong ? `rgba(254, 240, 138, ${sfExpFade * 0.95})` : `rgba(249, 115, 22, ${sfExpFade * 0.8})`}
            strokeWidth={isLong ? 3 : 2}
          />
        );
      })}

      {/* Vòng shockwave thứ 2 mở rộng chậm hơn (halo lửa huyền thoại) */}
      <Circle
        cx={ev.x2}
        cy={ev.y2}
        r={baseR * (0.6 + 0.5 * sfExpProg)}
        color={`rgba(252, 165, 0, ${sfExpFade * 0.35})`}
        style="stroke"
        strokeWidth={6 * sfExpFade}
      />

      {/* Hạt tàn lửa bay xung quanh */}
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const eAng = (k * Math.PI * 2) / 6 + sfExpAge * 7;
        const eDist = outerR * (0.5 + sfExpProg * 0.9);
        return (
          <Circle
            key={`em-${k}`}
            cx={ev.x2 + Math.cos(eAng) * eDist}
            cy={ev.y2 + Math.sin(eAng) * eDist}
            r={3.5 * sfExpFade}
            color={`rgba(251, 191, 36, ${sfExpFade * 0.9})`}
          />
        );
      })}
    </Group>
  );
};
