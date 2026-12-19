import { BlendMode, Skia, SkImage, SkPicture } from '@shopify/react-native-skia';
import { getUnitMouthPos, Team, Unit } from '../sim/types';
import { LUGIA_PALETTE, LUGIA_ROWS } from './spriteData/lugia';
import { LUGIA_SHEETS, SheetMeta } from './spriteData/lugiaSheets';
import { HOOH_SHEETS } from './spriteData/hoohSheets';
import { CHARIZARD_SHEETS, CHARIZARD_MEGA_SHEETS } from './spriteData/charizardSheets';
import { RAYQUAZA_SHEETS, RAYQUAZA_MEGA_SHEETS } from './spriteData/rayquazaSheets';
import { REGIGIGAS_SHEETS } from './spriteData/regigigasSheets';
import { DIO_SHEETS } from './spriteData/dioSheets';
import { BLACK_KYUREM_SHEETS } from './spriteData/blackKyuremSheets';
import { CRESSELIA_SHEETS } from './spriteData/cresseliaSheets';
import { KELDEO_SHEETS } from './spriteData/keldeoSheets';

export interface Pose {
  dx: number;  // dịch ngang (thế giới)
  dy: number;  // dịch dọc (nhấp nhô lơ lửng)
  rot: number; // nghiêng (rad)
  sx: number;  // co giãn ngang
  sy: number;  // co giãn dọc
}

export interface RenderSprite {
  pic: SkPicture;
  fw: number;
  fh: number;
  baseFw: number;
  drawSize: number;
  pose: Pose;
  flip: number;
  dir?: number;
  action?: string;
  frameIdx?: number;
  shadowScale: number;
  beam?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    width: number;
    alpha: number;
    progress: number; // 0..1 tiến độ đòn đánh (attackAge / 0.6), dùng cho hiệu ứng đốm lửa bay
  };
  projectile?: {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    x: number;
    y: number;
    progress: number;
    dirX: number;
    dirY: number;
    alpha: number;
  };
}

export const SHEETS_BY_DEF: Record<string, Record<string, SheetMeta>> = {
  lugia: LUGIA_SHEETS,
  hooh: HOOH_SHEETS,
  charizard: CHARIZARD_SHEETS,
  charizard_mega: CHARIZARD_MEGA_SHEETS,
  rayquaza: RAYQUAZA_SHEETS,
  rayquaza_mega: RAYQUAZA_MEGA_SHEETS,
  regigigas: REGIGIGAS_SHEETS,
  dio: DIO_SHEETS,
  black_kyurem: BLACK_KYUREM_SHEETS,
  cresselia: CRESSELIA_SHEETS,
  keldeo: KELDEO_SHEETS,
};

// ---- Cache hình ảnh SkImage đã giải mã từ base64 ----
const decodedImages = new Map<string, SkImage | null>();

function getSheetImage(defId: string, action: string): SkImage | null {
  const cacheKey = `${defId}_${action}`;
  if (decodedImages.has(cacheKey)) return decodedImages.get(cacheKey)!;
  const sheets = SHEETS_BY_DEF[defId];
  const meta = sheets ? sheets[action] : undefined;
  if (!meta || !meta.base64) {
    decodedImages.set(cacheKey, null);
    return null;
  }
  try {
    const data = Skia.Data.fromBase64(meta.base64);
    const img = Skia.Image.MakeImageFromEncoded(data);
    decodedImages.set(cacheKey, img);
    return img;
  } catch (e) {
    console.warn(`[sprites] Không thể giải mã sheet '${cacheKey}':`, e);
    decodedImages.set(cacheKey, null);
    return null;
  }
}

// ---- Cache SkPicture cho từng khung hình (defId_action_dir_frame) ----

/** Giải mã sẵn MỌI sheet (hover/attack/shoot/hurt/...) của defId và dạng Mega của nó. Gọi lúc đặt quân để lần đầu ra đòn/trúng đòn/Mega giữa trận không phải giải mã base64 đồng bộ (gây khựng). Đã giải mã rồi thì gọi lại gần như miễn phí (Map cache). */
export function prewarmSprites(defId: string) {
  for (const key of [defId, `${defId}_mega`]) {
    const sheets = SHEETS_BY_DEF[key];
    if (!sheets) continue;
    for (const action of Object.keys(sheets)) getSheetImage(key, action);
  }
}

// ---- Cache SkPicture cho từng khung hình (defId_action_dir_frame) ----
const framePicCache = new Map<string, SkPicture>();
const CHARS = '0123456789AB';
let fallbackLugiaPic: SkPicture | null = null;

