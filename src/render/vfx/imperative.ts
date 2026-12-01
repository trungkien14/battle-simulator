import { PaintStyle, Skia } from '@shopify/react-native-skia';
import type { SkCanvas, SkPaint, SkPicture } from '@shopify/react-native-skia';
import type { SkillCastEvent } from '../../sim/types';
import { WORLD } from '../../sim/types';
import { getAAPaint, pen } from '../skiaDraw';
import { castMaxAge } from './castLifetime';
import { getStandPic, MUDA_WORLD_SCALE } from './mudaBarrage';

/**
 * VFX vẽ TRỰC TIẾP (không dựng node khai báo): mọi VFX thuộc nhóm này của một khung được ghi chung vào MỘT SkPicture
 * (`buildVfxLayer`), BattleCanvas chỉ render 1 node `<Picture>` thay cho hàng chục node mỗi VFX.
 * Chọn các VFX xuất hiện NHIỀU và LIÊN TỤC trước (Muda của Dio: Stand + ~4-5 va chạm chạy chồng mỗi 0.08s mỗi Dio).
 * THÊM VFX vào đây: viết `CastVfxDrawer` + đăng ký trong `IMPERATIVE_VFX`; BattleCanvas tự bỏ qua bản khai báo của skillId đó
 * (vfx/index.tsx CAST_VFX giữ làm dự phòng, không bị gọi cho skillId có ở đây).
 */
export interface DrawVfxCtx {
  ev: SkillCastEvent;
  age: number;
  maxAge: number;
}
export type CastVfxDrawer = (canvas: SkCanvas, p: SkPaint, ctx: DrawVfxCtx) => void;

const F = PaintStyle.Fill;
const S = PaintStyle.Stroke;

/** Va chạm một nhịp Muda: sao chữ thập 4 tia + lõi trắng + 4 hạt bụi (port của mudaHit.tsx, cùng hình/màu/số). */
const drawMudaHit: CastVfxDrawer = (canvas, p, { ev, age, maxAge }) => {
  const pp = Math.max(0, Math.min(1, age / maxAge));
  const fade = 1 - pp;
  const hx = ev.x2;
  const hy = ev.y2;
  const r = 6 + 8 * Math.sin(pp * Math.PI);
  pen(p, '254, 240, 138', 0.95 * fade, S, 2.5);
  canvas.drawLine(hx - r, hy, hx + r, hy, p);
  canvas.drawLine(hx, hy - r, hx, hy + r, p);
  pen(p, '250, 204, 21', 0.8 * fade, S, 1.8);
  canvas.drawLine(hx - r * 0.6, hy - r * 0.6, hx + r * 0.6, hy + r * 0.6, p);
  canvas.drawLine(hx - r * 0.6, hy + r * 0.6, hx + r * 0.6, hy - r * 0.6, p);
  pen(p, '255, 255, 255', 1, F);
  canvas.drawCircle(hx, hy, 3 * fade, p);
  pen(p, '254, 240, 138', 0.7 * fade, F);
  canvas.drawCircle(hx - 6 * pp, hy - 8 * pp, 1.5, p);
  canvas.drawCircle(hx + 8 * pp, hy - 5 * pp, 1.5, p);
  canvas.drawCircle(hx - 4 * pp, hy + 6 * pp, 1.5, p);
  canvas.drawCircle(hx + 7 * pp, hy + 7 * pp, 1.5, p);
};

// Chữ "MUDA!" pixel: [x, y, w, h, màu]; nền đen đứng đầu.
const Y1 = '254, 240, 138';
const Y2 = '250, 204, 21';
const RED = '239, 68, 68';
const MUDA_TEXT: [number, number, number, number, string][] = [
  [1, 1, 2, 10, Y1], [3, 3, 2, 5, Y2], [5, 1, 2, 10, Y1], // M
  [9, 1, 2, 9, Y1], [11, 9, 3, 2, Y1], [14, 1, 2, 9, Y1], // U
  [18, 1, 2, 10, Y1], [20, 1, 4, 2, Y1], [23, 3, 2, 6, Y1], [20, 9, 4, 2, Y1], // D
  [27, 2, 2, 9, Y1], [29, 1, 3, 2, Y1], [29, 5, 3, 2, Y1], [32, 2, 2, 9, Y1], // A
  [37, 1, 2, 7, RED], [37, 9, 2, 2, RED], // !
];

