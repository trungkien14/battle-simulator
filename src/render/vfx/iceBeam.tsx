import React from 'react';
import { Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

const MUZZLE_RAYS = [0, 0.785, 1.57, 2.356, 3.14, 3.927, 4.712, 5.498];
const SHARD_ANGLES = [0.2, 1.05, 1.9, 2.75, 3.6, 4.45, 5.3];
const FLAKE_ARMS = [0, Math.PI / 3, (2 * Math.PI) / 3];
const STREAM_ORBS = [0, 0.25, 0.5, 0.75];

function renderSnowflake(cx: number, cy: number, r: number, rot: number, color: string, key: string) {
  return (
    <Group key={key}>
      {FLAKE_ARMS.map((a, i) => {
        const ang = a + rot;
        const dx = Math.cos(ang) * r;
        const dy = Math.sin(ang) * r;
        return (
          <Line
            key={`arm-${i}`}
            p1={vec(cx - dx, cy - dy)}
            p2={vec(cx + dx, cy + dy)}
            color={color}
            strokeWidth={1.6}
            strokeCap="round"
          />
        );
      })}
    </Group>
  );
}

/**
 * VFX Ice Beam (Black Kyurem) theo video mẫu (Scarlet/Violet + Gen 3):
 * (1) Tâm bắn: lóe sáng trắng-xanh, vòng shockwave và các tia gai băng bung tỏa.
 * (2) Thân tia: phóng nhanh từ miệng tới đích, 3 lớp đồng trục (xanh dương/xanh ngọc/lõi trắng),
 *     kèm vệt xoắn băng và các hạt cầu băng bay dọc theo tia.
 * (3) Va chạm & dọc đường: tinh thể băng nhọn, bông tuyết 6 cánh và tia lóe băng bung tỏa.
 */
export const renderIceBeam: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  if (age < 0 || age > maxAge) return null;

  const dx = ev.x2 - ev.x1;
  const dy = ev.y2 - ev.y1;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  // Tia phóng tới đích trong 0.12s đầu, giữ rực rỡ tới 0.45s rồi thu gọn & tan dần
  const reach = Math.min(1, age / 0.12);
  const tipX = ev.x1 + dx * reach;
  const tipY = ev.y1 + dy * reach;

  const beamFade = age < 0.45 ? 1 : Math.max(0, 1 - (age - 0.45) / (maxAge - 0.45));
  const beamWidthScale = age < 0.12 ? 0.65 + 0.35 * reach : beamFade;

  // Pha tâm bắn (0 -> 0.45s)
  const muzzleProg = Math.min(1, age / 0.45);
  const muzzleAlpha = Math.max(0, 1 - muzzleProg);

  // Pha nổ băng tại đích & dọc đường (0.08s -> maxAge)
  const impactAge = Math.max(0, age - 0.08);
  const impactProg = Math.min(1, impactAge / Math.max(0.1, maxAge - 0.08));
  const impactAlpha = age >= 0.08 ? Math.max(0, 1 - impactProg) : 0;

  return (
    <Group key={`ib-${keyBase}`}>
      {/* 1. Tâm bắn: vòng shockwave + tia starburst băng tại miệng */}
      {muzzleAlpha > 0 && (
        <Group key="ib-muzzle">
          <Circle
            cx={ev.x1}
            cy={ev.y1}
            r={8 + 20 * muzzleProg}
            color={`rgba(125, 211, 252, ${muzzleAlpha * 0.65})`}
            style="stroke"
            strokeWidth={2.5}
          />
          <Circle cx={ev.x1} cy={ev.y1} r={12 * (1 - muzzleProg * 0.4)} color={`rgba(224, 242, 254, ${muzzleAlpha * 0.85})`} />
          <Circle cx={ev.x1} cy={ev.y1} r={6 * (1 - muzzleProg * 0.3)} color={`rgba(255, 255, 255, ${muzzleAlpha})`} />
          {MUZZLE_RAYS.map((a, i) => {
            const ang = a + age * 2.5;
            const rIn = 5 + muzzleProg * 6;
            const rOut = 16 + muzzleProg * 22 + (i % 2) * 8;
            return (
              <Line
                key={`ray-${i}`}
                p1={vec(ev.x1 + Math.cos(ang) * rIn, ev.y1 + Math.sin(ang) * rIn)}
                p2={vec(ev.x1 + Math.cos(ang) * rOut, ev.y1 + Math.sin(ang) * rOut)}
                color={i % 2 === 0 ? `rgba(240, 249, 255, ${muzzleAlpha})` : `rgba(56, 189, 248, ${muzzleAlpha * 0.9})`}
                strokeWidth={i % 2 === 0 ? 2.2 : 1.6}
                strokeCap="round"
              />
            );
          })}
        </Group>
      )}

      {/* 2. Thân tia beam đa tầng + vệt xoắn băng + hạt cầu băng Gen 3 */}
      {beamFade > 0 && (
        <Group key="ib-beam">
          <Line
            p1={vec(ev.x1, ev.y1)}
            p2={vec(tipX, tipY)}
            color={`rgba(14, 165, 233, ${beamFade * 0.45})`}
            strokeWidth={Math.max(1, 22 * beamWidthScale)}
            strokeCap="round"
          />
          <Line
            p1={vec(ev.x1, ev.y1)}
            p2={vec(tipX, tipY)}
            color={`rgba(125, 211, 252, ${beamFade * 0.85})`}
            strokeWidth={Math.max(1, 11 * beamWidthScale)}
            strokeCap="round"
          />
          <Line
            p1={vec(ev.x1, ev.y1)}
            p2={vec(tipX, tipY)}
            color={`rgba(255, 255, 255, ${beamFade})`}
            strokeWidth={Math.max(1, 4.5 * beamWidthScale)}
            strokeCap="round"
          />

          {/* Các vệt xoắn băng chạy dọc thân tia */}
          {[0, 1, 2, 3, 4].map((seg) => {
            const t0 = ((seg * 0.22 + age * 2.4) % 1) * reach;
            const t1 = Math.min(reach, t0 + 0.14);
            if (t1 <= t0) return null;
            const wave0 = Math.sin(t0 * 18 - age * 24) * 7 * beamWidthScale;
            const wave1 = Math.sin(t1 * 18 - age * 24) * 7 * beamWidthScale;
            return (
              <Line
                key={`streak-${seg}`}
                p1={vec(ev.x1 + dx * t0 + nx * wave0, ev.y1 + dy * t0 + ny * wave0)}
                p2={vec(ev.x1 + dx * t1 + nx * wave1, ev.y1 + dy * t1 + ny * wave1)}
                color={`rgba(224, 242, 254, ${beamFade * 0.9})`}
                strokeWidth={2}
                strokeCap="round"
              />
            );
          })}

          {/* Hạt cầu băng Gen 3 bay dọc tia */}
          {STREAM_ORBS.map((offset, i) => {
            const t = ((offset + age * 3.2) % 1) * reach;
            const jitter = (i % 2 === 0 ? 1 : -1) * 4 * beamWidthScale;
            return (
              <Circle
                key={`orb-${i}`}
                cx={ev.x1 + dx * t + nx * jitter}
                cy={ev.y1 + dy * t + ny * jitter}
                r={3.5 * beamWidthScale}
                color={`rgba(240, 249, 255, ${beamFade * 0.95})`}
              />
            );
          })}
        </Group>
      )}

      {/* 3. Va chạm & tinh thể băng + bông tuyết dọc đường tia và tại đích */}
      {impactAlpha > 0 && (
        <Group key="ib-impact">
          <Circle cx={ev.x2} cy={ev.y2} r={14 + 16 * impactProg} color={`rgba(56, 189, 248, ${impactAlpha * 0.45})`} />
          <Circle
            cx={ev.x2}
            cy={ev.y2}
            r={10 + 26 * impactProg}
            color={`rgba(186, 230, 253, ${impactAlpha * 0.8})`}
            style="stroke"
            strokeWidth={2.5}
          />
          <Circle cx={ev.x2} cy={ev.y2} r={11 * (1 - impactProg * 0.6)} color={`rgba(255, 255, 255, ${impactAlpha})`} />

          {/* Gai băng nhọn bung ra tại đích */}
          {SHARD_ANGLES.map((a, i) => {
            const ang = a + impactProg * 0.4;
            const r0 = 6 + impactProg * 14;
            const r1 = 16 + impactProg * 26 + (i % 2) * 8;
            return (
              <Line
                key={`shard-${i}`}
                p1={vec(ev.x2 + Math.cos(ang) * r0, ev.y2 + Math.sin(ang) * r0)}
                p2={vec(ev.x2 + Math.cos(ang) * r1, ev.y2 + Math.sin(ang) * r1)}
                color={i % 2 === 0 ? `rgba(224, 242, 254, ${impactAlpha})` : `rgba(56, 189, 248, ${impactAlpha * 0.95})`}
                strokeWidth={3}
                strokeCap="round"
              />
            );
          })}

          {/* Bông tuyết 6 cánh bung quanh điểm cuối & dọc đường tia */}
          {renderSnowflake(
            ev.x2 + nx * (12 + 12 * impactProg),
            ev.y2 + ny * (12 + 12 * impactProg),
            6 + 3 * impactAlpha,
            age * 3,
            `rgba(240, 249, 255, ${impactAlpha})`,
            'flake-end-1',
          )}
          {renderSnowflake(
            ev.x2 - nx * (14 + 10 * impactProg),
            ev.y2 - ny * (14 + 10 * impactProg),
            5 + 2 * impactAlpha,
            -age * 2.5,
            `rgba(186, 230, 253, ${impactAlpha * 0.95})`,
            'flake-end-2',
          )}
          {renderSnowflake(
            ev.x1 + dx * 0.55 + nx * (8 + 8 * impactProg),
            ev.y1 + dy * 0.55 + ny * (8 + 8 * impactProg),
            5,
            age * 2,
            `rgba(224, 242, 254, ${impactAlpha * 0.85})`,
            'flake-mid-1',
          )}
          {renderSnowflake(
            ev.x1 + dx * 0.32 - nx * (9 + 7 * impactProg),
            ev.y1 + dy * 0.32 - ny * (9 + 7 * impactProg),
            4.5,
            -age * 2.2,
            `rgba(186, 230, 253, ${impactAlpha * 0.8})`,
            'flake-mid-2',
          )}
        </Group>
      )}
    </Group>
  );
};
