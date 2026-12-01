import { edgeInward } from './arena';
import { neighborCount } from './assassin';
import { WORLD } from './types';
import type { MeteorEvent, Obstacle, SkillCastEvent, Unit, UnitClass } from './types';

/**
 * Chiến thuật chọn mục tiêu theo CLASS (nhân vào điểm trong `Sim.pickTarget`; điểm càng thấp càng được nhắm).
 * Thuần hàm: chỉ ĐỌC trạng thái quân, không dùng rng, không lưu trạng thái -> replay vẫn tất định.
 * Hệ số < 1 = ưu tiên, > 1 = né. Quân không có class thì hệ số 1. Chỉnh cân bằng = sửa các hằng số bên dưới.
 * Thứ tự áp theo class của NGƯỜI ĐÁNH: có 'assassin' -> luật sát thủ; không thì 'mage'/'marksman' -> luật gom cụm; không thì 'tank'/'fighter' -> luật che chắn.
 */

/** Class "mỏng": giòn, sát thương cao, là mồi ngon của sát thủ và là người cần được tanker bảo vệ. */
const SOFT_CLASSES: ReadonlyArray<UnitClass> = ['mage', 'marksman', 'support'];

/** Sát thủ: nhắm class mỏng (class chính / class phụ) và né tanker. */
const ASSASSIN_SOFT_PRIMARY = 0.7;
const ASSASSIN_SOFT_SECONDARY = 0.85;
const ASSASSIN_AVOID_TANK = 1.2;

/** Pháp sư/Xạ thủ: mỗi đồng đội của mục tiêu đứng cạnh (tối đa MAX_ALLIES) giảm điểm CLUSTER_STEP -> ưu tiên cụm đông để chiêu/đòn lan trúng nhiều. */
const CLUSTER_STEP = 0.08;
const CLUSTER_MAX_ALLIES = 3;

/** Tanker/Đấu sĩ: ưu tiên kẻ địch đang nhắm đồng đội class mỏng hoặc đồng đội máu dưới PEEL_LOW_HP_FRAC. */
const PEEL_FACTOR = 0.75;
const PEEL_LOW_HP_FRAC = 0.4;

/**
 * Tanker + Đấu sĩ "ép hàng sau" (dive): khi TUYẾN ĐẦU địch đã yếu (không còn tiền tuyến sống, hoặc MỌI tiền tuyến sống có máu < DIVE_FRONT_WEAK_FRAC)
 * thì quân combo này (class chính 'tank' + class phụ 'fighter', hiện Regigigas) bỏ qua đám tiền tuyến sắp gục và tiến sâu vào đánh hậu tuyến địch.
 * Cơ chế: KHÔNG thêm luật đi riêng; chỉ đổi điểm chọn mục tiêu (hậu tuyến x DIVE_SOFT_FACTOR, tiền tuyến x DIVE_FRONT_FACTOR) và nới vùng quét tới DIVE_SCAN_RANGE,
 * còn đường đi vẫn là luật cận chiến sẵn có (đi thẳng vào mục tiêu). Thuần hàm, không rng. Chỉnh cân bằng = sửa 4 hằng số này.
 */
const DIVE_FRONT_WEAK_FRAC = 0.4;
const DIVE_SOFT_FACTOR = 0.5;
const DIVE_FRONT_FACTOR = 1.5;
export const DIVE_SCAN_RANGE = 420;

/** Combo Tanker + Đấu sĩ: class chính 'tank' và class phụ 'fighter'. */
function isTankFighter(u: Unit): boolean {
  return u.classes?.[0] === 'tank' && u.classes?.[1] === 'fighter';
}

/**
 * Combo Pháp sư + Tanker "đứng trụ tung chiêu" (class chính 'mage' + class phụ 'tank', hiện Lugia): tầm xa nhưng đủ trâu để làm hàng đầu.
 * Khác pháp sư thường ở 3 điểm (không thêm luật đi riêng, chỉ TẮT luật hậu tuyến):
 * (1) KHÔNG phải hậu tuyến (`isBackline` false): không bị giữ chờ sau tiền tuyến, không lùi về tập hợp, không rút về tanker (peel);
 * (2) trong tầm đánh thì ĐỨNG YÊN mặc định, kite/orbit chỉ khi bị ép sát hoặc máu thấp (`pillarShouldKite` trong rangedOrbit.ts; sim.ts nhánh tầm xa) - pha tiến quân vẫn dừng đúng reach*RANGED_HOLD_FRAC nên hợp đồng hai pha không đổi;
 * (3) không rút lui hồi phục (`Sim.updateRetreat`), cùng quyết định với tanker chính: quay lưng chỉ ăn đòn mà không đánh trả.
 * Nó KHÔNG làm mỏ neo cho hậu tuyến khác (`isFrontline` vẫn chỉ nhìn class chính tank/fighter). Thuần hàm, không rng.
 */
export function isPillarCaster(u: Unit): boolean {
  return u.classes?.[0] === 'mage' && u.classes?.[1] === 'tank';
}

/**
 * Combo Đấu sĩ + Sát thủ (class chính 'fighter' + class phụ 'assassin', hiện Charizard): vẫn xông xáo như sát thủ nhưng đứng gần HÀNG ĐẦU và nhắm HÀNG GIỮA thay vì rình hậu tuyến.
 * KHÔNG thêm luật đi riêng: chỉ ĐỔI tham số của luật sát thủ có sẵn + điểm chọn mục tiêu. Thuần hàm, không rng, không trạng thái. Khác sát thủ thuần ở 3 điểm:
 * (1) chờ/tập hợp (`assassinHoldDistance`/`assassinRetreatDistance`) NGANG tiền tuyến đồng đội (được lố trước tối đa FIGHTER_ASSASSIN_FRONT_LEAD) thay vì nấp SAU nó (+BACKLINE_OFFSET);
 * (2) điểm mục tiêu theo HÀNG của địch (`fighterAssassinPlan` + `fighterAssassinTargetFactor`): hàng giữa x0.8, hàng sau cùng x1.5; không dùng `isolationFactor` và hệ số class của sát thủ;
 * (3) không với tới được hàng giữa (không địch nào ở hàng giữa trong vùng quét) thì ưu tiên địch class 'fighter' (x0.8).
 * Hàng = vị trí chiếu lên trục hướng về phía địch (x với đội 0, -x với đội 1), chuẩn hóa 0..1 từ địch gần nhất tới xa nhất; đội hình quá phẳng (< FA_MIN_DEPTH_SPREAD) thì không phân hàng. Chỉnh cân bằng = sửa các hằng số FA_*.
 */
