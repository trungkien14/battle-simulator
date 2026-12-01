import React from 'react';
import { Circle, Group, Line, Picture, Rect, Skia, vec } from '@shopify/react-native-skia';
import type { CastVfxContext } from './vfxTypes';
import { MUDA_SCALE } from '../sprites';

/** Cỡ The World khi Muda: thu nhỏ 15% (Muda) rồi thêm 15% nữa so với cỡ gốc. */
const WORLD_SCALE = MUDA_SCALE * 0.85;

/** Cỡ The World khi Muda, dùng chung với bản vẽ trực tiếp (vfx/imperative.ts). */
export const MUDA_WORLD_SCALE = WORLD_SCALE;

// Base64 4-frame sprite sheet of The World performing MUDA MUDA barrage punches (256x96)
const THE_WORLD_PUNCHES_BASE64 = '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';

let standImg: ReturnType<typeof Skia.Image.MakeImageFromEncoded> | null = null;
const framePics: ReturnType<typeof Skia.PictureRecorder.prototype.finishRecordingAsPicture>[] = [];

function initStandPics() {
  if (framePics.length === 4) return;
  try {
    const data = Skia.Data.fromBase64(THE_WORLD_PUNCHES_BASE64);
    standImg = Skia.Image.MakeImageFromEncoded(data);
    if (!standImg) return;

    const fw = 64;
    const fh = 96;
    const paint = Skia.Paint();
    paint.setAntiAlias(false);

    for (let i = 0; i < 4; i++) {
      const rec = Skia.PictureRecorder();
      const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, fw, fh));
      canvas.drawImageRect(standImg, Skia.XYWHRect(i * fw, 0, fw, fh), Skia.XYWHRect(0, 0, fw, fh), paint);
      framePics[i] = rec.finishRecordingAsPicture();
    }
  } catch (e) {
    console.warn('Failed to load The World punches:', e);
  }
}

/** Khung hình The World thứ i (0..3) cho bản vẽ trực tiếp (vfx/imperative.ts); giải mã sheet lần đầu rồi cache. */
export function getStandPic(i: number) {
  initStandPics();
  return framePics[i];
}

/**
 * VFX Triệu hồi Stand The World tung bão đấm Muda Muda liên hoàn:
 * - Stand The World xuất hiện SÁT TRƯỚC MẶT KẺ ĐỊCH (target x2, y2).
 * - Hoạt ảnh 4 frame đấm cực nhanh (15 FPS, loop liên tục từ video pixilart).
 * - Hào quang Stand vàng rực rỡ tỏa sáng quanh The World.
 * - Chữ "MUDA!" bay lên theo từng nhịp đấm tại điểm va chạm.
 * - Tia sáng ngôi sao vàng chói lòa tại ngực đối thủ.
 */
