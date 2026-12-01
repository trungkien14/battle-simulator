import React from 'react';
import { Circle, Group } from '@shopify/react-native-skia';
import type { CastVfxRenderer } from './vfxTypes';

/**
 * VFX gồng Mega (mega_charging): 3 vòng chấn động đồng tâm (xanh dương / lục / hồng) tỏa ra dưới chân theo chu kỳ 0.45s
 * trong suốt thời gian gồng; biên độ chung mờ vào/ra theo `chargeFade`. Quả cầu kén bao thân được vẽ riêng quanh quân trong BattleCanvas.
 */
export const renderMegaCharging: CastVfxRenderer = ({ ev, age, maxAge, keyBase }) => {
  const chargeFade = Math.sin(Math.min(1, age / maxAge) * Math.PI);
  const shockCycle = (age % 0.45) / 0.45;
  const shockR = 14 + shockCycle * 36;
  return (
    <Group key={`mega-chg-${keyBase}`}>
      {/* Vòng chấn động mặt đất năng lượng Mega tỏa ra dồn dập */}
      <Circle cx={ev.x1} cy={ev.y1 + 8} r={shockR} color={`rgba(56, 189, 248, ${(1 - shockCycle) * 0.75 * chargeFade})`} style="stroke" strokeWidth={2.5} />
      <Circle cx={ev.x1} cy={ev.y1 + 8} r={shockR * 0.75} color={`rgba(167, 243, 208, ${(1 - shockCycle) * 0.9 * chargeFade})`} style="stroke" strokeWidth={1.8} />
      <Circle cx={ev.x1} cy={ev.y1 + 8} r={shockR * 0.5} color={`rgba(251, 207, 232, ${(1 - shockCycle) * 0.9 * chargeFade})`} style="stroke" strokeWidth={1.5} />
    </Group>
  );
};
