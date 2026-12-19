import { BlendMode, PaintStyle, Skia } from '@shopify/react-native-skia';
import type { SkCanvas, SkColor, SkPaint, SkPicture } from '@shopify/react-native-skia';
import { BUSH_REVEAL_SEC, isStealthed } from '../sim/bush';
import type { Sim } from '../sim/sim';
import { LOW_HP_FRAC, tension } from '../sim/tension';
import { WORLD } from '../sim/types';
import type { Unit, UnitTrait } from '../sim/types';
import { getUnitSprite } from './sprites';
import { KELDEO_HORN_OFFSETS } from './spriteData/keldeoHorn';
import { planRoleColor } from './planOverlay';
import { col, getAAPaint, pen } from './skiaDraw';
import type { RenderSprite } from './sprites';

const TEAM_COLOR = ['#3b82f6', '#ef4444'];

/** Đội trưởng vẽ to hơn 10% (CHỈ render: `u.size` va chạm không đổi). */
export const CAPTAIN_DRAW_SCALE = 1.1;
/** Màu chấm phẩm chất (B28): cuồng chiến đỏ, thần tốc vàng, bí thuật tím, kiên cố xanh. */
const TRAIT_COLOR: Record<UnitTrait, string> = {
  berserk: '#ef4444',
  swift: '#facc15',
  arcane: '#a855f7',
  bulwark: '#38bdf8',
};

/** Màu thanh máu: xanh lá; khi ở cặp cuối mà máu <= 30% thì nhấp nháy đỏ/vàng (~4Hz, theo đồng hồ thật). */
export function hpColor(u: Unit): string {
  if (tension.active && u.hp / u.maxHp <= LOW_HP_FRAC) {
    return Math.floor(performance.now() / 120) % 2 === 0 ? '#ef4444' : '#fef08a';
  }
  return '#4ade80';
}

let sharedPaint: SkPaint | null = null;
const getPaint = (): SkPaint => {
  if (!sharedPaint) {
    sharedPaint = Skia.Paint();
    sharedPaint.setAntiAlias(false); // cạnh pixel sắc nét, giống `record()` trong BattleCanvas
  }
  return sharedPaint;
};

let stealthPaint: SkPaint | null = null;
const getStealthPaint = (): SkPaint => {
  if (!stealthPaint) {
    stealthPaint = Skia.Paint();
    stealthPaint.setAlphaf(0.42);
  }
  return stealthPaint;
};

let sacredAuraOuterPaint: SkPaint | null = null;
const getSacredAuraOuterPaint = (): SkPaint => {
  if (!sacredAuraOuterPaint) {
    sacredAuraOuterPaint = Skia.Paint();
    sacredAuraOuterPaint.setAlphaf(0.65);
    sacredAuraOuterPaint.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color('rgba(249, 115, 22, 0.95)'), BlendMode.SrcATop));
  }
  return sacredAuraOuterPaint;
};

let sacredAuraInnerPaint: SkPaint | null = null;
const getSacredAuraInnerPaint = (): SkPaint => {
  if (!sacredAuraInnerPaint) {
    sacredAuraInnerPaint = Skia.Paint();
    sacredAuraInnerPaint.setAlphaf(0.7);
    sacredAuraInnerPaint.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color('rgba(253, 224, 71, 0.95)'), BlendMode.SrcATop));
  }
  return sacredAuraInnerPaint;
};

type Beam = NonNullable<RenderSprite['beam']>;

