import React from 'react';
import { Circle, Group, Line, Picture, vec } from '@shopify/react-native-skia';
import { getEffectFramePic } from '../effectSprites';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Aeroblast (Lugia) chuẩn hoạt ảnh Blockbench 3D Anime:
 * (1) Tụ lực (0.35s): Vòng xoáy năng lượng 3D nghiêng quanh thân Lugia + Quả cầu năng lượng trắng bạc tại mỏ có vành đai quỹ đạo xoay tròn + Các tia khí hội tụ.
 * (2) Luồng bão hình nón xoắn ốc (0.20s): Phóng luồng khí xoáy phễu khí động học hình nón (conical funnel) từ mỏ tới đích với các dải xoắn ốc nghiêng và mũi khoan áp suất trắng chói.
 * (3) Cột lốc xoáy bão khổng lồ & Đĩa bão trên đỉnh (0.65s): Cột lốc xoáy thẳng đứng vươn cao với 9 tầng xoáy, 3 vành đai ánh sáng trắng (halo rings) bay ngang quanh thân lốc, vành đĩa mây bão khổng lồ xoay trên đỉnh, sóng xung kích đồng tâm dẹt 3D trên mặt đất, kèm sprite PMD aeroblast_hit.
 */
export const renderAeroblast: CastVfxRenderer = ({ ev, age, keyBase }) => {
  const chargeDur = ev.chargeDuration ?? 0.35;
  const flyDur = 0.20; // thời gian luồng khí nón xoắn ốc bay tới đích
  const expDur = 0.65; // thời gian cột lốc xoáy bão khổng lồ hoành hành tại đích
  const totalDur = chargeDur + flyDur + expDur;
  if (age < 0 || age > totalDur) return null;

  const bdx = ev.x2 - ev.x1;
  const bdy = ev.y2 - ev.y1;
  const bdist = Math.hypot(bdx, bdy) || 1;
  const bux = bdx / bdist;
  const buy = bdy / bdist;
  const bnx = -buy;
  const bny = bux;
  const beamAng = Math.atan2(bdy, bdx);

  if (age < chargeDur) {
    // ==========================================
    // Giai đoạn 1: Tụ lực Aeroblast (Chuẩn Blockbench 3D)
    // ==========================================
    const chargeProg = age / chargeDur;
    const casterDir = bux >= 0 ? 1 : -1;
    const casterBodyX = ev.x1 - casterDir * 18;
    const casterBodyY = ev.y1 + 10;
    const orbR = 4 + 9 * chargeProg;

    return (
      <Group key={`cast-ch-${keyBase}`}>
        {/* 1. Các vành đai gió 3D nghiêng xoay quanh thân Lugia */}
        <Group
          transform={[
            { translateX: casterBodyX },
            { translateY: casterBodyY },
            { rotate: 0.6 + age * 8 },
            { scaleY: 0.42 },
          ]}
        >
          <Circle
            cx={0}
            cy={0}
            r={38 * (0.8 + 0.2 * chargeProg)}
            color={`rgba(224, 242, 254, ${0.4 + 0.6 * chargeProg})`}
            style="stroke"
            strokeWidth={2.6}
          />
          <Circle
            cx={0}
            cy={0}
            r={38 * (0.8 + 0.2 * chargeProg)}
            color="#ffffff"
            style="stroke"
            strokeWidth={1.2}
          />
        </Group>

        <Group
          transform={[
            { translateX: casterBodyX },
            { translateY: casterBodyY },
            { rotate: -0.7 - age * 7 },
            { scaleY: 0.38 },
          ]}
        >
          <Circle
            cx={0}
            cy={0}
            r={44 * (0.85 + 0.15 * chargeProg)}
            color={`rgba(186, 230, 253, ${0.35 + 0.5 * chargeProg})`}
            style="stroke"
            strokeWidth={2.0}
          />
        </Group>

        {/* 2. Tia năng lượng / luồng khí xoắn hút vào quả cầu tại mỏ */}
        {[0, 1, 2, 3].map((k) => {
          const inAng = (k * Math.PI) / 2 + age * 14;
          const inDist = (1 - chargeProg) * 28 + 6;
          return (
            <Line
              key={`in-${k}`}
              p1={vec(ev.x1 + Math.cos(inAng) * inDist, ev.y1 + Math.sin(inAng) * inDist)}
              p2={vec(ev.x1, ev.y1)}
              color={`rgba(224, 242, 254, ${0.5 + 0.5 * chargeProg})`}
              strokeWidth={2}
            />
          );
        })}

        {/* 3. Quả cầu năng lượng trắng sáng chói (Luminous Aero Orb) */}
        <Circle cx={ev.x1} cy={ev.y1} r={orbR + 8} color={`rgba(56, 189, 248, ${0.25 + 0.35 * chargeProg})`} />
        <Circle cx={ev.x1} cy={ev.y1} r={orbR + 4} color={`rgba(186, 230, 253, ${0.5 + 0.4 * chargeProg})`} />
        <Circle cx={ev.x1} cy={ev.y1} r={orbR} color="#ffffff" />

        {/* 4. Vành đai quỹ đạo 3D xoay quanh quả cầu (Planetary Orbital Ring) */}
        <Group
          transform={[
            { translateX: ev.x1 },
            { translateY: ev.y1 },
            { rotate: beamAng + Math.PI / 4 + age * 14 },
            { scaleY: 0.35 },
          ]}
        >
          <Circle
            cx={0}
            cy={0}
            r={orbR + 5}
            color="#ffffff"
            style="stroke"
            strokeWidth={2.2}
          />
          <Circle
            cx={0}
            cy={0}
            r={orbR + 7}
            color="rgba(125, 211, 252, 0.7)"
            style="stroke"
            strokeWidth={1.2}
          />
        </Group>

        {/* 5. Chớp sáng chữ thập năng lượng trắng */}
        {[0, 1].map((s) => {
          const sAng = (s * Math.PI) / 2 + age * 8;
          const sLen = 4 + 8 * chargeProg;
          return (
            <Line
              key={`star-${s}`}
              p1={vec(ev.x1 - Math.cos(sAng) * sLen, ev.y1 - Math.sin(sAng) * sLen)}
              p2={vec(ev.x1 + Math.cos(sAng) * sLen, ev.y1 + Math.sin(sAng) * sLen)}
              color="#ffffff"
              strokeWidth={2.2}
            />
          );
        })}
      </Group>
    );
  }

  if (age < chargeDur + flyDur) {
    // ==========================================
    // Giai đoạn 2: Luồng bão hình nón xoắn ốc (Conical Funnel Beam)
    // ==========================================
    const flyAge = age - chargeDur;
    const flyProg = Math.min(1, flyAge / flyDur);
    const headDist = bdist * flyProg;
    const beamLen = Math.min(headDist, 45 + 65 * flyProg);
    const tailDist = Math.max(0, headDist - beamLen);
    const hx = ev.x1 + bux * headDist;
    const hy = ev.y1 + buy * headDist;
    const tx = ev.x1 + bux * tailDist;
    const ty = ev.y1 + buy * tailDist;

    const tailR = 4;
    const headR = 16;
    const mouthFlash = Math.max(0, 1 - flyAge / 0.1);

    return (
      <Group key={`cast-fly-${keyBase}`}>
        {/* Chớp áp suất tại mỏ Lugia khi bộc phát */}
        {mouthFlash > 0 && (
          <Group>
            {[0, 1, 2, 3].map((k) => {
              const spAng = (k * Math.PI) / 4;
              const spLen = 16 * mouthFlash;
              return (
                <Line
                  key={`mf-${k}`}
                  p1={vec(ev.x1 - Math.cos(spAng) * spLen, ev.y1 - Math.sin(spAng) * spLen)}
                  p2={vec(ev.x1 + Math.cos(spAng) * spLen, ev.y1 + Math.sin(spAng) * spLen)}
                  color="#ffffff"
                  strokeWidth={2.4 * mouthFlash}
                />
              );
            })}
            <Circle cx={ev.x1} cy={ev.y1} r={12 * mouthFlash} color="rgba(186, 230, 253, 0.7)" />
          </Group>
        )}

        {/* Lớp khí bao ngoài luồng nón (Conical outer wind envelope) */}
        <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(186, 230, 253, 0.45)" strokeWidth={24} />
        <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="rgba(56, 189, 248, 0.75)" strokeWidth={14} />
        {/* Lõi khí nén trắng sáng */}
        <Line p1={vec(tx, ty)} p2={vec(hx, hy)} color="#ffffff" strokeWidth={5} />

        {/* Hai đường biên phễu nón mở rộng (Conical funnel edges) */}
        <Line
          p1={vec(tx + bnx * tailR, ty + bny * tailR)}
          p2={vec(hx + bnx * headR, hy + bny * headR)}
          color="rgba(255, 255, 255, 0.9)"
          strokeWidth={2.2}
        />
        <Line
          p1={vec(tx - bnx * tailR, ty - bny * tailR)}
          p2={vec(hx - bnx * headR, hy - bny * headR)}
          color="rgba(255, 255, 255, 0.9)"
          strokeWidth={2.2}
        />

        {/* Các dải xoắn ốc cắt ngang nón lốc (Helical wind ribs) */}
        {[0.2, 0.4, 0.6, 0.8, 1.0].map((t, idx) => {
          const segDist = tailDist + (headDist - tailDist) * t;
          const segX = ev.x1 + bux * segDist;
          const segY = ev.y1 + buy * segDist;
          const segR = tailR + (headR - tailR) * t;
          return (
            <Group
              key={`rib-${idx}`}
              transform={[
                { translateX: segX },
                { translateY: segY },
                { rotate: beamAng + Math.PI / 2 },
                { scaleY: 0.35 },
              ]}
            >
              <Circle
                cx={0}
                cy={0}
                r={segR}
                color={idx % 2 === 0 ? '#ffffff' : 'rgba(224, 242, 254, 0.85)'}
                style="stroke"
                strokeWidth={2.0}
              />
            </Group>
          );
        })}

        {/* Đầu mũi khoan bão (Head vortex cone) */}
        <Circle cx={hx} cy={hy} r={10} color="rgba(125, 211, 252, 0.85)" />
        <Circle cx={hx} cy={hy} r={6} color="#ffffff" />
      </Group>
    );
  }

  // ==========================================
  // Giai đoạn 3: Cột lốc xoáy bão khổng lồ & Đĩa bão trên đỉnh (Towering Cyclone)
  // ==========================================
  const expAge = age - (chargeDur + flyDur);
  const expProg = Math.min(1, expAge / expDur);
  const expFade = Math.sin(expProg * Math.PI);
  const cx = ev.x2;
  const cy = ev.y2;
  const tornadoHeight = 92;
  const rBottom = 12;
  const rTop = 44;
  const hitPic = getEffectFramePic('aeroblast_hit', (expAge / expDur) * 9);

  return (
    <Group key={`cast-exp-${keyBase}`}>
      {/* 1. Sóng xung kích đồng tâm dẹt 3D trên mặt đất (Ground Shockwaves) */}
      <Group transform={[{ translateX: cx }, { translateY: cy + 6 }, { scaleY: 0.36 }]}>
        <Circle
          cx={0}
          cy={0}
          r={24 + 56 * expProg}
          color={`rgba(255, 255, 255, ${expFade * 0.95})`}
          style="stroke"
          strokeWidth={3 * expFade}
        />
        <Circle
          cx={0}
          cy={0}
          r={14 + 38 * expProg}
          color={`rgba(186, 230, 253, ${expFade * 0.85})`}
          style="stroke"
          strokeWidth={2.4 * expFade}
        />
        <Circle
          cx={0}
          cy={0}
          r={8 + 24 * expProg}
          color={`rgba(224, 242, 254, ${expFade * 0.45})`}
        />
      </Group>

      {/* 2. Cột lốc xoáy thẳng đứng vươn cao với 9 tầng xoáy (Towering Cyclone Funnel) */}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((step) => {
        const t = step / 8;
        const ly = cy - t * tornadoHeight;
        const lr = (rBottom + (rTop - rBottom) * Math.pow(t, 1.25)) * (0.7 + 0.3 * expFade);
        const rot = expAge * 16 - t * 3.5;
        return (
          <Group
            key={`tor-layer-${step}`}
            transform={[
              { translateX: cx },
              { translateY: ly },
              { rotate: rot },
              { scaleY: 0.32 },
            ]}
          >
            <Circle
              cx={0}
              cy={0}
              r={lr}
              color={step % 2 === 0 ? `rgba(255, 255, 255, ${expFade * 0.9})` : `rgba(224, 242, 254, ${expFade * 0.75})`}
              style="stroke"
              strokeWidth={2.5 * expFade}
            />
            <Circle
              cx={0}
              cy={0}
              r={lr * 0.7}
              color={`rgba(186, 230, 253, ${expFade * 0.38})`}
            />
          </Group>
        );
      })}

      {/* 3. Các vành đai ánh sáng trắng (Horizontal Luminous Halo Rings) bay ngang quanh thân lốc */}
      {[0.22, 0.52, 0.82].map((ht, hIdx) => {
        const hy = cy - ht * tornadoHeight;
        const hr = (rBottom + (rTop - rBottom) * Math.pow(ht, 1.25)) * 1.25 * (0.8 + 0.2 * expFade);
        return (
          <Group
            key={`halo-${hIdx}`}
            transform={[
              { translateX: cx },
              { translateY: hy },
              { rotate: expAge * 8 * (hIdx % 2 === 0 ? 1 : -1) },
              { scaleY: 0.32 },
            ]}
          >
            <Circle
              cx={0}
              cy={0}
              r={hr}
              color="#ffffff"
              style="stroke"
              strokeWidth={2.8 * expFade}
            />
            <Circle
              cx={0}
              cy={0}
              r={hr + 2.5}
              color={`rgba(125, 211, 252, ${expFade * 0.8})`}
              style="stroke"
              strokeWidth={1.5 * expFade}
            />
          </Group>
        );
      })}

      {/* 4. Vành đĩa mây bão khổng lồ xoay trên đỉnh (Giant Rotating Hurricane Canopy) */}
      {(() => {
        const topY = cy - tornadoHeight;
        const canopyR = 58 * (0.8 + 0.2 * expFade);
        return (
          <Group
            transform={[
              { translateX: cx },
              { translateY: topY },
              { rotate: expAge * 10 },
              { scaleY: 0.34 },
            ]}
          >
            {/* Vành mây bão ngoài */}
            <Circle cx={0} cy={0} r={canopyR} color={`rgba(224, 242, 254, ${expFade * 0.4})`} />
            <Circle
              cx={0}
              cy={0}
              r={canopyR}
              color={`rgba(255, 255, 255, ${expFade * 0.8})`}
              style="stroke"
              strokeWidth={2.2 * expFade}
            />
            {/* 4 cánh tay xoắn bão (Spiral Arms) */}
            {[0, 1, 2, 3].map((arm) => {
              const aAng = (arm * Math.PI) / 2;
              const p1x = Math.cos(aAng) * (canopyR * 0.25);
              const p1y = Math.sin(aAng) * (canopyR * 0.25);
              const p2x = Math.cos(aAng + 0.6) * canopyR;
              const p2y = Math.sin(aAng + 0.6) * canopyR;
              return (
                <Line
                  key={`arm-${arm}`}
                  p1={vec(p1x, p1y)}
                  p2={vec(p2x, p2y)}
                  color="#ffffff"
                  strokeWidth={2.6 * expFade}
                />
              );
            })}
            {/* Mắt bão */}
            <Circle cx={0} cy={0} r={canopyR * 0.22} color="#ffffff" />
          </Group>
        );
      })()}

      {/* 5. Sprite PMD gốc của Lugia `aeroblast_hit` tại tâm mặt đất */}
      {hitPic && (
        <Group
          transform={[
            { translateX: cx },
            { translateY: cy },
            { scale: 1.4 * expFade },
            { translateX: -hitPic.fw / 2 },
            { translateY: -hitPic.fh / 2 },
          ]}
          opacity={expFade * 0.9}
        >
          <Picture picture={hitPic.pic} />
        </Group>
      )}

      {/* 6. Các tia mảnh vỡ gió bắn ra ngoài theo lực ly tâm */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const sparkAng = (k * Math.PI) / 4 + expAge * 6;
        const sparkDist = 14 + 38 * expProg;
        return (
          <Line
            key={`sp-${k}`}
            p1={vec(cx, cy)}
            p2={vec(cx + Math.cos(sparkAng) * sparkDist, cy + Math.sin(sparkAng) * sparkDist)}
            color={`rgba(224, 242, 254, ${expFade * 0.95})`}
            strokeWidth={2.2 * expFade}
          />
        );
      })}
    </Group>
  );
};