function getFallbackLugiaPicture(): SkPicture {
  if (fallbackLugiaPic) return fallbackLugiaPic;
  const h = LUGIA_ROWS.length;
  const w = LUGIA_ROWS[0].length;
  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, w, h));
  const paint = Skia.Paint();
  paint.setAntiAlias(false);
  LUGIA_ROWS.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.') {
        x++;
        continue;
      }
      let x2 = x;
      while (x2 < row.length && row[x2] === ch) x2++;
      paint.setColor(Skia.Color(LUGIA_PALETTE[CHARS.indexOf(ch)]));
      canvas.drawRect(Skia.XYWHRect(x, y, x2 - x, 1), paint);
      x = x2;
    }
  });
  fallbackLugiaPic = rec.finishRecordingAsPicture();
  return fallbackLugiaPic;
}

/** Lấy SkPicture của một khung hình cụ thể trong sheet. tint=true: bản nhuộm đỏ hurt dựng sẵn (thay cho saveLayer mỗi khung). */
let hurtFilter: ReturnType<typeof Skia.ColorFilter.MakeBlend> | null = null;
let frozenFilter: ReturnType<typeof Skia.ColorFilter.MakeBlend> | null = null;
function getFramePicture(
  img: SkImage,
  cacheKey: string,
  srcX: number,
  srcY: number,
  fw: number,
  fh: number,
  tint = false,
  frozen = false
): SkPicture {
  const fullKey = `${cacheKey}${tint ? '_t' : ''}${frozen ? '_fz' : ''}`;
  const hit = framePicCache.get(fullKey);
  if (hit) return hit;

  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, fw, fh));
  const paint = Skia.Paint();
  paint.setAntiAlias(false); // giữ pixel art sắc nét
  if (tint) {
    // Cùng bộ lọc với hurtPaint cũ (đỏ 0.8, SrcATop) nhưng áp lúc ghi picture -> vẽ không cần layer
    hurtFilter ??= Skia.ColorFilter.MakeBlend(Skia.Color('rgba(239, 68, 68, 0.8)'), BlendMode.SrcATop);
    paint.setColorFilter(hurtFilter);
  } else if (frozen) {
    // Phủ màu xám nhạt / xanh nhạt (desaturate) khi bị Time Stop đóng băng
    frozenFilter ??= Skia.ColorFilter.MakeBlend(Skia.Color('rgba(148, 163, 184, 0.65)'), BlendMode.SrcATop);
    paint.setColorFilter(frozenFilter);
  }
  canvas.drawImageRect(
    img,
    Skia.XYWHRect(srcX, srcY, fw, fh),
    Skia.XYWHRect(0, 0, fw, fh),
    paint
  );
  const pic = rec.finishRecordingAsPicture();
  framePicCache.set(fullKey, pic);
  return pic;
}

// ---- Chuyển đổi góc di chuyển sang 8 hướng chuẩn PMD ----
// PMD: 0=South, 1=SE, 2=East, 3=NE, 4=North, 5=NW, 6=West, 7=SW
const OCTANT_TO_PMD: Record<number, number> = {
  0: 2,   // East
  1: 1,   // South-East
  2: 0,   // South
  3: 7,   // South-West
  4: 6,   // West
  '-4': 6,// West
  '-3': 5,// North-West
  '-2': 4,// North
  '-1': 3,// North-East
};

export function angleToPmdDir(dx: number, dy: number, defaultTeam: Team): number {
  if (Math.hypot(dx, dy) < 0.01) {
    return defaultTeam === 0 ? 2 : 6; // Team 0 nhìn Đông (2), Team 1 nhìn Tây (6)
  }
  const angle = Math.atan2(dy, dx);
  const octant = Math.round((angle / Math.PI) * 4);
  return OCTANT_TO_PMD[octant] ?? (defaultTeam === 0 ? 2 : 6);
}

/** Đổi hướng có độ trễ (hysteresis): chỉ đổi khi góc mới lệch tâm hướng cũ > 0.75 octant (ranh giới là 0.5), tránh lật hướng qua lại mỗi khung khi mục tiêu nằm đúng ranh giới 2 hướng (gây rung). */
const PMD_TO_OCTANT = [2, 1, 0, -1, -2, -3, 4, 3]; // ngược của OCTANT_TO_PMD
export function stableDir(prevDir: number, dx: number, dy: number, defaultTeam: Team): number {
  if (Math.hypot(dx, dy) < 0.01) return prevDir;
  const o = (Math.atan2(dy, dx) / Math.PI) * 4; // octant liên tục -4..4
  const prevO = PMD_TO_OCTANT[prevDir] ?? 0;
  const diff = ((o - prevO + 12) % 8) - 4; // lệch theo vòng tròn, trong [-4, 4)
  if (Math.abs(diff) < 0.75) return prevDir;
  return angleToPmdDir(dx, dy, defaultTeam);
}