/** Đòn đánh thường Ho-oh/Charizard: cầu lửa bay + nổ (bản vẽ trực tiếp của renderFireSparks cũ, cùng hình/màu/số). */
function drawFireSparks(canvas: SkCanvas, p: SkPaint, beam: Beam) {
  const prog = beam.progress;
  const dx = beam.x2 - beam.x1;
  const dy = beam.y2 - beam.y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const FLY = 0.45;
  const t = Math.min(1, prog / FLY);
  const muzzle = Math.max(0, 1 - prog / 0.25);
  const burstP = Math.min(1, Math.max(0, (prog - FLY) / (1 - FLY)));
  const burstFade = 1 - burstP;
  const atX = (tt: number, side = 0) => beam.x1 + dx * tt + nx * side;
  const atY = (tt: number, side = 0) => beam.y1 + dy * tt + ny * side;
  const F = PaintStyle.Fill;
  const S = PaintStyle.Stroke;
  if (muzzle > 0) {
    pen(p, '239, 68, 68', muzzle * 0.55, F);
    canvas.drawCircle(beam.x1, beam.y1, 11 * muzzle, p);
    pen(p, '253, 224, 71', muzzle * 0.95, F);
    canvas.drawCircle(beam.x1, beam.y1, 6 * muzzle, p);
  }
  if (prog < FLY) {
    const hx = atX(t);
    const hy = atY(t);
    const tt = Math.max(0, t - 0.3);
    pen(p, '249, 115, 22', 0.55, S, 10);
    canvas.drawLine(atX(tt), atY(tt), hx, hy, p);
    pen(p, '253, 186, 60', 0.9, S, 5);
    canvas.drawLine(atX(tt), atY(tt), hx, hy, p);
    for (let j = 0; j < 3; j++) {
      const et = Math.max(0, t - 0.1 * (j + 1));
      const side = (j % 2 === 0 ? 1 : -1) * (3 + j * 1.5);
      pen(p, '251, 146, 60', 0.9 - j * 0.2, F);
      canvas.drawCircle(atX(et, side), atY(et, side), 2.2 - j * 0.5, p);
    }
    pen(p, '239, 68, 68', 0.45, F);
    canvas.drawCircle(hx, hy, 10, p);
    pen(p, '249, 115, 22', 0.95, F);
    canvas.drawCircle(hx, hy, 6.5, p);
    pen(p, '253, 224, 71', 1, F);
    canvas.drawCircle(hx, hy, 3.8, p);
    pen(p, '255, 255, 255', 1, F);
    canvas.drawCircle(hx, hy, 1.8, p);
  }
  if (burstP > 0 && burstP < 1) {
    pen(p, '239, 68, 68', burstFade * 0.55, F);
    canvas.drawCircle(beam.x2, beam.y2, 5 + 11 * burstP, p);
    pen(p, '253, 224, 71', burstFade * 0.95, F);
    canvas.drawCircle(beam.x2, beam.y2, 2 + 7 * burstFade, p);
    pen(p, '253, 186, 116', burstFade * 0.85, S, 0.8 + 1.8 * burstFade);
    canvas.drawCircle(beam.x2, beam.y2, 6 + 16 * burstP, p);
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4 + 0.4;
      const l0 = 3 + 5 * burstP;
      const l1 = 6 + 20 * burstP;
      pen(p, k % 2 === 0 ? '253, 224, 71' : '249, 115, 22', burstFade, S, 0.5 + 2.2 * burstFade);
      canvas.drawLine(
        beam.x2 + Math.cos(ang) * l0,
        beam.y2 + Math.sin(ang) * l0,
        beam.x2 + Math.cos(ang) * l1,
        beam.y2 + Math.sin(ang) * l1,
        p
      );
    }
  }
}

/** Đòn đánh thường Cresselia: bắn ra 1 quả cầu năng lượng màu hồng bay tới đích rồi bung nổ. */
function drawPinkOrb(canvas: SkCanvas, p: SkPaint, beam: Beam) {
  const prog = beam.progress;
  const dx = beam.x2 - beam.x1;
  const dy = beam.y2 - beam.y1;
  const FLY = 0.55;
  const t = Math.min(1, prog / FLY);
  const muzzle = Math.max(0, 1 - prog / 0.25);
  const burstP = Math.min(1, Math.max(0, (prog - FLY) / (1 - FLY)));
  const burstFade = 1 - burstP;
  const atX = (tt: number) => beam.x1 + dx * tt;
  const atY = (tt: number) => beam.y1 + dy * tt;
  const F = PaintStyle.Fill;
  const S = PaintStyle.Stroke;

  if (muzzle > 0) {
    pen(p, '236, 72, 153', muzzle * 0.55, F);
    canvas.drawCircle(beam.x1, beam.y1, 9 * muzzle, p);
    pen(p, '251, 207, 232', muzzle * 0.9, F);
    canvas.drawCircle(beam.x1, beam.y1, 4.5 * muzzle, p);
  }

  if (prog < FLY) {
    const hx = atX(t);
    const hy = atY(t);
    const tt = Math.max(0, t - 0.28);
    pen(p, '236, 72, 153', 0.4, S, 7);
    canvas.drawLine(atX(tt), atY(tt), hx, hy, p);
    pen(p, '244, 114, 182', 0.8, S, 3);
    canvas.drawLine(atX(tt), atY(tt), hx, hy, p);

    pen(p, '236, 72, 153', 0.38, F);
    canvas.drawCircle(hx, hy, 9.5, p);
    pen(p, '244, 114, 182', 0.9, F);
    canvas.drawCircle(hx, hy, 6.2, p);
    pen(p, '251, 207, 232', 1, F);
    canvas.drawCircle(hx, hy, 3.6, p);
    pen(p, '255, 255, 255', 1, F);
    canvas.drawCircle(hx, hy, 1.8, p);
  }

  if (burstP > 0 && burstP < 1) {
    pen(p, '236, 72, 153', burstFade * 0.5, F);
    canvas.drawCircle(beam.x2, beam.y2, 4 + 10 * burstP, p);
    pen(p, '244, 114, 182', burstFade * 0.9, S, 1 + 1.8 * burstFade);
    canvas.drawCircle(beam.x2, beam.y2, 5 + 13 * burstP, p);
    pen(p, '255, 255, 255', burstFade * 0.95, F);
    canvas.drawCircle(beam.x2, beam.y2, 2 + 4 * burstFade, p);
  }
}