const FIGHTER_ASSASSIN_FRONT_LEAD = 24;
const FA_MID_START = 0.25;
const FA_REAR_START = 0.75;
const FA_MID_FACTOR = 0.8;
const FA_REAR_FACTOR = 1.5;
const FA_FIGHTER_FACTOR = 0.8;
const FA_MIN_DEPTH_SPREAD = 60;

export function isFighterAssassin(u: Unit): boolean {
  return u.classes?.[0] === 'fighter' && u.classes?.[1] === 'assassin';
}

/** Bảng hàng của đội địch tại thời điểm chọn mục tiêu (xem `fighterAssassinPlan`). */
export interface FighterAssassinPlan {
  sign: 1 | -1;
  min: number;
  span: number;
  midReachable: boolean;
}

/**
 * Dựng bảng hàng cho combo Đấu sĩ + Sát thủ (O(số quân), gọi 1 lần mỗi lần chọn lại mục tiêu). Null = không áp (không phải combo, hoặc đội hình địch quá phẳng/không còn địch).
 * `limit` = vùng quét mục tiêu của `Sim.pickTarget`; `skip(e)` = địch miễn 100% sát thương (không tính là "với tới được").
 */
export function fighterAssassinPlan(u: Unit, units: Unit[], limit: number, skip: (e: Unit) => boolean): FighterAssassinPlan | null {
  if (!isFighterAssassin(u)) return null;
  const sign = u.team === 0 ? 1 : -1;
  let min = Infinity;
  let max = -Infinity;
  for (const e of units) {
    if (!e.alive || e.team === u.team) continue;
    const p = e.x * sign;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  const span = max - min;
  if (!(span >= FA_MIN_DEPTH_SPREAD)) return null;
  let midReachable = false;
  for (const e of units) {
    if (!e.alive || e.team === u.team || skip(e)) continue;
    const t = (e.x * sign - min) / span;
    if (t < FA_MID_START || t >= FA_REAR_START) continue;
    if (Math.hypot(e.x - u.x, e.y - u.y) <= limit) {
      midReachable = true;
      break;
    }
  }
  return { sign, min, span, midReachable };
}

/** Hệ số điểm mục tiêu của combo Đấu sĩ + Sát thủ theo hàng của `enemy` (nhân vào điểm trong `Sim.pickTarget`; điểm càng thấp càng được nhắm). */
export function fighterAssassinTargetFactor(plan: FighterAssassinPlan, enemy: Unit): number {
  const t = (enemy.x * plan.sign - plan.min) / plan.span;
  if (t >= FA_REAR_START) return FA_REAR_FACTOR;
  if (t >= FA_MID_START) return FA_MID_FACTOR;
  return !plan.midReachable && hasClass(enemy, 'fighter') ? FA_FIGHTER_FACTOR : 1;
}

/**
 * Có đang ở chế độ "ép hàng sau" không: `u` là combo Tanker + Đấu sĩ VÀ tuyến đầu địch yếu (không còn tiền tuyến sống, hoặc mọi tiền tuyến sống máu < DIVE_FRONT_WEAK_FRAC).
 * Chạy O(số quân) nhưng sim.ts chỉ gọi 1 lần mỗi lần chọn lại mục tiêu (2.5s/quân); quân không thuộc combo thoát ngay ở dòng đầu.
 */
export function diveActive(u: Unit, units: Unit[]): boolean {
  if (!isTankFighter(u)) return false;
  for (const e of units) {
    if (!e.alive || e.team === u.team || !isFrontline(e)) continue;
    if (hpFrac(e) >= DIVE_FRONT_WEAK_FRAC) return false;
  }
  return true;
}

/** Hệ số điểm khi đang "ép hàng sau" (chỉ nhân khi `diveActive` true): hậu tuyến địch được ưu tiên, tiền tuyến địch (đang yếu) bị hoãn lại, còn lại giữ nguyên. */
export function diveTargetFactor(enemy: Unit): number {
  if (isBackline(enemy)) return DIVE_SOFT_FACTOR;
  if (isFrontline(enemy)) return DIVE_FRONT_FACTOR;
  return 1;
}

function hasClass(u: Unit, ...classes: UnitClass[]): boolean {
  return !!u.classes && classes.some((c) => u.classes!.includes(c));
}

/** Hậu tuyến: class CHÍNH là mage/marksman/support và không phải sát thủ. */
function isBackline(u: Unit): boolean {
  if (hasClass(u, 'assassin') || isPillarCaster(u)) return false;
  const primary = u.classes?.[0];
  return !!primary && SOFT_CLASSES.includes(primary);
}

/** Tiền tuyến làm "mỏ neo": class CHÍNH là tank/fighter và không phải sát thủ (Charizard có assassin nên không làm mỏ neo). */
function isFrontline(u: Unit): boolean {
  if (hasClass(u, 'assassin')) return false;
  const primary = u.classes?.[0];
  return primary === 'tank' || primary === 'fighter';
}

/** Khe đệm (px, tâm-tâm): hậu tuyến đứng sau tanker gần mục tiêu nhất ít nhất chừng này. */
const BACKLINE_OFFSET = 40;

/**
 * Hậu tuyến giữ sau tiền tuyến: trả khoảng cách tối thiểu (tâm-tâm) tới `target` mà `u` được phép tiến tới
 * = khoảng cách từ tiền tuyến đồng đội gần `target` nhất + BACKLINE_OFFSET. `u` không phải hậu tuyến, hoặc đội không còn tiền tuyến
 * sống -> null (đi bình thường). Chỉ giới hạn pha TIẾN QUÂN (dist > reach), không đụng orbit/kiting trong tầm đánh.
 * Chỉ hạn chế bước tiến (dừng tại chỗ khi chạm ngưỡng, không lùi) nên không đổi hướng mỗi tick; tiền tuyến tiến lên thì ngưỡng tự nới ra.
 * `strike` = tín hiệu lao vào của đội (Sim.assassinStrike, chốt true một lần/trận: tiền tuyến đã giao chiến, địch tung chiêu, hết ASSASSIN_MAX_WAIT_SEC, hoặc hết tiền tuyến). Khi true thì THẢ giữ hàng (null): nếu không, tiền tuyến chậm/choáng/đánh địch khác xa mục tiêu của hậu tuyến khiến ngưỡng nằm ngoài tầm đánh và hậu tuyến đứng chờ vô hạn.
 */
export function backlineHoldDistance(u: Unit, target: Unit, units: Unit[], strike = false): number | null {
  return !strike && isBackline(u) ? holdBehindAnchor(u, target, units, true) : null;
}

/** Hậu tuyến đứng lố phía trước đường giữ (hold) ít hơn ngần này (px) thì vẫn đứng yên; lố hơn mới lùi (tránh dịch trước-sau liên tục khi tiền tuyến nhích). */
const BACKLINE_RETREAT_SLACK = 20;

/**
 * Hậu tuyến lố phía trước tiền tuyến (ví dụ đặt trước Regigigas lúc bắt đầu): trả quãng (px) cần LÙI VỀ SAU để về đúng đường giữ
 * (hold - BACKLINE_RETREAT_SLACK - dist, <= 0 thì trả 0). Không phải hậu tuyến / không có tiền tuyến sống -> 0. Chỉ dùng ở pha TIẾN QUÂN (dist > reach).
 * Lùi từng bước (sim.ts giới hạn bước theo tốc chạy) và dừng đúng ranh giới nên không vượt quá rồi quay lại; tiền tuyến tiến lên thì hold co lại -> hậu tuyến tự tiến theo. Thuần hàm, không rng.
 */
export function backlineRetreatDistance(u: Unit, target: Unit, units: Unit[], dist: number, strike = false): number {
  if (strike || !isBackline(u)) return 0;
  const hold = holdBehindAnchor(u, target, units, true);
  if (hold === null) return 0;
  return Math.max(0, hold - BACKLINE_RETREAT_SLACK - dist);
}

/** Khoảng cách trống (tanker/đấu sĩ hoặc bất kì địch nào) sát thủ coi là "bị áp sát" -> thôi chờ, tự vệ. */
const ASSASSIN_SELF_DEFENSE_DIST = 90;
/** Tiền tuyến đồng đội có địch trong bán kính này (px, tâm-tâm) = "đã giao chiến" -> sát thủ cả đội lao vào. */
const ASSASSIN_ENGAGE_DIST = 60;
/** Chờ tối đa (giây từ lúc bắt đầu trận); hết giờ thì lao vào dù chưa có tín hiệu (không để sát thủ đứng mãi). */
const ASSASSIN_MAX_WAIT_SEC = 8;
/** Một chiêu của địch còn được tính là "vừa xài" trong chừng này giây (phải <= thời gian sống của castEvents ~0.95s). */
const ASSASSIN_BIG_CAST_WINDOW = 0.9;

/**
 * Sát thủ chờ đúng lúc, phần 1 - TÍN HIỆU LAO VÀO của đội `team` (sim.ts gọi 1 lần/tick/đội, chốt thành true một lần rồi không đổi lại). True khi:
 * (a) đội không còn tiền tuyến sống (không có ai để nép sau), (b) một tiền tuyến đã có địch trong ASSASSIN_ENGAGE_DIST (đã giao chiến),
 * (c) địch vừa tung chiêu (castEvents có caster là quân đội kia, trong ASSASSIN_BIG_CAST_WINDOW), hoặc (d) hết ASSASSIN_MAX_WAIT_SEC. Thuần hàm, không rng.
 */
export function assassinStrikeSignal(
  team: number,
  units: Unit[],
  castEvents: ReadonlyArray<SkillCastEvent>,
  nowSec: number,
  getUnit: (id: number) => Unit | undefined,
): boolean {
  if (nowSec >= ASSASSIN_MAX_WAIT_SEC) return true;
  for (const ev of castEvents) {
    if (ev.casterId < 0 || nowSec - ev.time > ASSASSIN_BIG_CAST_WINDOW) continue;
    const c = getUnit(ev.casterId);
    if (c && c.team !== team) return true;
  }
  let hasFront = false;
  for (const f of units) {
    if (!f.alive || f.team !== team || !isFrontline(f)) continue;
    hasFront = true;
    for (const e of units) {
      if (e.alive && e.team !== team && Math.hypot(e.x - f.x, e.y - f.y) <= ASSASSIN_ENGAGE_DIST) return true;
    }
  }
  return !hasFront;
}

/**
 * Sát thủ chờ đúng lúc, phần 2 - GIỮ SAU TIỀN TUYẾN: cùng luật với `backlineHoldDistance` (không tiến gần mục tiêu hơn tiền tuyến + BACKLINE_OFFSET)
 * nhưng cho SÁT THỦ, và chỉ khi `strike` (tín hiệu lao vào của đội) còn false. Null = đi bình thường: đã có tín hiệu, không phải sát thủ, không có tiền tuyến,
 * hoặc có địch trong ASSASSIN_SELF_DEFENSE_DIST quanh sát thủ (bị áp sát thì không đứng chờ chết). Chỉ cắt bước tiến, không đổi hướng (đường vòng assassinApproachDir giữ nguyên).
 */
export function assassinHoldDistance(u: Unit, target: Unit, units: Unit[], strike: boolean): number | null {
  if (strike || !hasClass(u, 'assassin')) return null;
  for (const e of units) {
    if (e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) <= ASSASSIN_SELF_DEFENSE_DIST) return null;
  }
  // Đấu sĩ + Sát thủ (Charizard): đứng NGANG tiền tuyến (được lố trước FIGHTER_ASSASSIN_FRONT_LEAD) thay vì nấp sau nó
  const offset = isFighterAssassin(u) ? -FIGHTER_ASSASSIN_FRONT_LEAD : BACKLINE_OFFSET;
  return holdBehindAnchor(u, target, units, false, offset);
}

