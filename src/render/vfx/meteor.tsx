import React from 'react';
import { Circle, Group, Image, Line, Oval, Skia, SkImage, vec } from '@shopify/react-native-skia';
import { METEOR_SPRITE_BASE64 } from '../spriteData/meteorSheets';
import type { MeteorEvent } from '../../sim/types';

let _cachedMeteorImg: SkImage | null | undefined;
function getMeteorImage(): SkImage | null {
  if (_cachedMeteorImg !== undefined) return _cachedMeteorImg;
  try {
    const data = Skia.Data.fromBase64(METEOR_SPRITE_BASE64);
    _cachedMeteorImg = Skia.Image.MakeImageFromEncoded(data);
  } catch {
    _cachedMeteorImg = null;
  }
  return _cachedMeteorImg;
}

interface MeteorProps {
  meteor: MeteorEvent;
  nowSec: number;
  viewL: number;
  viewR: number;
}

/**
 * Hiệu ứng Thiên Thạch Rơi Ngẫu Nhiên:
 * 1. Giai đoạn cảnh báo & rơi (nowSec < landAt):
 *    - Vòng tròn đỏ/cam cảnh báo bán kính 64px (bé hơn Time Stop Dio 2 ô)
 *    - Vòng đếm ngược nén dần vào tâm và bóng đen lớn dần dưới đất
 *    - Sprite thiên thạch bốc cháy lao chéo từ trên trời xuống kèm vệt khói lửa
 * 2. Giai đoạn nổ va chạm (nowSec >= landAt):
 *    - Vòng sóng chấn động vàng cam bùng nổ mở rộng
 *    - Hố cháy xém mặt đất mờ dần
 *    - Mảnh đá vụn và tia lửa văng tung tóe
 */
