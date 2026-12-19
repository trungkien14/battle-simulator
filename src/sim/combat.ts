import { PROTECT_BASIC_COST, PROTECT_CHARGES } from './constants';
import { damageTakenAfterPassive, onHitTakenPassive } from './passives';
import type { SkillCastEvent, Unit } from './types';

/** Safeguard (Cresselia): giảm 50% thời lượng và cường độ khống chế nhận vào. */
export const SAFEGUARD_CC_REDUCTION = 0.5;
/** Safeguard (Cresselia): trong lúc có khiên còn hiệu lực, sát thương nhận vào giảm 25%. Giảm một phần nên KHÔNG vào `isImmune`. */
export const SAFEGUARD_DAMAGE_REDUCTION = 0.25;
/** Safeguard: khiên có độ bền 1.0 (`safeguardCharge`), mỗi đòn bị giảm trừ một mức; về 0 thì vỡ (mất cả giảm sát thương lẫn kháng khống chế). Giống Protect (độ bền 1.0 chia PROTECT_CHARGES điểm): đòn chiêu vỡ ngay (1 đòn); đánh thường và từng nhịp Muda của Dio trừ PROTECT_BASIC_COST/PROTECT_CHARGES mỗi đòn (như Protect: Muda cũng tính là đòn thường). Đổi số đòn = đổi hằng số PROTECT_* trong constants.ts. */
export const SAFEGUARD_SKILL_HIT_COST = 1;
export const SAFEGUARD_BASIC_HIT_COST = PROTECT_BASIC_COST / PROTECT_CHARGES;
export const SAFEGUARD_DIO_BASIC_HIT_COST = SAFEGUARD_BASIC_HIT_COST;

/**
 * Áp dụng hiệu ứng khống chế (choáng/làm chậm) lên `target`. Thời lượng thực = baseDur * (1 - tenacity, tối đa giảm 85%), tối thiểu 0.1s.
 * Đang gồng Mega thì miễn nhiễm hoàn toàn (không thêm hiệu ứng). Có khiên Safeguard thì giảm thêm 50% thời lượng và mức làm chậm.
 */
export function applyDebuff(target: Unit, type: 'stun' | 'slow', baseDur: number, value?: number, ignoreSafeguard = false) {
  if (target.megaTransformingUntil) return;
  const sgMult = !ignoreSafeguard && (target.safeguardRemaining ?? 0) > 0 ? 1 - SAFEGUARD_CC_REDUCTION : 1; // ignoreSafeguard = true: thiên thạch (sim.ts) không bị Safeguard giảm
  const actualDur = Math.max(0.1, baseDur * (1 - Math.min(0.85, target.stats.tenacity)) * sgMult);
  const actualVal = value !== undefined && type === 'slow' ? value * sgMult : value;
  target.effects = target.effects || [];
  target.effects.push({ type, duration: actualDur, value: actualVal });
}

/** Road Roller: trong lúc người tung đang bay + thi triển (suốt `chargingSkill` road_roller) chỉ nhận (1 - giá trị này) sát thương. */
export const ROAD_ROLLER_DAMAGE_REDUCTION = 0.6;

/** Black Kyurem: trong lúc tụ lực (`chargingSkill` là một trong KYUREM_CHARGE_SKILL_IDS) giảm 60% sát thương nhận vào. Giảm một phần nên KHÔNG vào `isImmune`. */
export const KYUREM_CHARGE_DAMAGE_REDUCTION = 0.6;
/** Black Kyurem: thời gian tụ lực (`chargeDuration`) của Freeze Shock/Fusion Bolt bị rút 40% (nhân 1 - hằng số này). VFX/sprite chạy theo tiến độ chuẩn hóa nên tự khớp. */
export const KYUREM_CHARGE_TIME_REDUCTION = 0.4;
export const KYUREM_CHARGE_SKILL_IDS: ReadonlySet<string> = new Set(['freeze_shock', 'fusion_bolt']);
/** Black Kyurem: đòn đánh thường AoE tạo vùng năng lượng giúp bản thân giảm 20% sát thương nhận vào trong 3s. */
export const KYUREM_BASIC_DR = 0.2;
export const KYUREM_BASIC_DR_DURATION = 3;