/**
 * Sát thủ tập hợp: sát thủ đang đứng lố phía trước đường giữ (xếp đầu hàng) thì LÙI về sau tiền tuyến thay vì lao vào ngay hoặc đứng im.
 * Trả quãng (px) cần lùi = hold - BACKLINE_RETREAT_SLACK - dist (<= 0 thì 0), cùng khe 20px chống dịch trước-sau như hậu tuyến. 0 khi: đã có tín hiệu lao vào (`strike`), không phải sát thủ,
 * không có tiền tuyến, hoặc có địch trong ASSASSIN_SELF_DEFENSE_DIST (bị áp sát thì tự vệ đánh trả, không chạy). Chỉ dùng ở pha TIẼN QUÂN. Thuần hàm, không rng.
 */
export function assassinRetreatDistance(u: Unit, target: Unit, units: Unit[], dist: number, strike: boolean): number {
  const hold = assassinHoldDistance(u, target, units, strike);
  if (hold === null) return 0;
  return Math.max(0, hold - BACKLINE_RETREAT_SLACK - dist);
}

/**
 * Đường giữ chung cho hậu tuyến + sát thủ: khoảng cách tối thiểu tới `target` = khoảng cách của tiền tuyến đồng đội gần `target` nhất + BACKLINE_OFFSET.
 * Null = không giữ/không lùi: không có tiền tuyến sống, HOẶC (`freeIfAhead` = true, dùng cho HẬU TUYẾN) `u` đã đứng ngang/trước tiền tuyến đó (khoảng cách của u tới target <= anchorDist):
 * xạ thủ đặt giữa sân tự là hàng đầu nên cứ đánh, không lùi. SÁT THỦ truyền `freeIfAhead` = false: xếp đầu hàng vẫn bị giữ và phải LÙI về sau tiền tuyến tập hợp (`assassinRetreatDistance`) để cả đội lao vào cùng lúc.
 */
