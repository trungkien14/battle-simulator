import { PaintStyle, Skia } from '@shopify/react-native-skia';
import type { SkCanvas, SkColor, SkPaint, SkPicture } from '@shopify/react-native-skia';
import { BUSH_REVEAL_SEC, isStealthed } from '../sim/bush';
import type { Sim } from '../sim/sim';
import { LOW_HP_FRAC, tension } from '../sim/tension';
import { WORLD } from '../sim/types';
import type { Unit, UnitTrait } from '../sim/types';
import { getUnitSprite } from './sprites';
import { planRoleColor } from './planOverlay';
import { col, getAAPaint, pen } from './skiaDraw';
import type { RenderSprite } from './sprites';

const TEAM_COLOR = ['#3b82f6', '#ef4444'];

/** Đội trưởng vẽ to hơn 10% (CHỈ render: `u.size` va chạm không đổi). */
const CAPTAIN_DRAW_SCALE = 1.1;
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

  for (const u of sim.units) {
    const isHurt = u.hurtUntil !== undefined && simNow < u.hurtUntil;
    const spr = getUnitSprite(u, now, sim.units, isHurt); // isHurt -> lấy bản nhuộm đỏ dựng sẵn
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
  }

  return { picture: rec.finishRecordingAsPicture(), sprites };
}