/**
 * Miễn thương 100% khi đang gồng Mega; đang thi triển Road Roller thì giảm ROAD_ROLLER_DAMAGE_REDUCTION (60%);
 * Black Kyurem đang tụ lực Freeze Shock/Fusion Bolt thì giảm KYUREM_CHARGE_DAMAGE_REDUCTION (60%);
 * Black Kyurem có hiệu ứng vùng năng lượng đánh thường thì giảm KYUREM_BASIC_DR (20%);
 * có khiên Safeguard (`safeguardRemaining > 0`) thì giảm SAFEGUARD_DAMAGE_REDUCTION (40%).
 * Mọi chỗ trừ máu địch phải bọc qua hàm này. Sát thương dương sau giảm luôn còn tối thiểu 1.
 */
export function mitigate(target: Unit, dmg: number, ignoreSafeguard = false, safeguardCost = SAFEGUARD_SKILL_HIT_COST): number {
  if (target.megaTransformingUntil) return 0;
  let out = damageTakenAfterPassive(target, dmg);
  if (out > 0 && target.chargingSkill?.skillId === 'road_roller') {
    out = Math.max(1, Math.round(out * (1 - ROAD_ROLLER_DAMAGE_REDUCTION)));
  } else if (out > 0 && target.chargingSkill && KYUREM_CHARGE_SKILL_IDS.has(target.chargingSkill.skillId)) {
    out = Math.max(1, Math.round(out * (1 - KYUREM_CHARGE_DAMAGE_REDUCTION)));
  }
  if (out > 0 && (target.kyuremDrRemaining ?? 0) > 0) {
    out = Math.max(1, Math.round(out * (1 - KYUREM_BASIC_DR)));
  }
  if (out > 0 && !ignoreSafeguard && (target.safeguardRemaining ?? 0) > 0) {
    out = Math.max(1, Math.round(out * (1 - SAFEGUARD_DAMAGE_REDUCTION)));
    const sgCharge = (target.safeguardCharge ?? 1) - safeguardCost; // đòn này vẫn được giảm, rồi mới tính vỡ khiên
    if (sgCharge <= 1e-6) {
      target.safeguardRemaining = undefined;
      target.safeguardCharge = undefined;
    } else {
      target.safeguardCharge = sgCharge;
    }
  }
  if (out > 0) onHitTakenPassive(target);
  return out;
}

/** Mỗi 1 đơn vị tốc chạy cộng thêm bấy nhiêu tỷ lệ né (moveSpeed 40 -> 10%, 49 -> 12%, 100 -> 25%). */
export const DODGE_PER_MOVE_SPEED = 0.0025;
/** Trần tỷ lệ né tổng cộng (tránh tướng nhanh + dodge cộng thêm thành bất tử). */
export const DODGE_MAX = 0.5;

/**
 * Tỷ lệ né đòn thực của `target` = (dodge cộng thêm + moveSpeed * DODGE_PER_MOVE_SPEED), kẹp trong [0, DODGE_MAX].
 * Tốc chạy càng cao thì né càng nhiều (tuyến tính, có trần).
 */
export function dodgeChance(target: Unit): number {
  const raw = target.stats.dodge + target.stats.moveSpeed * DODGE_PER_MOVE_SPEED;
  return Math.max(0, Math.min(DODGE_MAX, raw));
}

/**
 * Thử né một đòn: trả true = đòn trượt (người gọi bỏ qua sát thương/hurt/hút máu nhưng vẫn tốn hồi đòn).
 * Không né được khi đang bị choáng hoặc đóng băng thời gian. Chỉ gọi `random` (rng seed của sim) khi thật sự có cơ hội né, nên replay vẫn tất định.
 * Gọi TRƯỚC `blockedByProtect` để đòn bị né không tốn điểm khiên.
 */
export function tryDodge(target: Unit, random: () => number, nowSec: number): boolean {
  const frozen = !!target.isTimeFrozen || (target.timeFrozenUntil !== undefined && nowSec < target.timeFrozenUntil);
  const stunned = !!target.effects?.some((ef) => ef.type === 'stun' && ef.duration > 0);
  if (frozen || stunned) return false;
  const chance = dodgeChance(target);
  return chance > 0 && random() < chance;
}