function holdBehindAnchor(u: Unit, target: Unit, units: Unit[], freeIfAhead: boolean, offset: number = BACKLINE_OFFSET): number | null {
  let anchorDist = Infinity;
  for (const a of units) {
    if (!a.alive || a.team !== u.team || a.id === u.id || !isFrontline(a)) continue;
    const d = Math.hypot(a.x - target.x, a.y - target.y);
    if (d < anchorDist) anchorDist = d;
  }
  if (anchorDist === Infinity) return null;
  if (freeIfAhead && Math.hypot(u.x - target.x, u.y - target.y) <= anchorDist) return null;
  return anchorDist + offset;
}

/** Che chắn (peel): hậu tuyến bị coi là "bị áp sát" khi có địch trong bán kính này (px, tâm-tâm). */
const PEEL_THREAT_RADIUS = 70;
/** Tanker chỉ đi cứu hậu tuyến nằm trong bán kính này quanh nó (xa hơn thì không kịp, giữ nhiệm vụ cũ). */
const PEEL_MAX_DIST = 280;
/** Sau khi bị kéo sang địch đang áp sát, tanker giữ mục tiêu mới ít nhất chừng này giây (chống đổi qua đổi lại); sim.ts đặt `retargetAt`. */
export const PEEL_HOLD_SEC = 1.0;
/** Hậu tuyến bắt đầu rút khi có địch trong bán kính này; dừng rút khi tanker đã ở trong PEEL_RETREAT_STOP_DIST hoặc tanker xa hơn PEEL_RETREAT_MAX_DIST. */
const PEEL_RETREAT_TRIGGER = 55;
const PEEL_RETREAT_STOP_DIST = 36;
const PEEL_RETREAT_MAX_DIST = 320;

/** `u` có phải tiền tuyến gần `s` nhất trong các tiền tuyến sống cùng đội không (hoà thì id nhỏ hơn thắng). */
function isClosestFrontline(u: Unit, s: Unit, units: Unit[]): boolean {
  const du = Math.hypot(u.x - s.x, u.y - s.y);
  for (const f of units) {
    if (!f.alive || f.team !== u.team || f.id === u.id || !isFrontline(f)) continue;
    const df = Math.hypot(f.x - s.x, f.y - s.y);
    if (df < du || (df === du && f.id < u.id)) return false;
  }
  return true;
}

/**
 * Che chắn (peel), phần 1 - TANKER ĐỔI MỤC TIÊU: nếu `u` là tiền tuyến và là tiền tuyến gần nhất của một hậu tuyến đồng đội (trong PEEL_MAX_DIST)
 * đang bị địch áp sát (<= PEEL_THREAT_RADIUS), trả địch đang áp sát hậu tuyến đó (gần hậu tuyến nhất) để `u` lao vào đánh. Không có -> null.
 * `cur` = mục tiêu đang giữ: nếu nó cũng đang áp sát hậu tuyến đó thì giữ nguyên (chống rung). `skip(e)` = địch cần bỏ qua (miễn 100% sát thương).
 * Thuần hàm, không rng.
 */
export function peelTarget(u: Unit, units: Unit[], cur: Unit | undefined, skip: (e: Unit) => boolean): Unit | null {
  if (!isFrontline(u)) return null;
  let allyD = Infinity;
  let ally: Unit | null = null;
  let threat: Unit | null = null;
  for (const s of units) {
    if (!s.alive || s.team !== u.team || !isBackline(s)) continue;
    const du = Math.hypot(u.x - s.x, u.y - s.y);
    if (du > PEEL_MAX_DIST || du >= allyD) continue;
    let tD = PEEL_THREAT_RADIUS;
    let tE: Unit | null = null;
    for (const e of units) {
      if (!e.alive || e.team === u.team || skip(e)) continue;
      const d = Math.hypot(e.x - s.x, e.y - s.y);
      if (d < tD) {
        tD = d;
        tE = e;
      }
    }
    if (!tE || !isClosestFrontline(u, s, units)) continue;
    allyD = du;
    ally = s;
    threat = tE;
  }
  if (!ally || !threat) return null;
  if (cur && cur.alive && cur.team !== u.team && !skip(cur) && Math.hypot(cur.x - ally.x, cur.y - ally.y) < PEEL_THREAT_RADIUS) return cur;
  return threat;
}