/** Tìm frame index theo số tick đã trôi qua dựa trên mảng durations trong AnimData.xml */
export function frameFromTicks(ticks: number, durations: number[]): number {
  let acc = 0;
  for (let i = 0; i < durations.length; i++) {
    acc += durations[i];
    if (ticks < acc) return i;
  }
  return durations.length - 1;
}

// ---- Dragon Ascent: quỹ đạo bay vút lên cao rồi lao xuống (dùng chung cho sprite và VFX để khớp tuyệt đối) ----
export const ASCENT_HEIGHT = 150; // độ cao đỉnh (đơn vị thế giới) phía trên điểm xuất phát
export const ASCENT_SPLIT = 0.58; // 0..SPLIT = bay lên, SPLIT..1 = lao xuống

export interface AscentMotion {
  ox: number; // lệch so với điểm xuất phát (x1, y1)
  oy: number;
  phase: 'rise' | 'dive';
  q: number; // tiến độ 0..1 trong pha hiện tại
}

/**
 * p = tiến độ toàn chiêu 0..1. Bay lên: easeOutCubic (vọt nhanh rồi chậm dần ở đỉnh).
 * Lao xuống: easeInCubic (tăng tốc dữ dội), kết thúc đúng tại (x2, y2) nên khi sim dịch unit tới đích không bị giật.
 */
export function dragonAscentMotion(x1: number, y1: number, x2: number, y2: number, p: number): AscentMotion {
  const pc = Math.max(0, Math.min(1, p));
  if (pc < ASCENT_SPLIT) {
    const q = pc / ASCENT_SPLIT;
    const e = 1 - Math.pow(1 - q, 3);
    return { ox: 0, oy: -ASCENT_HEIGHT * e, phase: 'rise', q };
  }
  const q = (pc - ASCENT_SPLIT) / (1 - ASCENT_SPLIT);
  const e = q * q * q;
  return {
    ox: (x2 - x1) * e,
    oy: -ASCENT_HEIGHT * (1 - e) + (y2 - y1) * e,
    phase: 'dive',
    q,
  };
}

// ---- Freeze Shock (Black Kyurem): tụ điện dưới đất -> nhảy cao vào cầu băng -> giáng mạnh xuống đích ----
export const FS_CHARGE_SPLIT = 0.30; // 0..0.30 = tụ điện trên mặt đất
export const FS_RISE_SPLIT = 0.72; // 0.30..0.72 = nhảy cao vào cầu băng (giữ đỉnh khi nền tối đen)
export const FS_HEIGHT = 135;

export interface FreezeShockMotion {
  ox: number;
  oy: number;
  phase: 'charge' | 'rise' | 'dive';
  q: number;
}

export function freezeShockMotion(x1: number, y1: number, x2: number, y2: number, p: number): FreezeShockMotion {
  const pc = Math.max(0, Math.min(1, p));
  if (pc < FS_CHARGE_SPLIT) {
    return { ox: 0, oy: 0, phase: 'charge', q: pc / FS_CHARGE_SPLIT };
  }
  if (pc < FS_RISE_SPLIT) {
    const q = (pc - FS_CHARGE_SPLIT) / (FS_RISE_SPLIT - FS_CHARGE_SPLIT);
    const e = 1 - Math.pow(1 - q, 3);
    return { ox: (x2 - x1) * 0.25 * e, oy: -FS_HEIGHT * e, phase: 'rise', q };
  }
  const q = (pc - FS_RISE_SPLIT) / (1 - FS_RISE_SPLIT);
  const e = q * q * q;
  return {
    ox: (x2 - x1) * (0.25 + 0.75 * e),
    oy: -FS_HEIGHT * (1 - e) + (y2 - y1) * e,
    phase: 'dive',
    q,
  };
}

export const FB_CHARGE_SPLIT = 0.42; // 0..0.42 = tụ điện quanh thân
export const FB_RISE_SPLIT = 0.72; // 0.42..0.72 = lướt vệt ngang bay lên cao
export const FB_HEIGHT = 82;

export interface FusionBoltMotion {
  ox: number;
  oy: number;
  phase: 'charge' | 'dash' | 'dive';
  q: number;
}

