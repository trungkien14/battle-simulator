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
    pen(p, '0, 0, 0', 0.8 * mudaAlpha, F);
    canvas.drawRect(Skia.XYWHRect(-2, -2, 46, 15), p);
    for (const [x, y, w, h, c] of MUDA_TEXT) {
      pen(p, c, mudaAlpha, F);
      canvas.drawRect(Skia.XYWHRect(x, y, w, h), p);
    }
    canvas.restore();
  }
};

/** Đòn đánh thường AoE của Black Kyurem: hình quạt băng ~70° liền khối sắc cạnh từ tay về phía tấn công. */
const drawKyuremBasicAoe: CastVfxDrawer = (canvas, p, { ev, age, maxAge }) => {
  const pp = Math.max(0, Math.min(1, age / maxAge));
  const expand = 1 - Math.pow(1 - Math.min(1, pp * 1.7), 3);
  const fade = pp < 0.55 ? 1 : Math.max(0, 1 - (pp - 0.55) / 0.45);
  const maxR = ev.radius ?? 57;
  const r = maxR * (0.32 + 0.68 * expand);
  const cx = ev.x1;
  const cy = ev.y1;
  const dirAng = Math.atan2(ev.y2 - ev.y1, ev.x2 - ev.x1);
  const halfFan = (70 * Math.PI) / 180 / 2;

  // Tạo hình quạt băng liền nhau: các đỉnh gai băng nối liên tục qua các khe (không rời rạc)
  const spikeCount = 7;
  const tipScales = [0.84, 0.96, 1.03, 1.08, 1.03, 0.96, 0.84];
  const buildIceFan = (scale: number, valleyFrac: number) => {
    const pb = Skia.PathBuilder.Make();
    pb.moveTo(cx, cy);
    for (let i = 0; i < spikeCount; i++) {
      const aLeft = dirAng - halfFan + (2 * halfFan * i) / spikeCount;
      const aMid = dirAng - halfFan + (2 * halfFan * (i + 0.5)) / spikeCount;
      const aRight = dirAng - halfFan + (2 * halfFan * (i + 1)) / spikeCount;
      const tipR = r * scale * tipScales[i];
      const valR = r * scale * valleyFrac;
      if (i === 0) pb.lineTo(cx + Math.cos(aLeft) * (valR * 0.85), cy + Math.sin(aLeft) * (valR * 0.85));
      pb.lineTo(cx + Math.cos(aMid) * tipR, cy + Math.sin(aMid) * tipR);
      const endR = i === spikeCount - 1 ? valR * 0.85 : valR;
      pb.lineTo(cx + Math.cos(aRight) * endR, cy + Math.sin(aRight) * endR);
    }
    pb.close();
    return pb.build();
  };

  // Lớp nền băng xanh đậm + viền sắc nét
  const outerFan = buildIceFan(1.0, 0.72);
  pen(p, '56, 189, 248', 0.22 * fade, F);
  canvas.drawPath(outerFan, p);
  pen(p, '37, 99, 235', 0.78 * fade, F);
  canvas.drawPath(outerFan, p);
  pen(p, '30, 58, 138', 0.9 * fade, S, 1.8);
  canvas.drawPath(outerFan, p);

  // Lớp tinh thể băng giữa sáng hơn (tạo khối 3D liền quạt)
  const midFan = buildIceFan(0.76, 0.68);
  pen(p, '56, 189, 248', 0.82 * fade, F);
  canvas.drawPath(midFan, p);

  // Lớp lõi băng trắng xanh gần tay
  const innerFan = buildIceFan(0.46, 0.66);
  pen(p, '186, 230, 253', 0.85 * fade, F);
  canvas.drawPath(innerFan, p);

  // Các sống tinh thể trắng/cyan chạy dọc từng mũi băng để phân mảng sáng-tối
  for (let i = 0; i < spikeCount; i++) {
    const aMid = dirAng - halfFan + (2 * halfFan * (i + 0.5)) / spikeCount;
    const tipR = r * tipScales[i];
    pen(p, i % 2 === 0 ? '224, 242, 254' : '125, 211, 252', 0.9 * fade, S, 1.5);
    canvas.drawLine(
      cx + Math.cos(aMid) * (r * 0.14),
      cy + Math.sin(aMid) * (r * 0.14),
      cx + Math.cos(aMid) * tipR,
      cy + Math.sin(aMid) * tipR,
      p,
    );
  }

  // Ánh lóe trắng ở đỉnh quạt & vài mảnh băng nhỏ bay ở rìa ngoài
  pen(p, '255, 255, 255', 0.85 * fade, F);
  canvas.drawCircle(cx + Math.cos(dirAng) * (r * 0.1), cy + Math.sin(dirAng) * (r * 0.1), 3.2 * (1 - pp * 0.5), p);
  for (let i = 0; i < 4; i++) {
    const a = dirAng - halfFan * 0.8 + (1.6 * halfFan * i) / 3;
    const sr = r * (1.06 + 0.14 * pp);
    const sx = cx + Math.cos(a) * sr;
    const sy = cy + Math.sin(a) * sr;
    pen(p, '186, 230, 253', 0.85 * fade, F);
    canvas.drawCircle(sx, sy, 1.6 * fade + 0.6, p);
  }
};