/**
 * Che chắn (peel), phần 2 - HẬU TUYẾN RÚT VỀ TANKER: `u` là hậu tuyến có địch trong PEEL_RETREAT_TRIGGER -> trả vector đơn vị hướng về tiền tuyến
 * đồng đội gần nhất (trong PEEL_RETREAT_MAX_DIST, và chưa ở sát nó trong PEEL_RETREAT_STOP_DIST). Ngược lại null.
 * Chỉ trả HƯỚNG; sim.ts quyết định có đi không (không cho văng ra khỏi tầm đánh). Thuần hàm, không rng.
 */
export function peelRetreatDir(u: Unit, units: Unit[]): { x: number; y: number } | null {
  if (!isBackline(u)) return null;
  let chased = false;
  for (const e of units) {
    if (!e.alive || e.team === u.team) continue;
    if (Math.hypot(e.x - u.x, e.y - u.y) <= PEEL_RETREAT_TRIGGER) {
      chased = true;
      break;
    }
  }
  if (!chased) return null;
  let bestD = Infinity;
  let anchor: Unit | null = null;
  for (const f of units) {
    if (!f.alive || f.team !== u.team || f.id === u.id || !isFrontline(f)) continue;
    const d = Math.hypot(f.x - u.x, f.y - u.y);
    if (d < bestD) {
      bestD = d;
      anchor = f;
    }
  }
  if (!anchor || bestD <= PEEL_RETREAT_STOP_DIST || bestD > PEEL_RETREAT_MAX_DIST) return null;
  return { x: (anchor.x - u.x) / bestD, y: (anchor.y - u.y) / bestD };
}

/** Đệm (px) quanh vùng thiên thạch đang cảnh báo: bằng đệm của `getMeteorAvoidanceVector` (meteorEvasion.ts) để peel không bước vào chỗ mà luật né thiên thạch sẽ lập tức đẩy ra. */
const PEEL_METEOR_MARGIN = 18;

/**
 * Che chắn (peel), phần 3 - CHẶN BƯỚC RÚT VÀO VÙNG THIÊN THẠCH: true nếu vị trí (x,y) của quân kích thước `size` nằm trong vùng thiên thạch còn đang cảnh báo
 * (chưa chạm đất). sim.ts bỏ bước rút (peel) nếu trả true, để hậu tuyến không chạy từ chỗ bị áp sát vào chỗ sắp bị thiên thạch rơi. Thuần hàm, không rng.
 */
export function entersMeteorZone(x: number, y: number, size: number, meteors: ReadonlyArray<MeteorEvent>, nowSec: number): boolean {
  for (const m of meteors) {
    if (m.landed || nowSec >= m.landAt) continue;
    if (Math.hypot(x - m.x, y - m.y) < m.r + size / 2 + PEEL_METEOR_MARGIN) return true;
  }
  return false;
}

/**
 * Chặn bước vào VÙNG RỦI RO CỦA CHIÊU (`SkillCastEvent.danger`, chiêu AoE có cảnh báo): true nếu `u` đang bước từ (u.x,u.y) đến (nx,ny) mà điểm đến nằm trong vùng của đội KHÁC,
 * còn hiệu lực (fromSec <= nowSec < untilSec) VÀ bước đó làm `u` GẦN TÂM hơn (quân đang ở trong vùng vẫn được bước ra, không bị kẹt). Đệm = PEEL_METEOR_MARGIN như thiên thạch.
 * Thuần hàm, không rng. Hiện chỉ Dragon Ascent điền `danger`; chiêu khác chưa nên chưa được né.
 */
export function entersDangerZone(u: Unit, nx: number, ny: number, castEvents: ReadonlyArray<SkillCastEvent>, nowSec: number): boolean {
  for (const ev of castEvents) {
    const z = ev.danger;
    if (!z || z.team === u.team || nowSec < z.fromSec || nowSec >= z.untilSec) continue;
    const reach = z.r + u.size / 2 + PEEL_METEOR_MARGIN;
    const dNew = Math.hypot(nx - z.x, ny - z.y);
    if (dNew < reach && dNew < Math.hypot(u.x - z.x, u.y - z.y)) return true;
  }
  return false;
}

/**
 * Né CHỦ ĐỘNG vùng rủi ro của chiêu (B1): nếu `u` đang đứng trong vùng `danger` còn hiệu lực của đội KHÁC (cùng bán kính + đệm với `entersDangerZone`),
 * trả vector đơn vị đẩy ra xa tâm vùng (cộng `edgeInward` để không bị ép vào mép trên/dưới); nhiều vùng chồng nhau thì cộng vector rồi chuẩn hóa. Ở đúng tâm (d~0) thì chạy ngang ra phía sân nhà
 * (team 0 sang trái, team 1 sang phải) để không dùng rng. Không trong vùng nào -> null. Chỉ trả HƯỚNG; sim.ts quyết định có chạy không (bỏ qua quân miễn 100% sát thương, quân đang tụ lực). Thuần hàm, không rng.
 */
export function dangerAvoidDir(u: Unit, castEvents: ReadonlyArray<SkillCastEvent>, nowSec: number): { x: number; y: number } | null {
  let vx = 0;
  let vy = 0;
  let inside = false;
  for (const ev of castEvents) {
    const z = ev.danger;
    if (!z || z.team === u.team || nowSec < z.fromSec || nowSec >= z.untilSec) continue;
    const dx = u.x - z.x;
    const dy = u.y - z.y;
    const d = Math.hypot(dx, dy);
    if (d >= z.r + u.size / 2 + PEEL_METEOR_MARGIN) continue;
    inside = true;
    if (d < 0.001) {
      vx += u.team === 0 ? -1 : 1;
    } else {
      vx += dx / d;
      vy += dy / d;
    }
  }
  if (!inside) return null;
  vy += edgeInward(u.y);
  const len = Math.hypot(vx, vy);
  return len < 0.05 ? null : { x: vx / len, y: vy / len };
}