/** Quỹ đạo Fusion Bolt (Black Kyurem): tụ điện tại chỗ -> lướt vệt lên cao -> giáng xuống đích cùng cột sét. */
export function fusionBoltMotion(x1: number, y1: number, x2: number, y2: number, p: number): FusionBoltMotion {
  const pc = Math.max(0, Math.min(1, p));
  if (pc < FB_CHARGE_SPLIT) {
    return { ox: 0, oy: 0, phase: 'charge', q: pc / FB_CHARGE_SPLIT };
  }
  if (pc < FB_RISE_SPLIT) {
    const q = (pc - FB_CHARGE_SPLIT) / (FB_RISE_SPLIT - FB_CHARGE_SPLIT);
    const e = 1 - Math.pow(1 - q, 2.5);
    return { ox: (x2 - x1) * 0.45 * e, oy: -FB_HEIGHT * e, phase: 'dash', q };
  }
  const q = (pc - FB_RISE_SPLIT) / (1 - FB_RISE_SPLIT);
  const e = q * q * q;
  return {
    ox: (x2 - x1) * (0.45 + 0.55 * e),
    oy: -FB_HEIGHT * (1 - e) + (y2 - y1) * e,
    phase: 'dive',
    q,
  };
}

// ---- Trạng thái theo dõi động thái unit (chuyển động, hurt, hướng) ----
interface UnitTrack {
  x: number;
  y: number;
  lastHp: number;
  hurtUntil: number;
  dir: number;
  m: number; // trung bình trượt có chuyển động
  frozenNow?: number;
  mudaStart?: number; // Dio: mốc đồng hồ render lúc bắt đầu Muda (không dùng giờ sim: `now` của render là đồng hồ thật, khác hệ quy chiếu với mudaBarrageUntil)
}

const track = new Map<number, UnitTrack>();

export const resetSpriteAnim = () => track.clear();
/** Nhân vật đi bộ nặng nề (không bay lơ lửng): bỏ nhấp nhô/xoay/co giãn của pose, chỉ giữ giật khi trúng đòn và lao tới khi đấm. */
const STEADY_POSE_DEFS = new Set(['regigigas', 'dio', 'black_kyurem', 'keldeo']);
/** Hệ số thu nhỏ Dio + The World khi đang tung Muda (-15%). Dùng chung cho sprite (sprites.ts) và VFX (mudaBarrage.tsx). */
export const MUDA_SCALE = 0.85;
/** Hệ số thu nhỏ cỡ vẽ cơ bản của Dio (-20%). Chỉ ảnh hưởng hình ảnh, không đổi `size` va chạm trong units.json. */
export const DIO_BASE_SCALE = 0.8;
export const hasSprite = (defId: string) => defId in SHEETS_BY_DEF;
export const spriteDrawSize = (defId: string) => {
  if (!hasSprite(defId)) return 0;
  if (defId === 'dio') return 48 * DIO_BASE_SCALE; // 38.4 (nhỏ hơn Regigigas 20%)
  if (defId === 'black_kyurem') return 64; // hover.fw = 104 -> k ≈ 0.615, tương đương Lugia/Rayquaza (48/80 = 0.6)
  if (defId === 'keldeo') return 48 * 0.93; // giảm kích thước vẽ 7%
  return 48;
};
export const spriteCells = (defId: string) => (hasSprite(defId) ? 80 : 1);
export const spriteFlip = (defId: string, team: Team) => (team === 0 ? 1 : -1);

export function getSpritePicture(defId: string): SkPicture | null {
  if (defId === 'lugia') return getFallbackLugiaPicture();
  return null;
}

/**
 * Tính toán tư thế hình học bổ trợ (nhấp nhô khi bay, ngả người khi lướt, lao tới khi tấn công)
 */
