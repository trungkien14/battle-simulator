import React from 'react';
import { Circle, Group, Picture } from '@shopify/react-native-skia';
import { getEffectFramePic } from '../effectSprites';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX Whirlwind: vòng hào quang gió mở rộng quanh người tung + lốc xoáy sprite PMD (whirlwind_vortex)
 * + 3 luồng dao gió sprite PMD (whirlwind_gust) xoay vòng và tỏa ra. Frame sprite lấy theo `age` (không theo đồng hồ thật).
 */
export const renderWhirlwind: CastVfxRenderer = ({ ev, age, fade, keyBase }) => {
  const r = (ev.radius ?? 70) * (0.3 + (age / 0.65) * 0.7);
  const vortexPic = getEffectFramePic('whirlwind_vortex', age * 40);
  const gustPic = getEffectFramePic('whirlwind_gust', age * 24);
  const vortexScale = (((ev.radius ?? 70) * 2) / 80) * (0.65 + 0.35 * fade);
  return (
    <Group key={`whirlwind-${keyBase}`}>
      {/* Vòng hào quang gió bão mờ bao phủ phạm vi */}
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(241, 245, 249, ${fade * 0.2})`} />
      <Circle cx={ev.x1} cy={ev.y1} r={r} color={`rgba(255, 255, 255, ${fade * 0.75})`} style="stroke" strokeWidth={2.5} />

      {/* Hoạt ảnh lốc xoáy cuộn chính thức PMD (Gust_Blue) xoay quanh Lugia */}
      {vortexPic && (
        <Group
          transform={[
            { translateX: ev.x1 },
            { translateY: ev.y1 },
            { scale: vortexScale },
            { translateX: -vortexPic.fw / 2 },
            { translateY: -vortexPic.fh / 2 },
          ]}
          opacity={fade * 0.95}
        >
          <Picture picture={vortexPic.pic} />
        </Group>
      )}

      {/* Các luồng dao gió xoáy chính thức PMD (Gust_Wind) toả rộng hất văng địch */}
      {[0, 1, 2].map((k) => {
        const gAng = (k * 2 * Math.PI) / 3 + age * 12;
        const gDist = 20 + (age / 0.65) * 45;
        const gx = ev.x1 + Math.cos(gAng) * gDist;
        const gy = ev.y1 + Math.sin(gAng) * gDist;
        return (
          <Group
            key={`wg-${k}`}
            transform={[
              { translateX: gx },
              { translateY: gy },
              { rotate: gAng + Math.PI / 2 },
              { scale: 0.85 * fade },
              { translateX: -24 },
              { translateY: -24 },
            ]}
            opacity={fade * 0.9}
          >
            {gustPic && <Picture picture={gustPic.pic} />}
          </Group>
        );
      })}
    </Group>
  );
};