export function renderMudaBarrage(ctx: CastVfxContext): React.ReactElement | null {
  const { ev, age, keyBase } = ctx;
  const chargeDur = ev.chargeDuration ?? 1.35;
  if (age >= chargeDur) return null;

  initStandPics();

  const dioX = ev.x1;
  const enemyX = ev.x2;
  const enemyY = ev.y2;

  // Xác định hướng nhìn của The World (luôn hướng về phía kẻ địch)
  const dirSign = enemyX >= dioX ? 1 : -1;

  // The World xuất hiện ngay sát trước mặt kẻ địch (cách ngực kẻ địch 22px)
  const standX = enemyX - dirSign * 22 * WORLD_SCALE;
  const standY = enemyY - 8 * WORLD_SCALE;

  // Tốc độ đấm: 15 FPS (chu kỳ 4 frame trong ~0.26s)
  const frameIdx = Math.floor(age * 15) % 4;
  const currentPic = framePics[frameIdx];

  // Độ mờ dần khi sắp hết đòn (0.15s cuối)
  const remain = chargeDur - age;
  const fade = remain < 0.15 ? Math.max(0, remain / 0.15) : 1;

  // Hiệu ứng chữ MUDA bay lên dồn dập theo nhịp đấm (nhịp 0.12s)
  const punchCycle = (age % 0.12) / 0.12;
  const mudaOffset = punchCycle * 14;
  const mudaAlpha = (1 - punchCycle) * fade;

  // Điểm va chạm nắm đấm vào ngực kẻ địch
  const impactX = enemyX + (frameIdx % 2 === 0 ? 3 : -3);
  const impactY = enemyY - 6 + (frameIdx === 1 ? -4 : 2);
  const starR = 8 + 6 * Math.sin(punchCycle * Math.PI);

  return (
    <Group key={`${keyBase}-stand-muda`}>
      {/* 1. Hào quang Stand (Stand Aura) vàng kim chói lọi quanh The World */}
      <Circle
        cx={standX}
        cy={standY}
        r={24 * WORLD_SCALE}
        color={`rgba(250, 204, 21, ${0.25 * fade})`}
      />
      <Circle
        cx={standX + dirSign * 6 * WORLD_SCALE}
        cy={standY - 4 * WORLD_SCALE}
        r={19 * WORLD_SCALE}
        color={`rgba(254, 240, 138, ${0.35 * fade})`}
      />

      {/* 2. Stand The World thực hiện bão nắm đấm (15 FPS animation) */}
      {currentPic && (
        <Group
          transform={[
            { translateX: standX },
            { translateY: standY },
            { scaleX: dirSign },
            { scale: 0.75 * WORLD_SCALE },
            { translateX: -32 },
            { translateY: -48 },
          ]}
          opacity={fade}
        >
          <Picture picture={currentPic} />
        </Group>
      )}

      {/* 3. Tia sáng ngôi sao va chạm tại ngực kẻ địch */}
      <Line
        p1={vec(impactX - starR, impactY)}
        p2={vec(impactX + starR, impactY)}
        color={`rgba(254, 240, 138, ${0.95 * fade})`}
        strokeWidth={2.5}
      />
      <Line
        p1={vec(impactX, impactY - starR)}
        p2={vec(impactX, impactY + starR)}
        color={`rgba(254, 240, 138, ${0.95 * fade})`}
        strokeWidth={2.5}
      />
      <Circle cx={impactX} cy={impactY} r={3 * fade} color="#ffffff" />

      {/* 4. Chữ "MUDA!" bay lên dồn dập ngay cạnh nắm đấm */}
      <Group
        transform={[
          { translateX: impactX - dirSign * 8 - 14 },
          { translateY: impactY - 14 - mudaOffset },
          { scale: 0.7 },
        ]}
        opacity={mudaAlpha}
      >
        <Rect x={-2} y={-2} width={46} height={15} color="rgba(0, 0, 0, 0.8)" />
        {/* M */}
        <Rect x={1} y={1} width={2} height={10} color="#fef08a" />
        <Rect x={3} y={3} width={2} height={5} color="#facc15" />
        <Rect x={5} y={1} width={2} height={10} color="#fef08a" />
        {/* U */}
        <Rect x={9} y={1} width={2} height={9} color="#fef08a" />
        <Rect x={11} y={9} width={3} height={2} color="#fef08a" />
        <Rect x={14} y={1} width={2} height={9} color="#fef08a" />
        {/* D */}
        <Rect x={18} y={1} width={2} height={10} color="#fef08a" />
        <Rect x={20} y={1} width={4} height={2} color="#fef08a" />
        <Rect x={23} y={3} width={2} height={6} color="#fef08a" />
        <Rect x={20} y={9} width={4} height={2} color="#fef08a" />
        {/* A */}
        <Rect x={27} y={2} width={2} height={9} color="#fef08a" />
        <Rect x={29} y={1} width={3} height={2} color="#fef08a" />
        <Rect x={29} y={5} width={3} height={2} color="#fef08a" />
        <Rect x={32} y={2} width={2} height={9} color="#fef08a" />
        {/* ! */}
        <Rect x={37} y={1} width={2} height={7} color="#ef4444" />
        <Rect x={37} y={9} width={2} height={2} color="#ef4444" />
      </Group>
    </Group>
  );
}