export function spritePose(u: Unit, now: number): Pose {
  const tr = track.get(u.id);
  const moving = (tr?.m ?? 0) > 0.35;
  const dirSign = u.team === 0 ? 1 : -1;
  const t = now + u.id * 0.7;
  const f = moving ? 4.5 : 2.0;
  const w = Math.sin(t * f);

  // Dragon Ascent: sprite bay thẳng lên trời rồi bổ nhào xuống đích (bỏ nhấp nhô/giật để chuyển động dứt khoát)
  if (u.chargingSkill && u.chargingSkill.skillId === 'dragon_ascent') {
    const cs = u.chargingSkill;
    const m = dragonAscentMotion(cs.x1, cs.y1, cs.x2, cs.y2, 1 - cs.remaining / cs.duration);
    return { dx: m.ox, dy: m.oy, rot: 0, sx: 1, sy: 1 };
  }

  // Freeze Shock (Black Kyurem): tụ điện tại chỗ rồi nhảy vọt vào cầu băng và giáng xuống đích
  if (u.chargingSkill && u.chargingSkill.skillId === 'freeze_shock') {
    const cs = u.chargingSkill;
    const m = freezeShockMotion(cs.x1, cs.y1, cs.x2, cs.y2, 1 - cs.remaining / cs.duration);
    return { dx: m.ox, dy: m.oy, rot: 0, sx: 1, sy: 1 };
  }

  // Fusion Bolt (Black Kyurem): tụ điện quanh thân -> lướt vệt ngang lên cao -> giáng xuống đích
  if (u.chargingSkill && u.chargingSkill.skillId === 'fusion_bolt') {
    const cs = u.chargingSkill;
    const m = fusionBoltMotion(cs.x1, cs.y1, cs.x2, cs.y2, 1 - cs.remaining / cs.duration);
    return { dx: m.ox, dy: m.oy, rot: 0, sx: 1, sy: 1 };
  }

  // Road Roller: Dio nhảy vọt lên trời cao (0..1.4s), sau đó đứng đấm trên nóc xe lu (được vẽ trọn gói bởi roadRoller VFX)
  if (u.chargingSkill && u.chargingSkill.skillId === 'road_roller') {
    const cs = u.chargingSkill;
    const age = cs.duration - cs.remaining;
    if (age < 1.4) {
      const q = Math.min(1, age / 1.4);
      return { dx: 0, dy: -260 * q * (2 - q), rot: 0, sx: 1, sy: 1 };
    }
    return { dx: 0, dy: -9999, rot: 0, sx: 1, sy: 1 };
  }

  const steady = STEADY_POSE_DEFS.has(u.defId);
  const pose: Pose = steady
    ? { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 }
    : {
        dx: 0,
        dy: w * (moving ? 1.4 : 2.0),
        rot: Math.sin(t * f * 0.5) * (moving ? 0.05 : 0.02) + (moving ? dirSign * 0.06 : 0),
        sx: 1 - 0.015 * w,
        sy: 1 + 0.02 * w,
      };

  const age = 1 / u.stats.attackSpeed - u.cd;
  if (age >= 0 && age < 0.28) {
    const p = Math.sin((Math.PI * age) / 0.28);
    pose.dx += dirSign * 6 * p;
    if (!steady) {
      pose.sx *= 1 + 0.12 * p;
      pose.rot += dirSign * 0.1 * p;
    }
  }

  // Lao tới cào mạnh khi tung Dragon Claw
  if (u.clawUntil && now < u.clawUntil) {
    const elapsedClaw = Math.max(0, 0.45 - (u.clawUntil - now));
    const clawP = Math.sin((elapsedClaw / 0.45) * Math.PI);
    pose.dx += dirSign * 8 * clawP;
    pose.sy *= 1 + 0.05 * clawP;
  }

  // Gồng năng lượng Super Saiyan khi tiến hóa Mega: rung chấn nội lực dồn dập
  if (u.megaTransformingUntil) {
    pose.dx += Math.sin(now * 65) * 1.2;
    pose.dy += Math.cos(now * 55) * 0.9;
    pose.sy *= 1 + 0.04 * Math.sin(now * 30);
    return pose;
  }

  // Hiệu ứng giật lùi nảy lên khi trúng đòn (Hurt Flinch Animation)
  // Giữ nguyên độ sắc nét Pixel Art: không xoay rot và không rung lắc tần số cao làm méo viền
  if (tr && now < tr.hurtUntil) {
    const elapsedHurt = Math.max(0, 0.3 - (tr.hurtUntil - now));
    const hurtP = Math.sin((elapsedHurt / 0.3) * Math.PI);
    pose.dx -= dirSign * 2.5 * hurtP; // giật lùi nhẹ về phía sau
  }
  return pose;
}

/**
 * Lấy toàn bộ thông tin vẽ sprite động cho unit (frame hình ảnh, kích thước, tư thế, hướng, đòn đánh và hiệu ứng tia năng lượng)
 */