/** Rút lui hồi phục: vào rút khi máu < ENTER, ra khi máu >= EXIT (hysteresis, khoảng 30%-50%) hoặc hết RETREAT_MAX_SEC; sau đó khóa RETREAT_LOCKOUT_SEC mới được rút lại. */
const RETREAT_ENTER_FRAC = 0.3;
const RETREAT_EXIT_FRAC = 0.5;
export const RETREAT_MAX_SEC = 4;
export const RETREAT_LOCKOUT_SEC = 6;
/** Đã nép xong mà máu vẫn < RETREAT_EXIT_FRAC thì đứng nghỉ tối đa chiến này (giây) trước khi được ra đánh lại; địch áp sát trong RETREAT_ENEMY_RADIUS vẫn khiến rút tiếp trong lúc nghỉ. */
export const RETREAT_REST_SEC = 8;
/** Đã ở trong bán kính này quanh đồng đội đích đến thì không tiến thêm về phía nó nữa (chỉ còn lực né địch). */
const RETREAT_ANCHOR_STOP = 50;
/** Địch trong bán kính này đẩy người rút ra xa (mỗi địch 0..1 theo độ gần) với trọng số RETREAT_AWAY_WEIGHT so với lực kéo về đồng đội (=1). */
const RETREAT_ENEMY_RADIUS = 120;
const RETREAT_AWAY_WEIGHT = 0.8;

/** Bị địch đuổi liên tục: khi hết RETREAT_MAX_SEC mà vẫn còn địch trong RETREAT_ENEMY_RADIUS và máu < EXIT thì được rút tiếp, nhưng tổng thời gian một lần rút không quá chiến này (giây, tính từ lúc bắt đầu) để không chạy vòng vô tận. */
export const RETREAT_CHASE_MAX_SEC = 10;

/** Có địch nào đang trong RETREAT_ENEMY_RADIUS quanh `u` (= đang bị đuổi/áp sát). Thuần hàm, không rng. */
export function retreatChased(u: Unit, units: Unit[]): boolean {
  for (const e of units) {
    if (e.alive && e.team !== u.team && Math.hypot(e.x - u.x, e.y - u.y) < RETREAT_ENEMY_RADIUS) return true;
  }
  return false;
}

function hpFrac(u: Unit): number {
  return u.maxHp > 0 ? u.hp / u.maxHp : 1;
}

/** Đồng đội sống để nép về: ưu tiên tiền tuyến gần nhất, không có thì đồng đội bất kì gần nhất; không còn ai -> null. */
function retreatAnchor(u: Unit, units: Unit[]): Unit | null {
  let front: Unit | null = null;
  let frontD = Infinity;
  let any: Unit | null = null;
  let anyD = Infinity;
  for (const a of units) {
    if (!a.alive || a.team !== u.team || a.id === u.id) continue;
    const d = Math.hypot(a.x - u.x, a.y - u.y);
    if (d < anyD) {
      anyD = d;
      any = a;
    }
    if (d < frontD && isFrontline(a)) {
      frontD = d;
      front = a;
    }
  }
  return front ?? any;
}

/** Có nên BẮT ĐẦU rút lui: máu < RETREAT_ENTER_FRAC, đã hết khóa (`retreatReadyAt`) và còn đồng đội để nép. Thuần hàm. */
export function retreatShouldStart(u: Unit, nowSec: number, units: Unit[]): boolean {
  if (hpFrac(u) >= RETREAT_ENTER_FRAC) return false;
  if (u.retreatReadyAt !== undefined && nowSec < u.retreatReadyAt) return false;
  // Không còn đồng đội để nép: vẫn rút (chỉ chạy ra xa địch đang áp sát, xem retreatDir) nếu có địch trong RETREAT_ENEMY_RADIUS; không có địch gần thì retreatDir null nên sim vẫn đánh bình thường
  return retreatAnchor(u, units) !== null || retreatChased(u, units);
}

/** Đang rút thì có TIẾP TỤC không (chỉ xem máu; hết giờ tối đa do sim.ts kiểm tra bằng `retreatUntil`). Đặt ngưỡng ra (0.5) cao hơn ngưỡng vào (0.3) để không dao động. */
export function retreatShouldContinue(u: Unit): boolean {
  return hpFrac(u) < RETREAT_EXIT_FRAC;
}

/**
 * Hướng rút (vector đơn vị) = kéo về đồng đội nép (trừ khi đã trong RETREAT_ANCHOR_STOP) + đẩy ra khỏi các địch trong RETREAT_ENEMY_RADIUS.
 * Null = không cần/không thể rút (không còn đồng đội, hoặc đã nép xong và không có địch gần) -> sim.ts cho quay lại đánh. Thuần hàm, không rng.
 */
export function retreatDir(u: Unit, units: Unit[]): { x: number; y: number } | null {
  const anchor = retreatAnchor(u, units);
  let vx = 0;
  let vy = 0;
  // Không có đồng đội (anchor null): bỏ lực kéo, chỉ còn lực đẩy khỏi địch bên dưới
  if (anchor) {
    const ad = Math.hypot(anchor.x - u.x, anchor.y - u.y);
    if (ad > RETREAT_ANCHOR_STOP) {
      vx += (anchor.x - u.x) / ad;
      vy += (anchor.y - u.y) / ad;
    }
  }
  for (const e of units) {
    if (!e.alive || e.team === u.team) continue;
    const ex = u.x - e.x;
    const ey = u.y - e.y;
    const d = Math.hypot(ex, ey);
    if (d < 0.001 || d >= RETREAT_ENEMY_RADIUS) continue;
    const w = (1 - d / RETREAT_ENEMY_RADIUS) * RETREAT_AWAY_WEIGHT;
    vx += (ex / d) * w;
    vy += (ey / d) * w;
  }
  // Không có đồng đội: chạy khỏi địch dễ bị ép vào mép sân rồi kẹt -> thêm lực đẩy vào giữa (chỉ khi đang thực sự có lực đẩy khỏi địch, không tự đi một mình)
  if (!anchor && Math.hypot(vx, vy) >= 0.05) {
    vy += edgeInward(u.y);
    const half = u.size / 2;
    if (u.x < half + RETREAT_EDGE_X_ZONE) vx += Math.min(1, (half + RETREAT_EDGE_X_ZONE - u.x) / RETREAT_EDGE_X_ZONE);
    else if (u.x > WORLD.w - half - RETREAT_EDGE_X_ZONE) vx -= Math.min(1, (u.x - (WORLD.w - half - RETREAT_EDGE_X_ZONE)) / RETREAT_EDGE_X_ZONE);
  }
  const len = Math.hypot(vx, vy);
  return len < 0.05 ? null : { x: vx / len, y: vy / len };
}