/** Đòn đánh thường Keldeo: bắn ra đường kiếm khí lưỡi liềm màu cam sắc bén, kèm dư ảnh & tia năng lượng. */
function drawSwordWave(canvas: SkCanvas, p: SkPaint, beam: Beam) {
  const prog = beam.progress;
  const dx = beam.x2 - beam.x1;
  const dy = beam.y2 - beam.y1;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;
  const FLY = 0.62;
  const t = Math.min(1, prog / FLY);
  const muzzle = Math.max(0, 1 - prog / 0.22);
  const burstP = Math.min(1, Math.max(0, (prog - FLY) / (1 - FLY)));
  const burstFade = 1 - burstP;
  const F = PaintStyle.Fill;
  const S = PaintStyle.Stroke;

  const drawArcBlade = (
    cx: number,
    cy: number,
    ax: number,
    ay: number,
    px: number,
    py: number,
    span: number,
    sweep: number,
    front: number,
    back: number,
    rgb: string,
    alpha: number
  ) => {
    const pb = Skia.PathBuilder.Make();
    const w1x = cx + px * span - ax * sweep;
    const w1y = cy + py * span - ay * sweep;
    const w2x = cx - px * span - ax * sweep;
    const w2y = cy - py * span - ay * sweep;
    pb.moveTo(w1x, w1y);
    pb.quadTo(cx + ax * front, cy + ay * front, w2x, w2y);
    pb.quadTo(cx + ax * back, cy + ay * back, w1x, w1y);
    pb.close();
    pen(p, rgb, alpha, F);
    canvas.drawPath(pb.build(), p);
  };

  // Lóe sáng xuất phát khi vung sừng bắn kiếm khí
  if (muzzle > 0) {
    pen(p, '194, 65, 12', muzzle * 0.55, F);
    canvas.drawCircle(beam.x1, beam.y1, 10 * muzzle, p);
    pen(p, '253, 224, 71', muzzle * 0.85, F);
    canvas.drawCircle(beam.x1, beam.y1, 4.5 * muzzle, p);
  }

  // Pha bay: lưỡi liềm kiếm khí mảnh, sắc bén + 2 dư ảnh + tia năng lượng ở 2 đầu cánh
  if (prog < FLY) {
    const cx = beam.x1 + dx * t;
    const cy = beam.y1 + dy * t;
    const flyFade = Math.min(1, prog / 0.08);

    // 2 dư ảnh lưỡi liềm mờ dần phía sau
    for (let i = 2; i >= 1; i--) {
      const et = Math.max(0, t - i * 0.11);
      if (et <= 0) continue;
      const ex = beam.x1 + dx * et;
      const ey = beam.y1 + dy * et;
      const sc = 1 - i * 0.16;
      drawArcBlade(ex, ey, ux, uy, nx, ny, 16 * sc, 9 * sc, 9 * sc, 6 * sc, '234, 88, 12', (0.45 - i * 0.14) * flyFade);
    }

    // Lưỡi kiếm khí chính: viền cam đậm -> thân cam rực -> vàng sáng -> mép cắt trắng
    drawArcBlade(cx, cy, ux, uy, nx, ny, 20, 11, 13.5, 3.5, '194, 65, 12', 0.78 * flyFade);
    drawArcBlade(cx, cy, ux, uy, nx, ny, 18, 10, 12, 6, '249, 115, 22', 0.95 * flyFade);
    drawArcBlade(cx, cy, ux, uy, nx, ny, 16.5, 9, 11.4, 7.6, '253, 224, 71', 0.96 * flyFade);
    drawArcBlade(cx, cy, ux, uy, nx, ny, 14.5, 8, 11, 9, '254, 249, 195', 0.98 * flyFade);

    // Hạt kiếm khí bay văng từ 2 đầu cánh
    for (const side of [-1, 1]) {
      const wx = cx + nx * (15 * side) - ux * 10;
      const wy = cy + ny * (15 * side) - uy * 10;
      pen(p, '253, 224, 71', 0.85 * flyFade, F);
      canvas.drawCircle(wx - ux * 4, wy - uy * 4, 1.8, p);
      pen(p, '234, 88, 12', 0.65 * flyFade, F);
      canvas.drawCircle(wx - ux * 9 + nx * (2 * side), wy - uy * 9 + ny * (2 * side), 1.4, p);
    }
  }

  // Pha trúng đích: vết chém thuôn nhọn chữ X + vòng xung kích màu cam
  if (burstP > 0 && burstP < 1) {
    const drawSlashCut = (ang: number, halfLen: number, maxW: number) => {
      const sx = Math.cos(ang);
      const sy = Math.sin(ang);
      const px = -sy;
      const py = sx;
      const pb = Skia.PathBuilder.Make();
      pb.moveTo(beam.x2 - sx * halfLen, beam.y2 - sy * halfLen);
      pb.quadTo(beam.x2 + px * maxW, beam.y2 + py * maxW, beam.x2 + sx * halfLen, beam.y2 + sy * halfLen);
      pb.quadTo(beam.x2 - px * maxW, beam.y2 - py * maxW, beam.x2 - sx * halfLen, beam.y2 - sy * halfLen);
      pb.close();
      return pb.build();
    };

    const baseAng = Math.atan2(dy, dx) + 0.75;
    const len1 = 16 + burstP * 8;
    const w1 = 4.2 * burstFade;
    pen(p, '194, 65, 12', burstFade * 0.8, F);
    canvas.drawPath(drawSlashCut(baseAng, len1, w1 * 1.4), p);
    pen(p, '249, 115, 22', burstFade * 0.95, F);
    canvas.drawPath(drawSlashCut(baseAng, len1 * 0.92, w1 * 0.8), p);
    pen(p, '255, 255, 255', burstFade * 0.98, F);
    canvas.drawPath(drawSlashCut(baseAng, len1 * 0.8, w1 * 0.38), p);

    // Nhát chém phụ tạo góc chữ X sắc
    const len2 = 12 + burstP * 6;
    pen(p, '234, 88, 12', burstFade * 0.7, F);
    canvas.drawPath(drawSlashCut(baseAng - 1.35, len2, w1 * 1.1), p);
    pen(p, '254, 240, 138', burstFade * 0.9, F);
    canvas.drawPath(drawSlashCut(baseAng - 1.35, len2 * 0.82, w1 * 0.45), p);

    // Vòng sóng xung kích cam
    pen(p, '249, 115, 22', burstFade * 0.75, S, 2.2 * burstFade + 0.6);
    canvas.drawCircle(beam.x2, beam.y2, 5 + 16 * burstP, p);
  }
}