export const MeteorVfx: React.FC<MeteorProps> = ({ meteor, nowSec, viewL, viewR }) => {
  const m = meteor;
  if (m.x + m.r + 150 < viewL || m.x - m.r - 150 > viewR) return null;

  const meteorImg = getMeteorImage();

  if (nowSec < m.landAt) {
    const warnTotal = m.landAt - m.bornAt;
    const p = Math.min(1, Math.max(0, (nowSec - m.bornAt) / warnTotal)); // 0..1

    // Vị trí thiên thạch trên quỹ đạo lao chéo từ góc trên-phải xuống tâm đất
    const startOffX = 180;
    const startOffY = 280;
    const currX = m.x + (1 - p) * startOffX;
    const currY = m.y - (1 - p) * startOffY;

    // Kích thước sprite thiên thạch (rộng 96, cao 96)
    const meteorSize = 96;

    // Chiều dài vệt đuôi lửa
    const tailLen = 140 * (0.7 + 0.3 * Math.sin(nowSec * 25));
    const tailAngle = Math.atan2(startOffY, startOffX);
    const tailEndX = currX + Math.cos(tailAngle) * tailLen;
    const tailEndY = currY - Math.sin(tailAngle) * tailLen;

    return (
      <Group key={`meteor-${m.id}`}>
        {/* ---- VÙNG CẢNH BÁO DƯỚI MẶT ĐẤT ---- */}
        {/* Vùng đỏ mờ cảnh báo bán kính m.r */}
        <Circle cx={m.x} cy={m.y} r={m.r} color="rgba(239, 68, 68, 0.22)" />

        {/* Vòng viền cảnh báo nhấp nháy đỏ rực */}
        <Circle
          cx={m.x}
          cy={m.y}
          r={m.r}
          color="rgba(239, 68, 68, 0.9)"
          style="stroke"
          strokeWidth={2.5}
          opacity={0.6 + 0.4 * Math.sin(nowSec * 18)}
        />

        {/* Vòng nén tiến độ cảnh báo lan dần */}
        <Circle
          cx={m.x}
          cy={m.y}
          r={m.r * p}
          color="rgba(249, 115, 22, 0.38)"
        />

        {/* Chữ thập tâm ngắm cảnh báo */}
        <Line p1={vec(m.x - 14, m.y)} p2={vec(m.x + 14, m.y)} color="rgba(254, 240, 138, 0.85)" strokeWidth={2} />
        <Line p1={vec(m.x, m.y - 14)} p2={vec(m.x, m.y + 14)} color="rgba(254, 240, 138, 0.85)" strokeWidth={2} />

        {/* Bóng đen thiên thạch dưới đất lớn dần khi thiên thạch càng tới gần */}
        <Oval
          x={m.x - 36 * p}
          y={m.y - 16 * p}
          width={72 * p}
          height={32 * p}
          color={`rgba(0, 0, 0, ${0.15 + 0.65 * p})`}
        />

        {/* ---- THIÊN THẠCH LAO TỪ TRÊN TRỜI ---- */}
        {/* Vệt lửa & khói dài phía sau */}
        <Line
          p1={vec(currX, currY)}
          p2={vec(tailEndX, tailEndY)}
          color="rgba(239, 68, 68, 0.8)"
          strokeWidth={28}
        />
        <Line
          p1={vec(currX, currY)}
          p2={vec(tailEndX * 0.9 + currX * 0.1, tailEndY * 0.9 + currY * 0.1)}
          color="rgba(249, 115, 22, 0.9)"
          strokeWidth={18}
        />
        <Line
          p1={vec(currX, currY)}
          p2={vec(tailEndX * 0.75 + currX * 0.25, tailEndY * 0.75 + currY * 0.25)}
          color="rgba(254, 240, 138, 0.95)"
          strokeWidth={10}
        />

        {/* Các cụm tia lửa bay ra từ đuôi thiên thạch */}
        {[0, 1, 2, 3].map((k) => {
          const sparkDist = (k + 1) * 28 + Math.sin(nowSec * 30 + k) * 10;
          const sx = currX + Math.cos(tailAngle) * sparkDist + Math.sin(k * 2.5) * 12;
          const sy = currY - Math.sin(tailAngle) * sparkDist + Math.cos(k * 2.5) * 12;
          return (
            <Circle
              key={`spk-${k}`}
              cx={sx}
              cy={sy}
              r={4.5}
              color={k % 2 === 0 ? '#fef08a' : '#f97316'}
            />
          );
        })}

        {/* Sprite thiên thạch chính gốc của người dùng */}
        {meteorImg && (
          <Image
            image={meteorImg}
            x={currX - meteorSize / 2}
            y={currY - meteorSize / 2}
            width={meteorSize}
            height={meteorSize}
            fit="contain"
          />
        )}
      </Group>
    );
  }

  // Giai đoạn sau va chạm: Vụ nổ & hố nhiệt mờ dần
  const explodeTotal = m.expireAt - m.landAt;
  const ep = Math.min(1, Math.max(0, (nowSec - m.landAt) / explodeTotal)); // 0..1
  const fade = Math.sin((1 - ep) * Math.PI * 0.5);

  const shockR1 = m.r * (0.6 + 0.8 * ep);
  const shockR2 = m.r * (0.3 + 0.6 * ep);

  return (
    <Group key={`meteor-exp-${m.id}`} opacity={fade}>
      {/* Vết cháy xém mặt đất */}
      <Circle cx={m.x} cy={m.y} r={m.r * 0.85} color="rgba(69, 26, 3, 0.75)" />
      <Circle cx={m.x} cy={m.y} r={m.r * 0.45} color="rgba(239, 68, 68, 0.55)" />

      {/* Sóng chấn động lửa mở rộng */}
      <Circle
        cx={m.x}
        cy={m.y}
        r={shockR1}
        color={`rgba(249, 115, 22, ${fade * 0.9})`}
        style="stroke"
        strokeWidth={4.5 * (1 - ep * 0.6)}
      />
      <Circle
        cx={m.x}
        cy={m.y}
        r={shockR2}
        color={`rgba(254, 240, 138, ${fade * 0.95})`}
        style="stroke"
        strokeWidth={3 * (1 - ep * 0.6)}
      />

      {/* Tia lửa & mảnh vỡ thiên thạch văng tung tóe */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const ang = (k * Math.PI) / 4 + k * 0.2;
        const dist = (m.r * 0.4 + m.r * 0.9 * ep) * (0.8 + (k % 3) * 0.2);
        const fx = m.x + Math.cos(ang) * dist;
        const fy = m.y + Math.sin(ang) * (dist * 0.75) - ep * 15;
        return (
          <Group key={`debris-${k}`}>
            <Circle cx={fx} cy={fy} r={4.5 * (1 - ep * 0.5)} color="rgba(239, 68, 68, 0.9)" />
            <Circle cx={fx} cy={fy} r={2.5 * (1 - ep * 0.5)} color="rgba(254, 240, 138, 0.95)" />
          </Group>
        );
      })}
    </Group>
  );
};