/**
 * Rút lui, phần NGHỈ: `u` đã NÉP XONG = còn đồng đội để nép, đang trong RETREAT_ANCHOR_STOP quanh nó, và không còn địch trong RETREAT_ENEMY_RADIUS (tức `retreatDir` null
 * vì không còn lực kéo/đẩy, khác với null do hết đồng đội). sim.ts khi thấy true thì cho đứng nghỉ (tối đa RETREAT_REST_SEC) thay vì thả ra đánh lại ngay. Thuần hàm, không rng.
 */
export function retreatSettled(u: Unit, units: Unit[]): boolean {
  const anchor = retreatAnchor(u, units);
  if (!anchor || Math.hypot(anchor.x - u.x, anchor.y - u.y) > RETREAT_ANCHOR_STOP) return false;
  return retreatDir(u, units) === null;
}

/** Khoảng cách (px) từ mép trái/phải sân mà hậu tuyến đang lùi bắt đầu bị đẩy vào giữa (trục Y dùng `edgeInward` có sẵn). */
const RETREAT_EDGE_X_ZONE = 30;
/** Đá đứng phía sau trong bán kính (o.r + size*0.4 + này) thì đẩy hướng lùi lệch ra. */
const RETREAT_OBSTACLE_MARGIN = 24;
/** Vector lái ngắn hơn ngưỡng này (lực kéo ngược triệt tiêu hướng lùi = kẹt góc/đá) thì trượt theo tiếp tuyến thay vì đứng yên. */
const RETREAT_STEER_MIN_LEN = 0.35;
/** Đồng đội đứng phía sau trong bán kính (tâm-tâm) (size_u+size_a)/2 + chừng này (px) thì đẩy hướng lùi lệch ra, để không lùi xuyên/đè lên đồng đội (rồi bị `separate()` đẩy ngược lại). */
const RETREAT_ALLY_MARGIN = 14;

/**
 * Hậu tuyến lùi (`backlineRetreatDistance`), phần LÁI HƯỚNG: nhận hướng lùi thẳng ra xa mục tiêu (`awayX`,`awayY` là vector đơn vị), cộng lực đẩy khỏi mép trên/dưới (`edgeInward`),
 * mép trái/phải, và đá đã cứng ở phía sau (lực tuyến tính theo độ gần). Kẹt góc/đá chặn hẳn (tổng vector quá ngắn) thì trượt theo tiếp tuyến (đầu tiên về phía giữa sân theo trục Y,
 * hòa thì theo chẵn lẻ id) để không đứng ép vào mép. Trả vector đơn vị. Thuần hàm, không rng.
 */
export function backlineRetreatSteer(
  u: Unit,
  awayX: number,
  awayY: number,
  obstacles: ReadonlyArray<Obstacle>,
  nowSec: number,
  units: ReadonlyArray<Unit>,
): { x: number; y: number } {
  let vx = awayX;
  let vy = awayY + edgeInward(u.y);
  const half = u.size / 2;
  if (u.x < half + RETREAT_EDGE_X_ZONE) vx += Math.min(1, (half + RETREAT_EDGE_X_ZONE - u.x) / RETREAT_EDGE_X_ZONE);
  else if (u.x > WORLD.w - half - RETREAT_EDGE_X_ZONE) vx -= Math.min(1, (u.x - (WORLD.w - half - RETREAT_EDGE_X_ZONE)) / RETREAT_EDGE_X_ZONE);
  for (const o of obstacles) {
    if (nowSec < o.solidAt) continue;
    const range = o.r + u.size * 0.4 + RETREAT_OBSTACLE_MARGIN;
    const ox = o.x - u.x;
    const oy = o.y - u.y;
    const d = Math.hypot(ox, oy);
    if (d < 0.001 || d >= range || ox * awayX + oy * awayY <= 0) continue; // chỉ đá nằm PHÍA SAU (chắn đường lùi)
    const w = 1 - d / range;
    vx -= (ox / d) * w * 1.5;
    vy -= (oy / d) * w * 1.5;
  }
  // Đồng đội đứng PHÍA SAU (chắn đường lùi): đẩy lệch ra, lực tuyến tính theo độ gần (cùng kiểu với đá)
  for (const a of units) {
    if (!a.alive || a.team !== u.team || a.id === u.id) continue;
    const range = (u.size + a.size) / 2 + RETREAT_ALLY_MARGIN;
    const ax = a.x - u.x;
    const ay = a.y - u.y;
    const d = Math.hypot(ax, ay);
    if (d < 0.001 || d >= range || ax * awayX + ay * awayY <= 0) continue;
    const w = 1 - d / range;
    vx -= (ax / d) * w * 1.2;
    vy -= (ay / d) * w * 1.2;
  }
  const len = Math.hypot(vx, vy);
  if (len < RETREAT_STEER_MIN_LEN) {
    // Kẹt: trượt vuông góc hướng lùi, ưu tiên phía giữa sân theo Y
    let tx = -awayY;
    let ty = awayX;
    const toMid = WORLD.h / 2 - u.y;
    if (Math.abs(toMid) > 1 ? ty * toMid < 0 : u.id % 2 === 0) {
      tx = -tx;
      ty = -ty;
    }
    return { x: tx, y: ty };
  }
  return { x: vx / len, y: vy / len };
}

/** Giãn đội hình: hệ số nhân khoảng cách cá nhân giữa đồng đội, từ 1 (bình thường, co cụm) lên SPREAD_MAX khi thiên thạch đang cảnh báo (hoặc sắp sinh trong SPREAD_LEAD_SEC giây). */
const SPREAD_MAX = 1.6;
const SPREAD_LEAD_SEC = 1.5;
/** Sau khi thiên thạch chạm đất, hệ số giãn co dần về 1 trong chừng này (giây); phải <= METEOR_EXPLODE_DURATION (1.2s) vì thiên thạch bị dọn khỏi `meteors` sau đó. */
const SPREAD_RAMP_OUT_SEC = 1.0;
/** Bước giãn khi đang trong tầm đánh (tầm xa) = SPREAD_STEP_FRAC * tốc chạy, cộng vào bước orbit/kiting. */
export const SPREAD_STEP_FRAC = 0.5;