export function getUnitSprite(u: Unit, now: number, allUnits?: Unit[], tinted = false, unitById?: ReadonlyMap<number, Unit>): RenderSprite | null {
  if (!hasSprite(u.defId)) return null;

  // Cập nhật trạng thái chuyển động & máu của unit
  let tr = track.get(u.id);
  if (!tr) {
    tr = {
      x: u.x,
      y: u.y,
      lastHp: u.hp,
      hurtUntil: 0,
      dir: u.team === 0 ? 2 : 6,
      m: 0,
    };
    track.set(u.id, tr);
  }

  const dx = u.x - tr.x;
  const dy = u.y - tr.y;
  const movedDist = Math.hypot(dx, dy);
  const moved = movedDist > 0.05 ? 1 : 0;
  tr.m = tr.m * 0.85 + moved * 0.15;
  tr.x = u.x;
  tr.y = u.y;

  // Nhận diện mục tiêu đang nhắm đến (ưu tiên tra Map O(1) nếu có)
  const rawTarget = u.targetId !== undefined ? (unitById ? unitById.get(u.targetId) : allUnits?.find((e) => e.id === u.targetId)) : undefined;
  const target = rawTarget && rawTarget.alive ? rawTarget : null;
  const tdx = target ? target.x - u.x : 0;
  const tdy = target ? target.y - u.y : 0;
  const tdist = target ? Math.hypot(tdx, tdy) : 0;

  // Cập nhật hướng quay mặt: ưu tiên hướng mục tiêu địch khi đang chiến đấu
  if (target) {
    tr.dir = stableDir(tr.dir, tdx, tdy, u.team);
  } else if (movedDist > 0.05) {
    tr.dir = stableDir(tr.dir, dx, dy, u.team);
  }

  // Phát hiện nhận sát thương -> kích hoạt Hurt animation
  if (u.hp < tr.lastHp) {
    tr.hurtUntil = now + 0.3; // 0.3s
  }
  tr.lastHp = u.hp;

  // Đóng băng hoạt ảnh nếu unit đang trong vùng Time Stop
  if (u.isTimeFrozen) {
    if (tr.frozenNow === undefined) tr.frozenNow = now;
  } else {
    tr.frozenNow = undefined;
  }
  const animNow = tr.frozenNow ?? now;

  // Muda: sim xóa mudaBarrageUntil khi kết thúc/ngắt, nên chỉ cần biết đang bật hay không; thời gian chạy tính bằng đồng hồ render
  if (u.mudaBarrageUntil) tr.mudaStart ??= animNow;
  else tr.mudaStart = undefined;

  // Xác định action: ChargingSkill > Hurt (ưu tiên khi bị đánh) > Attack / Shoot (đang ra đòn) > Hover
  let action = 'hover';
  let frameIdx = 0;
  let beam: RenderSprite['beam'];
  const pose = spritePose(u, animNow);
  const attackAge = 1 / u.stats.attackSpeed - u.cd;

  const defKey =
    (u.defId === 'charizard' && u.isMega) ? 'charizard_mega' :
    (u.defId === 'rayquaza' && u.isMega) ? 'rayquaza_mega' :
    u.defId;
  const sheets = SHEETS_BY_DEF[defKey] ?? SHEETS_BY_DEF[u.defId] ?? LUGIA_SHEETS;

  if (u.megaTransformingUntil) {
    action = 'charge';
    const meta = sheets.charge ?? sheets.hover;
    const progress = u.megaTransformStart ? (animNow - u.megaTransformStart) : 0;
    const chargeTicks = Math.floor(Math.max(0, progress) * 30);
    frameIdx = frameFromTicks(chargeTicks % meta.totalTicks, meta.durations);
  } else if (u.mudaBarrageUntil && sheets.attack) {
    // Muda muda đòn đánh liên hoàn của Dio (hurt không được làm gián đoạn: chỉ còn nhuộm đỏ + giật lùi)
    action = 'attack';
    const elapsedMuda = Math.max(0, animNow - (tr.mudaStart ?? animNow));
    const mudaTicks = Math.floor(elapsedMuda * 30);
    const meta = sheets.attack;
    frameIdx = frameFromTicks(mudaTicks % meta.totalTicks, meta.durations);
  } else if (u.chargingSkill) {
    const cs = u.chargingSkill;
    tr.dir = angleToPmdDir(cs.x2 - cs.x1, cs.y2 - cs.y1, u.team);
    if (cs.skillId === 'flare_blitz' && sheets.charge) {
      action = 'charge';
      const meta = sheets.charge;
      const chargeTicks = Math.floor((1 - cs.remaining / cs.duration) * meta.totalTicks);
      frameIdx = frameFromTicks(chargeTicks % meta.totalTicks, meta.durations);
    } else if (cs.skillId === 'road_roller' && sheets.strike) {
      action = 'strike';
      const meta = sheets.strike;
      const strikeTicks = Math.floor((1 - cs.remaining / cs.duration) * meta.totalTicks);
      frameIdx = frameFromTicks(strikeTicks % meta.totalTicks, meta.durations);
    } else if (cs.skillId === 'time_stop' && (sheets.charge || sheets.attack)) {
      action = sheets.charge ? 'charge' : 'attack';
      const meta = sheets[action]!;
      const chargeTicks = Math.floor((1 - cs.remaining / cs.duration) * meta.totalTicks);
      frameIdx = frameFromTicks(chargeTicks % meta.totalTicks, meta.durations);
    } else if (cs.skillId === 'dragon_ascent' && (sheets.strike || sheets.charge)) {
      // Pha bay lên: quay mặt Bắc + khung 'charge' (vẩy cánh tụ năng lượng); pha lao xuống: quay theo vector bay + khung 'strike' chạy theo tiến độ pha
      const am = dragonAscentMotion(cs.x1, cs.y1, cs.x2, cs.y2, 1 - cs.remaining / cs.duration);
      if (am.phase === 'rise' || !sheets.strike) {
        action = sheets.charge ? 'charge' : 'strike';
        tr.dir = 4;
        const meta = sheets[action]!;
        frameIdx = frameFromTicks(Math.floor(animNow * 30) % meta.totalTicks, meta.durations);
      } else {
        action = 'strike';
        tr.dir = angleToPmdDir(cs.x2 - cs.x1, cs.y2 - (cs.y1 - ASCENT_HEIGHT), u.team);
        const meta = sheets.strike;
        frameIdx = frameFromTicks(Math.floor(am.q * meta.totalTicks) % meta.totalTicks, meta.durations);
      }
    } else if ((cs.skillId === 'freeze_shock' || cs.skillId === 'fusion_bolt') && (sheets.charge || sheets.attack)) {
      const phase =
        cs.skillId === 'freeze_shock'
          ? freezeShockMotion(cs.x1, cs.y1, cs.x2, cs.y2, 1 - cs.remaining / cs.duration).phase
          : fusionBoltMotion(cs.x1, cs.y1, cs.x2, cs.y2, 1 - cs.remaining / cs.duration).phase;
      action = phase === 'dive' && sheets.attack ? 'attack' : (sheets.charge ? 'charge' : 'attack');
      const meta = sheets[action]!;
      const ticks = Math.floor((1 - cs.remaining / cs.duration) * meta.totalTicks);
      frameIdx = frameFromTicks(ticks % meta.totalTicks, meta.durations);
    } else {
      action = 'shoot';
      // Trong lúc tụ lực: mở to mỏ tích luỹ năng lượng
      frameIdx = Math.min(2, (sheets.shoot?.durations.length ?? 3) - 1);
    }
  } else if (u.clawUntil && animNow < u.clawUntil && sheets.strike) {
    action = 'strike';
    const elapsedClaw = Math.max(0, 0.45 - (u.clawUntil - animNow));
    const clawTicks = Math.floor(elapsedClaw * 30);
    const meta = sheets.strike;
    frameIdx = frameFromTicks(clawTicks % meta.totalTicks, meta.durations);
  } else if (animNow < tr.hurtUntil && sheets.hurt && !(attackAge >= 0 && attackAge < 0.6 && (sheets.shoot || sheets.attack))) {
    // Hurt CHỈ hiển thị khi đang không trong chuỗi ra đòn: đang đánh thì giữ khung attack/shoot (và tia beam) để bị trúng đòn không làm trễ/mất đòn đánh. Nhuộm đỏ + giật lùi vẫn chạy.
    action = 'hurt';
    const elapsedHurt = Math.max(0, 0.3 - (tr.hurtUntil - animNow));
    const hurtTicks = Math.floor(elapsedHurt * 30);
    const meta = sheets.hurt;
    frameIdx = frameFromTicks(hurtTicks % meta.totalTicks, meta.durations);
  } else if (attackAge >= 0 && attackAge < 0.6) {
    // Đang trong chuỗi ra đòn đánh -> ưu tiên hiển thị động tác bắn & tia laze/lửa (Regigigas, Dio đánh cận chiến)
    if (tdist > 22 && sheets.shoot && u.defId !== 'regigigas' && u.defId !== 'dio' && u.defId !== 'black_kyurem') {
      action = 'shoot';
      const shootTicks = Math.floor(attackAge * 30);
      const meta = sheets.shoot;
      frameIdx = frameFromTicks(shootTicks % meta.totalTicks, meta.durations);

      if (target) {
        const mouth = getUnitMouthPos(u, target.x, target.y);
        const targetX = target.x;
        const targetY = target.y - (hasSprite(target.defId) ? 12 : 4);
        const beamFade = Math.sin((attackAge / 0.6) * Math.PI);
        beam = {
          x1: mouth.x,
          y1: mouth.y,
          x2: targetX,
          y2: targetY,
          width: u.defId === 'hooh' || u.defId === 'charizard' || u.defId === 'rayquaza' ? 4.5 : 3.5,
          alpha: Math.max(0.1, beamFade),
          progress: Math.min(1, attackAge / 0.6),
        };
      }
    } else if (sheets.attack) {
      action = 'attack';
      const attackTicks = Math.floor(attackAge * 30);
      const meta = sheets.attack;
      frameIdx = frameFromTicks(attackTicks % meta.totalTicks, meta.durations);
    }
  } else {
    action = 'hover';
    const meta = sheets.hover;
    if (meta) {
      const hoverTicks = Math.floor((animNow + u.id * 0.17) * 30) % meta.totalTicks;
      frameIdx = frameFromTicks(hoverTicks, meta.durations);
    }
  }

  const meta: SheetMeta = sheets[action] ?? sheets.hover;
  const img = getSheetImage(defKey, action);
  const isMuda = action === 'attack' && !!u.mudaBarrageUntil;
  const drawSize = spriteDrawSize(u.defId) * (isMuda ? MUDA_SCALE : 1);

  // Độ co giãn bóng theo độ cao lơ lửng (pose.dy) tạo chiều sâu 3D trên không gian 2D
  let shadowScale = Math.max(0.7, Math.min(1.2, 1 - pose.dy * 0.08));
  // Dragon Ascent: unit đang trên không -> bóng dưới đất thu nhỏ dần rồi ẩn hẳn khi lao xuống (bóng không đi theo được vì vị trí sim chưa dịch)
  if (u.chargingSkill && u.chargingSkill.skillId === 'dragon_ascent') {
    const am = dragonAscentMotion(u.chargingSkill.x1, u.chargingSkill.y1, u.chargingSkill.x2, u.chargingSkill.y2, 1 - u.chargingSkill.remaining / u.chargingSkill.duration);
    shadowScale = am.phase === 'rise' ? Math.max(0, 0.7 * (1 - am.q)) : 0;
  }
  if (u.chargingSkill && u.chargingSkill.skillId === 'freeze_shock') {
    const fm = freezeShockMotion(u.chargingSkill.x1, u.chargingSkill.y1, u.chargingSkill.x2, u.chargingSkill.y2, 1 - u.chargingSkill.remaining / u.chargingSkill.duration);
    shadowScale = fm.phase === 'charge' ? 1 : fm.phase === 'rise' ? Math.max(0, 0.7 * (1 - fm.q)) : 0;
  }
  if (u.chargingSkill && u.chargingSkill.skillId === 'fusion_bolt') {
    const fm = fusionBoltMotion(u.chargingSkill.x1, u.chargingSkill.y1, u.chargingSkill.x2, u.chargingSkill.y2, 1 - u.chargingSkill.remaining / u.chargingSkill.duration);
    shadowScale = fm.phase === 'charge' ? 1 : fm.phase === 'dash' ? Math.max(0, 0.7 * (1 - fm.q)) : 0;
  }
  if (u.chargingSkill && u.chargingSkill.skillId === 'road_roller') {
    const cs = u.chargingSkill;
    const age = cs.duration - cs.remaining;
    shadowScale = age < 1.4 ? Math.max(0, 0.7 * (1 - age / 1.4)) : 0;
  }

  // Mega Rayquaza có khung hover rộng 144 (gốc 80) -> chia theo fw của mega sẽ co còn ~55%. Dùng fw của dạng gốc làm chuẩn tỉ lệ để cùng mật độ pixel
  const baseFw = (defKey === 'rayquaza_mega' ? SHEETS_BY_DEF.rayquaza.hover?.fw : sheets.hover?.fw) ?? meta.fw;

  if (!img || !meta) {
    return {
      pic: getFallbackLugiaPicture(),
      fw: 80,
      fh: 80,
      baseFw: 80,
      drawSize,
      pose,
      flip: spriteFlip(u.defId, u.team),
      shadowScale,
    };
  }

  const dir = tr.dir;
  const srcX = frameIdx * meta.fw;
  const srcY = dir * meta.fh;
  const cacheKey = `${defKey}_${action}_${dir}_${frameIdx}`;
  const pic = getFramePicture(img, cacheKey, srcX, srcY, meta.fw, meta.fh, tinted, u.isTimeFrozen);

  return {
    pic,
    fw: meta.fw,
    fh: meta.fh,
    baseFw,
    drawSize,
    pose,
    flip: 1, // Sheet PMD đã vẽ đủ cả 8 hướng
    dir,
    action,
    frameIdx,
    shadowScale,
    beam,
  };
}