/** Phần của sim mà `dodgeAttack` cần (Sim và SkillHost đều thỏa). */
export interface DodgeHost {
  castEvents: SkillCastEvent[];
  /** Luồng rng RIÊNG cho né đòn (không dùng chung với rng của sim để không làm lệch replay). */
  dodgeRandom(): number;
}

/** Khoảng tối thiểu (giây) giữa hai lần hiện chữ "Né!" trên cùng một quân (Muda 0.08s/nhịp sẽ không spam chữ). */
const DODGE_FX_MIN_GAP = 0.4;

/**
 * Né một đòn (mọi đòn/chiêu gây sát thương gọi hàm này thay vì gọi thẳng `tryDodge`): dùng rng né riêng của sim
 * và khi né được thì phát sự kiện `dodge` (chữ nổi "Né!" + vòng sáng ở chỗ quân né). Trả true = đòn trượt.
 */
export function dodgeAttack(host: DodgeHost, target: Unit, nowSec: number): boolean {
  if (!tryDodge(target, () => host.dodgeRandom(), nowSec)) return false;
  if (target.dodgeFxAt === undefined || nowSec - target.dodgeFxAt >= DODGE_FX_MIN_GAP) {
    target.dodgeFxAt = nowSec;
    host.castEvents.push({
      casterId: target.id,
      skillId: 'dodge',
      skillName: 'Dodge',
      x1: target.x,
      y1: target.y,
      x2: target.x,
      y2: target.y,
      radius: target.size,
      time: nowSec,
    });
  }
  return true;
}

/**
 * Cắt VFX của chiêu `skillId` do `caster` vừa tung (sự kiện mới nhất còn sống) ngay tại `nowSec`.
 * Dùng khi mọi mục tiêu đều né: không vẽ vụ nổ/va chạm trúng đòn nữa. Chữ nổi và âm thanh khởi chiêu không đổi.
 */
export function cutSkillVfx(host: { castEvents: SkillCastEvent[] }, caster: Unit, skillId: string, nowSec: number) {
  for (let i = host.castEvents.length - 1; i >= 0; i--) {
    const ev = host.castEvents[i];
    if (ev.casterId === caster.id && ev.skillId === skillId) {
      if (ev.endedAt === undefined) ev.endedAt = nowSec;
      return;
    }
  }
}

/**
 * Protect theo số đòn. Nếu `target` đang có khiên: trừ `cost` điểm (đòn thường 1, chiêu 3), và trả true = đòn bị chặn
 * (phải bỏ qua sát thương + khống chế + hất văng của đòn đó). Hết điểm thì vỡ khiên ngay (protectUntil = now -> VFX khiên tắt). Không khiên: trả false.
 */
export function blockedByProtect(target: Unit, nowSec: number, cost: number): boolean {
  if (!target.protectUntil || nowSec >= target.protectUntil) return false;
  const left = (target.protectCharges ?? PROTECT_CHARGES) - cost;
  target.protectCharges = Math.max(0, left);
  if (left <= 0) target.protectUntil = nowSec;
  return true;
}

/**
 * Đối thủ đang miễn 100% sát thương ngay lúc này: gồng Mega (`mitigate` trả 0) hoặc khiên Protect còn hiệu lực (`blockedByProtect` chặn).
 * Dùng cùng điều kiện với hai hàm đó để AI chọn mục tiêu không đánh vào người mà đòn chắc chắn vô hiệu.
 */
export function isImmune(e: Unit, nowSec: number): boolean {
  return !!e.megaTransformingUntil || (!!e.protectUntil && nowSec < e.protectUntil);
}

/** Đang trong thời gian buff Long Vũ (Dragon Dance) chưa. Dùng để nhân công vật lý / tốc độ. */
export function isDragonDanceActive(u: Unit, nowSec: number): boolean {
  return !!u.dragonDanceUntil && nowSec < u.dragonDanceUntil;
}

/** Đang trong thời gian cường hóa Sacred Sword (Keldeo) chưa. */
export const SACRED_SWORD_ATK_MULT = 1.3;
export const SACRED_SWORD_ASPD_MULT = 1.2;
export function isSacredSwordActive(u: Unit, nowSec: number): boolean {
  return !!u.sacredSwordUntil && nowSec < u.sacredSwordUntil;
}