/** Stand The World tung bão đấm Muda (port của mudaBarrage.tsx): hào quang, sprite 4 khung 15fps, sao va chạm, chữ MUDA! bay lên. */
const drawMudaBarrage: CastVfxDrawer = (canvas, p, { ev, age }) => {
  const chargeDur = ev.chargeDuration ?? 1.35;
  if (age >= chargeDur) return;
  const WS = MUDA_WORLD_SCALE;
  const dioX = ev.x1;
  const enemyX = ev.x2;
  const enemyY = ev.y2;
  const dirSign = enemyX >= dioX ? 1 : -1;
  const standX = enemyX - dirSign * 22 * WS;
  const standY = enemyY - 8 * WS;
  const frameIdx = Math.floor(age * 15) % 4;
  const pic = getStandPic(frameIdx);
  const remain = chargeDur - age;
  const fade = remain < 0.15 ? Math.max(0, remain / 0.15) : 1;
  const punchCycle = (age % 0.12) / 0.12;
  const mudaOffset = punchCycle * 14;
  const mudaAlpha = (1 - punchCycle) * fade;
  const impactX = enemyX + (frameIdx % 2 === 0 ? 3 : -3);
  const impactY = enemyY - 6 + (frameIdx === 1 ? -4 : 2);
  const starR = 8 + 6 * Math.sin(punchCycle * Math.PI);

  pen(p, '250, 204, 21', 0.25 * fade, F);
  canvas.drawCircle(standX, standY, 24 * WS, p);
  pen(p, '254, 240, 138', 0.35 * fade, F);
  canvas.drawCircle(standX + dirSign * 6 * WS, standY - 4 * WS, 19 * WS, p);

  if (pic) {
    canvas.save();
    canvas.translate(standX, standY);
    canvas.scale(dirSign, 1);
    canvas.scale(0.75 * WS, 0.75 * WS);
    canvas.translate(-32, -48);
    if (fade < 1) {
      pen(p, '0, 0, 0', fade, F); // alpha của layer = độ mờ cả nhóm (như opacity của Group)
      canvas.saveLayer(p);
      canvas.drawPicture(pic);
      canvas.restore();
    } else {
      canvas.drawPicture(pic);
    }
    canvas.restore();
  }

  pen(p, '254, 240, 138', 0.95 * fade, S, 2.5);
  canvas.drawLine(impactX - starR, impactY, impactX + starR, impactY, p);
  canvas.drawLine(impactX, impactY - starR, impactX, impactY + starR, p);
  pen(p, '255, 255, 255', 1, F);
  canvas.drawCircle(impactX, impactY, 3 * fade, p);

  if (mudaAlpha > 0.01) {
    canvas.save();
    canvas.translate(impactX - dirSign * 8 - 14, impactY - 14 - mudaOffset);
    canvas.scale(0.7, 0.7);
    pen(p, '0, 0, 0', mudaAlpha, F);
    canvas.saveLayer(p); // opacity cả nhóm chữ (nền đen + chữ) như Group opacity cũ
    pen(p, '0, 0, 0', 0.8, F);
    canvas.drawRect(Skia.XYWHRect(-2, -2, 46, 15), p);
    for (const [x, y, w, h, c] of MUDA_TEXT) {
      pen(p, c, 1, F);
      canvas.drawRect(Skia.XYWHRect(x, y, w, h), p);
    }
    canvas.restore();
    canvas.restore();
  }
};

export const IMPERATIVE_VFX: Record<string, CastVfxDrawer> = {
  muda_hit: drawMudaHit,
  road_roller_muda: drawMudaHit,
  muda_barrage: drawMudaBarrage,
};

export const isImperativeVfx = (skillId: string): boolean => skillId in IMPERATIVE_VFX;

/** Ghi mọi VFX trực tiếp của khung này vào 1 picture; null nếu không có VFX nào thuộc nhóm này (khỏi dựng node). */
export function buildVfxLayer(casts: SkillCastEvent[], simNow: number): SkPicture | null {
  let rec: ReturnType<typeof Skia.PictureRecorder> | null = null;
  let canvas: SkCanvas | null = null;
  const p = getAAPaint();
  for (const ev of casts) {
    const draw = IMPERATIVE_VFX[ev.skillId];
    if (!draw) continue;
    const age = simNow - ev.time;
    const maxAge = castMaxAge(ev);
    if (age < 0 || age > maxAge) continue;
    if (!rec) {
      rec = Skia.PictureRecorder();
      canvas = rec.beginRecording(Skia.XYWHRect(0, 0, WORLD.w, WORLD.h));
    }
    draw(canvas!, p, { ev, age, maxAge });
  }
  return rec ? rec.finishRecordingAsPicture() : null;
}