/** Tia laze đánh thường (Lugia xanh cyan, Rayquaza xanh lá): hào quang miệng, tia 2 lớp, lóe tại điểm trúng. */
function drawLaser(canvas: SkCanvas, p: SkPaint, beam: Beam, defId: string) {
  const glow = defId === 'rayquaza' ? '74, 222, 128' : '56, 189, 248';
  const core = defId === 'rayquaza' ? '220, 252, 231' : '255, 255, 255';
  const a = beam.alpha;
  pen(p, glow, a * 0.7, PaintStyle.Fill);
  canvas.drawCircle(beam.x1, beam.y1, 7 * a, p);
  pen(p, core, a * 0.95, PaintStyle.Fill);
  canvas.drawCircle(beam.x1, beam.y1, 3.5 * a, p);
  pen(p, glow, a * 0.65, PaintStyle.Stroke, beam.width + 5);
  canvas.drawLine(beam.x1, beam.y1, beam.x2, beam.y2, p);
  pen(p, core, a * 0.95, PaintStyle.Stroke, beam.width);
  canvas.drawLine(beam.x1, beam.y1, beam.x2, beam.y2, p);
  pen(p, glow, a * 0.6, PaintStyle.Fill);
  canvas.drawCircle(beam.x2, beam.y2, 9 * a, p);
  pen(p, core, a * 0.95, PaintStyle.Fill);
  canvas.drawCircle(beam.x2, beam.y2, 4.5 * a, p);
}