/** VFX Né đòn: vòng sáng vàng nở nhanh + hai chấm tàn ảnh hai bên. */
const drawDodge: CastVfxDrawer = (canvas, p, { ev, age, maxAge }) => {
  const t = Math.min(1, age / maxAge);
  const fade = Math.sin(t * Math.PI);
  const base = (ev.radius ?? 14) * 0.5;
  const r = base * (0.8 + t * 1.2);
  const off = base * (0.4 + t * 1.6);
  pen(p, '253, 224, 71', fade * 0.9, S, 2);
  canvas.drawCircle(ev.x1, ev.y1, r, p);
  pen(p, '255, 255, 255', fade * 0.8, F);
  canvas.drawCircle(ev.x1 - off, ev.y1, 2.5, p);
  canvas.drawCircle(ev.x1 + off, ev.y1, 2.5, p);
};

/** VFX Dash/Blink: vòng chớp ở điểm xuất phát, vệt lướt 2 lớp, vòng nén khí ở điểm đến. */
const drawDash: CastVfxDrawer = (canvas, p, { ev, age, maxAge }) => {
  const t = Math.min(1, age / maxAge);
  const fade = Math.sin(t * Math.PI);
  pen(p, '56, 189, 248', fade * 0.7, S, 2.5);
  canvas.drawCircle(ev.x1, ev.y1, 16 * (1 - t), p);
  pen(p, '255, 255, 255', 1, F);
  canvas.drawCircle(ev.x1, ev.y1, 8 * fade, p);
  pen(p, '56, 189, 248', fade * 0.85, S, 4);
  canvas.drawLine(ev.x1, ev.y1, ev.x2, ev.y2, p);
  pen(p, '255, 255, 255', fade * 0.95, S, 1.8);
  canvas.drawLine(ev.x1, ev.y1, ev.x2, ev.y2, p);
  pen(p, '56, 189, 248', fade * 0.75, S, 2);
  canvas.drawCircle(ev.x2, ev.y2, 18 * (0.4 + 0.6 * t), p);
  pen(p, '255, 255, 255', 1, F);
  canvas.drawCircle(ev.x2, ev.y2, 7 * fade, p);
};

export const IMPERATIVE_VFX: Record<string, CastVfxDrawer> = {
  muda_hit: drawMudaHit,
  road_roller_muda: drawMudaHit,
  muda_barrage: drawMudaBarrage,
  kyurem_basic_aoe: drawKyuremBasicAoe,
  dodge: drawDodge,
  dash: drawDash,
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