/**
 * Giãn đội hình, phần 1 - HỆ SỐ GIÃN dùng chung cho cả hai đội (sim.ts tính 1 lần/tick): SPREAD_MAX khi có thiên thạch đang cảnh báo (chưa chạm đất),
 * tăng tuyến tính từ 1 khi còn < SPREAD_LEAD_SEC giây tới lần sinh kế (`nextMeteorAt`), còn lại = 1. Thuần hàm, không rng.
 */
export function meteorSpreadFactor(meteors: ReadonlyArray<MeteorEvent>, nextMeteorAt: number, nowSec: number): number {
  for (const m of meteors) {
    if (!m.landed && nowSec < m.landAt) return SPREAD_MAX;
  }
  const lead = nextMeteorAt - nowSec;
  let f = 1;
  if (lead > 0 && lead < SPREAD_LEAD_SEC) f = 1 + (SPREAD_MAX - 1) * (1 - lead / SPREAD_LEAD_SEC);
  // Ramp-out: thiên thạch vừa chạm đất (còn trong `meteors` đến expireAt = landAt + METEOR_EXPLODE_DURATION 1.2s) -> hệ số co dần tuyến tính về 1 trong SPREAD_RAMP_OUT_SEC thay vì tắt đột ngột (tránh quân bị kéo co cụm giật cục).
  for (const m of meteors) {
    if (!m.landed) continue;
    const since = nowSec - m.landAt;
    if (since >= 0 && since < SPREAD_RAMP_OUT_SEC) f = Math.max(f, 1 + (SPREAD_MAX - 1) * (1 - since / SPREAD_RAMP_OUT_SEC));
  }
  return f;
}

/**
 * Giãn đội hình khi AoE chiêu, theo ĐỘI: SPREAD_MAX nếu có chiêu của đội KHÁC đang có vùng `danger` còn hiệu lực (fromSec <= nowSec < untilSec), ngược lại 1.
 * Không ramp (thời gian cảnh báo của chiêu chỉ ~0.85s). sim.ts lấy max với `meteorSpreadFactor`. Thuần hàm, không rng. Hiện chỉ Dragon Ascent điền `danger`.
 */
export function dangerSpreadFactor(team: number, castEvents: ReadonlyArray<SkillCastEvent>, nowSec: number): number {
  for (const ev of castEvents) {
    const z = ev.danger;
    if (z && z.team !== team && nowSec >= z.fromSec && nowSec < z.untilSec) return SPREAD_MAX;
  }
  return 1;
}

/**
 * Giãn đội hình, phần 2 - LỰC GIÃN cho quân tầm xa đang trong tầm đánh (nhánh tiến quân đã có luật giãn riêng, sim.ts chỉ nhân `spread` vào khoảng cách cá nhân):
 * đẩy `u` ra khỏi đồng đội trong (size_u+size_a)*1.5*spread, mỗi đồng đội đóng góp 0..1 theo độ gần; kẹp độ dài <= 1. Null khi spread <= 1 hoặc không ai chật.
 * Chỉ trả HƯỚNG/độ mạnh; sim.ts quyết định có cộng không (không để văng khỏi tầm đánh). Thuần hàm, không rng.
 */
export function allySpreadPush(u: Unit, units: Unit[], spread: number): { x: number; y: number } | null {
  if (spread <= 1) return null;
  let px = 0;
  let py = 0;
  for (const a of units) {
    if (!a.alive || a.team !== u.team || a.id === u.id) continue;
    const dx = u.x - a.x;
    let dy = u.y - a.y;
    if (Math.abs(dy) < 8) dy = u.id > a.id ? 10 : -10; // thẳng hàng ngang: thêm lệch dọc để không chật một làn (giống luật giãn khi tiến quân)
    const space = (u.size + a.size) * 1.5 * spread;
    const d = Math.hypot(dx, dy);
    if (d < 0.001 || d >= space) continue;
    const w = (space - d) / space;
    px += (dx / d) * w;
    py += (dy / d) * w;
  }
  const len = Math.hypot(px, py);
  if (len < 0.05) return null;
  const k = len > 1 ? 1 / len : 1;
  return { x: px * k, y: py * k };
}

/**
 * Hệ số điểm mục tiêu: `attacker` đang cân nhắc đánh `enemy`.
 * `units` = mọi quân (để đếm cụm), `getUnit` = tra quân theo id (để biết `enemy` đang nhắm ai).
 */
export function targetClassFactor(
  attacker: Unit,
  enemy: Unit,
  units: Unit[],
  getUnit: (id: number) => Unit | undefined,
): number {
  if (isFighterAssassin(attacker)) return 1; // chấm theo HÀNG địch trong Sim.pickTarget (fighterAssassinTargetFactor), không theo luật class của sát thủ
  if (hasClass(attacker, 'assassin')) {
    const primary = enemy.classes?.[0];
    const secondary = enemy.classes?.[1];
    if (primary && SOFT_CLASSES.includes(primary)) return ASSASSIN_SOFT_PRIMARY;
    if (secondary && SOFT_CLASSES.includes(secondary)) return ASSASSIN_SOFT_SECONDARY;
    if (primary === 'tank') return ASSASSIN_AVOID_TANK;
    return 1;
  }
  if (hasClass(attacker, 'mage', 'marksman')) {
    const n = neighborCount(units, enemy, CLUSTER_MAX_ALLIES);
    return 1 - CLUSTER_STEP * Math.min(n, CLUSTER_MAX_ALLIES);
  }
  if (hasClass(attacker, 'tank', 'fighter')) {
    const victim = enemy.targetId !== undefined ? getUnit(enemy.targetId) : undefined;
    if (victim && victim.alive && victim.team === attacker.team && victim.id !== attacker.id) {
      const soft = hasClass(victim, ...SOFT_CLASSES);
      const lowHp = victim.maxHp > 0 && victim.hp / victim.maxHp < PEEL_LOW_HP_FRAC;
      if (soft || lowHp) return PEEL_FACTOR;
    }
  }
  return 1;
}