export interface UnitLayer {
  /** Lớp nền của mọi quân có sprite (chọn viền, bóng, vạch đội, sprite, thanh máu/mana) ghi sẵn thành 1 SkPicture. */
  picture: SkPicture;
  /** Kết quả getUnitSprite của từng quân (theo id) để BattleCanvas dựng lớp phủ mà KHÔNG gọi lại getUnitSprite (gọi 2 lần/khung sẽ làm sai trung bình chuyển động `tr.m`). */
  sprites: Map<number, RenderSprite>;
}

/**
 * Ghi MỘT picture cho toàn bộ phần "thân" của các quân có sprite, thay cho ~10 node Skia khai báo mỗi quân.
 * Lý do: cây node khai báo bị React dựng lại + Skia đối chiếu/đẩy prop sang native MỖI KHUNG trên JS thread (18 vs 18 ≈ 360+ node);
 * vẽ lệnh trực tiếp lên canvas ghi hình chỉ tốn vài lệnh Skia mỗi quân. Hình ảnh sinh ra giống hệt bản cũ.
 * getUnitSprite vẫn gọi cho MỌI quân (kể cả ngoài màn hình) để track hướng/máu không bị lệch; chỉ bước vẽ mới được cắt theo khung nhìn.
 */
export function buildUnitLayer(sim: Sim, now: number, viewL: number, viewR: number, pickedId: number | undefined): UnitLayer {
  const sprites = new Map<number, RenderSprite>();
  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, WORLD.w, WORLD.h));
  const paint = getPaint();
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    paint.setColor(col(color));
    canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  };
  const simNow = sim.tick / 30;

  const HORN_DIR_BY_DIR: Record<number, [number, number]> = {
    0: [0, -17],
    1: [10, -15],
    2: [13, -15],
    3: [9, -15],
    4: [0, -17],
    5: [-9, -15],
    6: [-13, -15],
    7: [-10, -15],
  };

  for (const u of sim.units) {
    const isHurt = u.hurtUntil !== undefined && simNow < u.hurtUntil;
    const spr = getUnitSprite(u, now, sim.units, isHurt, sim.unitById); // isHurt -> lấy bản nhuộm đỏ dựng sẵn; unitById O(1)
    if (!spr) continue; // quân không có sprite: BattleCanvas tự vẽ nhánh ô vuông
    sprites.set(u.id, spr);
    if (u.x + 120 < viewL || u.x - 120 > viewR) continue; // ngoài khung nhìn: không ghi lệnh vẽ

    const { pic, fw, fh, baseFw, drawSize: baseDraw, pose, flip, shadowScale } = spr;
    const drawSize = u.squadRole === 'captain' ? baseDraw * CAPTAIN_DRAW_SCALE : baseDraw;
    const s = u.size;

    if (pickedId === u.id) {
      fill(Math.round(u.x - s / 2) - 3, Math.round(u.y - s / 2) - 3, s + 6, s + 6, '#ffffff');
    }

    const shadowY = u.y + drawSize * 0.28;
    const shadowW = drawSize * 0.44 * shadowScale;
    fill(u.x - shadowW / 2, shadowY, shadowW, 3 * shadowScale, '#00000044');
    fill(u.x - drawSize * 0.22, shadowY + 3, drawSize * 0.44, 2, TEAM_COLOR[u.team]);

    const stealthed = isStealthed(u, simNow);
    const revealedInBush = u.bushId !== undefined && u.revealUntil !== undefined && simNow < u.revealUntil;

    // Road Roller của Dio đẩy sprite lên -9999 (đã được VFX vẽ thay): khỏi ghi lệnh vẽ ngoài màn hình
    if (pose.dy > -2000) {
      // Cùng thứ tự biến đổi với mảng transform khai báo cũ: dịch -> xoay -> lật/co giãn -> scale về cỡ vẽ -> dời tâm khung
      const k = drawSize / (baseFw || fw);
      if (stealthed) canvas.saveLayer(getStealthPaint());
      // Aura vàng cam Sacred Sword bám sát mép silhouette sprite (không dùng hình tròn)
      if (u.sacredSwordUntil && simNow < u.sacredSwordUntil) {
        const pulse = 1 + 0.03 * Math.sin(now * 14);
        for (const [sc, lp] of [[1.14 * pulse, getSacredAuraOuterPaint()], [1.07 * pulse, getSacredAuraInnerPaint()]] as const) {
          canvas.saveLayer(lp);
          canvas.save();
          canvas.translate(u.x + pose.dx, u.y - 4 + pose.dy);
          if (pose.rot !== 0) canvas.rotate((pose.rot * 180) / Math.PI, 0, 0);
          canvas.scale(flip * pose.sx * sc, pose.sy * sc);
          canvas.scale(k, k);
          canvas.translate(-fw / 2, -fh / 2);
          canvas.drawPicture(pic);
          canvas.restore();
          canvas.restore();
        }
      }
      canvas.save();
      canvas.translate(u.x + pose.dx, u.y - 4 + pose.dy);
      if (pose.rot !== 0) canvas.rotate((pose.rot * 180) / Math.PI, 0, 0); // Skia.rotate nhận ĐỘ, pose.rot là radian
      canvas.scale(flip * pose.sx, pose.sy);
      canvas.scale(k, k);
      canvas.translate(-fw / 2, -fh / 2);
      canvas.drawPicture(pic);
      canvas.restore();
      if (stealthed) canvas.restore();
    }

    if (revealedInBush && u.revealUntil !== undefined) {
      const frac = Math.min(1, Math.max(0, (u.revealUntil - simNow) / BUSH_REVEAL_SEC));
      const ap = getAAPaint();
      pen(ap, '250, 204, 21', 0.85 * frac, PaintStyle.Stroke, 1.8);
      canvas.drawCircle(u.x, u.y, s * 0.72, ap);
    }

    // Tia/đốm lửa đánh thường vẽ ngay sau thân quân này (giữ thứ tự xen kẽ từng quân như bản khai báo cũ)
    if (spr.beam) {
      if (u.defId === 'hooh' || u.defId === 'charizard') drawFireSparks(canvas, getAAPaint(), spr.beam);
      else if (u.defId === 'cresselia') drawPinkOrb(canvas, getAAPaint(), spr.beam);
      else if (u.defId === 'keldeo') drawSwordWave(canvas, getAAPaint(), spr.beam);
      else drawLaser(canvas, getAAPaint(), spr.beam, u.defId);
    }

    const barW = drawSize * 0.5;
    const barX = u.x - barW / 2;
    const barY = u.y - drawSize / 2 - 7;
    fill(barX, barY, barW, 2, '#00000088');
    fill(barX, barY, Math.max(0, (u.hp / u.maxHp) * barW), 2, hpColor(u));
    // Chấm vai theo kế hoạch đội (B16): chấm 3x3 phía trên đầu trái thanh máu; null = không có kế hoạch/đang tắt
    const roleColor = planRoleColor(sim, u);
    if (roleColor) fill(barX, barY - 4, 3, 3, roleColor);
    // Phẩm chất (B28): chấm 3x3 ngay sau chấm vai; Đội trưởng không có phẩm chất mà có vương miện vàng ở giữa thanh máu
    if (u.trait) fill(barX + 4, barY - 4, 3, 3, TRAIT_COLOR[u.trait]);
    if (u.squadRole === 'captain') {
      const cx = Math.round(u.x);
      fill(cx - 3, barY - 4, 7, 2, '#facc15'); // đế
      fill(cx - 3, barY - 6, 1, 2, '#facc15'); // 3 mũi
      fill(cx, barY - 6, 1, 2, '#facc15');
      fill(cx + 3, barY - 6, 1, 2, '#facc15');
    }
    const lv = u.battleLevel ?? 1;
    if (lv >= 2) {
      const lvColor = u.bounty ? '#fb7185' : '#38bdf8';
      const starX = barX + barW - (lv === 3 ? 9 : 6);
      fill(starX, barY - 4, 2, 2, lvColor);
      fill(starX + 3, barY - 4, 2, 2, lvColor);
      if (lv === 3) fill(starX + 6, barY - 4, 2, 2, '#facc15');
    }
    if (revealedInBush) fill(barX + barW - 3, barY - 4, 3, 3, '#facc15');
    if (u.maxMana > 0) {
      fill(barX, barY + 3, barW, 1.5, '#00000088');
      fill(barX, barY + 3, Math.max(0, (u.mana / u.maxMana) * barW), 1.5, '#38bdf8');
    }

    // Lớp phủ trạng thái vẽ trực tiếp (thay cho hàng chục node Circle/Path khai báo ở BattleCanvas)
    if (u.sacredSwordUntil && simNow < u.sacredSwordUntil) {
      const dir = spr.dir ?? (u.team === 0 ? 2 : 6);
      const capScale = u.squadRole === 'captain' ? CAPTAIN_DRAW_SCALE : 1;
      const k = (drawSize * capScale) / (baseFw || 32);
      const action = spr.action ?? 'hover';
      const frameIdx = spr.frameIdx ?? 0;
      const hornFrames = KELDEO_HORN_OFFSETS[action]?.[dir] ?? KELDEO_HORN_OFFSETS.hover[dir];
      const [bx, by] = hornFrames?.[frameIdx] ?? hornFrames?.[0] ?? [0, -8];
      const [baseTdx, baseTdy] = HORN_DIR_BY_DIR[dir] ?? HORN_DIR_BY_DIR[2];
      const tdx = baseTdx * capScale;
      const tdy = baseTdy * capScale;
      const pulse = 0.92 + 0.08 * Math.sin(now * 14);
      const hx = u.x + pose.dx + bx * k * flip * pose.sx;
      const hy = u.y - 4 + pose.dy + by * k * pose.sy;
      const tipX = hx + tdx;
      const tipY = hy + tdy * pulse;
      const ctrlX = hx + tdx * 0.4;
      const ctrlY = hy + tdy * 0.52 * pulse;
      const ap = getAAPaint();
      const drawBlade = (bw: number, ext: number, rgb: string, alpha: number) => {
        const pb = Skia.PathBuilder.Make();
        pb.moveTo(hx - bw, hy + 1);
        pb.quadTo(ctrlX - bw * 0.55, ctrlY, tipX, tipY - ext);
        pb.quadTo(ctrlX + bw * 0.55, ctrlY, hx + bw, hy + 1);
        pb.close();
        pen(ap, rgb, alpha, PaintStyle.Fill);
        canvas.drawPath(pb.build(), ap);
      };
      drawBlade(3.2, 2.5, '249, 115, 22', 0.78);
      drawBlade(2.1, 1.0, '253, 224, 71', 0.95);
      drawBlade(0.9, 0, '255, 255, 255', 1);
    }
    if ((u.safeguardRemaining ?? 0) > 0) {
      const ap = getAAPaint();
      pen(ap, '74, 222, 128', 0.85, PaintStyle.Stroke, 2.2);
      canvas.drawCircle(u.x, u.y - 4, spr.drawSize * 0.58, ap);
    }
    if (u.protectUntil && simNow < u.protectUntil) {
      const ap = getAAPaint();
      pen(ap, '147, 197, 253', 0.75, PaintStyle.Stroke, 2.5);
      canvas.drawCircle(u.x, u.y - 4, spr.drawSize * 0.55, ap);
    }
    if (u.smokeUntil !== undefined && simNow < u.smokeUntil) {
      const smokeAge = 0.8 - (u.smokeUntil - simNow);
      const smokeAlpha = Math.sin((smokeAge / 0.8) * Math.PI);
      const ap = getAAPaint();
      pen(ap, '56, 189, 248', smokeAlpha * 0.3, PaintStyle.Fill);
      canvas.drawCircle(u.x, u.y - 4, (spr.drawSize * 0.45 + 4) * (0.85 + 0.15 * smokeAlpha), ap);
      pen(ap, '186, 230, 253', smokeAlpha * 0.7, PaintStyle.Fill);
      canvas.drawCircle(u.x + Math.sin(smokeAge * 8) * 4, (u.y - 4) - smokeAge * 14, spr.drawSize * 0.28 * smokeAlpha, ap);
    }
  }

  return { picture: rec.finishRecordingAsPicture(), sprites };
}
