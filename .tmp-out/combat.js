"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SACRED_SWORD_ASPD_MULT = exports.SACRED_SWORD_ATK_MULT = exports.DODGE_MAX = exports.DODGE_PER_MOVE_SPEED = exports.KYUREM_BASIC_DR_DURATION = exports.KYUREM_BASIC_DR = exports.KYUREM_CHARGE_SKILL_IDS = exports.KYUREM_CHARGE_TIME_REDUCTION = exports.KYUREM_CHARGE_DAMAGE_REDUCTION = exports.ROAD_ROLLER_DAMAGE_REDUCTION = exports.SAFEGUARD_DIO_BASIC_HIT_COST = exports.SAFEGUARD_BASIC_HIT_COST = exports.SAFEGUARD_SKILL_HIT_COST = exports.SAFEGUARD_DAMAGE_REDUCTION = exports.SAFEGUARD_CC_REDUCTION = void 0;
exports.applyDebuff = applyDebuff;
exports.mitigate = mitigate;
exports.dodgeChance = dodgeChance;
exports.tryDodge = tryDodge;
exports.dodgeAttack = dodgeAttack;
exports.cutSkillVfx = cutSkillVfx;
exports.blockedByProtect = blockedByProtect;
exports.isImmune = isImmune;
exports.isDragonDanceActive = isDragonDanceActive;
exports.isSacredSwordActive = isSacredSwordActive;
const constants_1 = require("./constants");
const passives_1 = require("./passives");
/** Safeguard (Cresselia): giảm 50% thời lượng và cường độ khống chế nhận vào. */
exports.SAFEGUARD_CC_REDUCTION = 0.5;
/** Safeguard (Cresselia): trong lúc có khiên còn hiệu lực, sát thương nhận vào giảm 25%. Giảm một phần nên KHÔNG vào `isImmune`. */
exports.SAFEGUARD_DAMAGE_REDUCTION = 0.25;
/** Safeguard: khiên có độ bền 1.0 (`safeguardCharge`), mỗi đòn bị giảm trừ một mức; về 0 thì vỡ (mất cả giảm sát thương lẫn kháng khống chế). Giống Protect (độ bền 1.0 chia PROTECT_CHARGES điểm): đòn chiêu vỡ ngay (1 đòn); đánh thường và từng nhịp Muda của Dio trừ PROTECT_BASIC_COST/PROTECT_CHARGES mỗi đòn (như Protect: Muda cũng tính là đòn thường). Đổi số đòn = đổi hằng số PROTECT_* trong constants.ts. */
exports.SAFEGUARD_SKILL_HIT_COST = 1;
exports.SAFEGUARD_BASIC_HIT_COST = constants_1.PROTECT_BASIC_COST / constants_1.PROTECT_CHARGES;
exports.SAFEGUARD_DIO_BASIC_HIT_COST = exports.SAFEGUARD_BASIC_HIT_COST;
/**
 * Áp dụng hiệu ứng khống chế (choáng/làm chậm) lên `target`. Thời lượng thực = baseDur * (1 - tenacity, tối đa giảm 85%), tối thiểu 0.1s.
 * Đang gồng Mega thì miễn nhiễm hoàn toàn (không thêm hiệu ứng). Có khiên Safeguard thì giảm thêm 50% thời lượng và mức làm chậm.
 */
function applyDebuff(target, type, baseDur, value, ignoreSafeguard = false) {
    if (target.megaTransformingUntil)
        return;
    const sgMult = !ignoreSafeguard && (target.safeguardRemaining ?? 0) > 0 ? 1 - exports.SAFEGUARD_CC_REDUCTION : 1; // ignoreSafeguard = true: thiên thạch (sim.ts) không bị Safeguard giảm
    const actualDur = Math.max(0.1, baseDur * (1 - Math.min(0.85, target.stats.tenacity)) * sgMult);
    const actualVal = value !== undefined && type === 'slow' ? value * sgMult : value;
    target.effects = target.effects || [];
    target.effects.push({ type, duration: actualDur, value: actualVal });
}
/** Road Roller: trong lúc người tung đang bay + thi triển (suốt `chargingSkill` road_roller) chỉ nhận (1 - giá trị này) sát thương. */
exports.ROAD_ROLLER_DAMAGE_REDUCTION = 0.6;
/** Black Kyurem: trong lúc tụ lực (`chargingSkill` là một trong KYUREM_CHARGE_SKILL_IDS) giảm 60% sát thương nhận vào. Giảm một phần nên KHÔNG vào `isImmune`. */
exports.KYUREM_CHARGE_DAMAGE_REDUCTION = 0.6;
/** Black Kyurem: thời gian tụ lực (`chargeDuration`) của Freeze Shock/Fusion Bolt bị rút 40% (nhân 1 - hằng số này). VFX/sprite chạy theo tiến độ chuẩn hóa nên tự khớp. */
exports.KYUREM_CHARGE_TIME_REDUCTION = 0.4;
exports.KYUREM_CHARGE_SKILL_IDS = new Set(['freeze_shock', 'fusion_bolt']);
/** Black Kyurem: đòn đánh thường AoE tạo vùng năng lượng giúp bản thân giảm 20% sát thương nhận vào trong 3s. */
exports.KYUREM_BASIC_DR = 0.2;
exports.KYUREM_BASIC_DR_DURATION = 3;
/**
 * Miễn thương 100% khi đang gồng Mega; đang thi triển Road Roller thì giảm ROAD_ROLLER_DAMAGE_REDUCTION (60%);
 * Black Kyurem đang tụ lực Freeze Shock/Fusion Bolt thì giảm KYUREM_CHARGE_DAMAGE_REDUCTION (60%);
 * Black Kyurem có hiệu ứng vùng năng lượng đánh thường thì giảm KYUREM_BASIC_DR (20%);
 * có khiên Safeguard (`safeguardRemaining > 0`) thì giảm SAFEGUARD_DAMAGE_REDUCTION (40%).
 * Mọi chỗ trừ máu địch phải bọc qua hàm này. Sát thương dương sau giảm luôn còn tối thiểu 1.
 */
function mitigate(target, dmg, ignoreSafeguard = false, safeguardCost = exports.SAFEGUARD_SKILL_HIT_COST) {
    if (target.megaTransformingUntil)
        return 0;
    let out = (0, passives_1.damageTakenAfterPassive)(target, dmg);
    if (out > 0 && target.chargingSkill?.skillId === 'road_roller') {
        out = Math.max(1, Math.round(out * (1 - exports.ROAD_ROLLER_DAMAGE_REDUCTION)));
    }
    else if (out > 0 && target.chargingSkill && exports.KYUREM_CHARGE_SKILL_IDS.has(target.chargingSkill.skillId)) {
        out = Math.max(1, Math.round(out * (1 - exports.KYUREM_CHARGE_DAMAGE_REDUCTION)));
    }
    if (out > 0 && (target.kyuremDrRemaining ?? 0) > 0) {
        out = Math.max(1, Math.round(out * (1 - exports.KYUREM_BASIC_DR)));
    }
    if (out > 0 && !ignoreSafeguard && (target.safeguardRemaining ?? 0) > 0) {
        out = Math.max(1, Math.round(out * (1 - exports.SAFEGUARD_DAMAGE_REDUCTION)));
        const sgCharge = (target.safeguardCharge ?? 1) - safeguardCost; // đòn này vẫn được giảm, rồi mới tính vỡ khiên
        if (sgCharge <= 1e-6) {
            target.safeguardRemaining = undefined;
            target.safeguardCharge = undefined;
        }
        else {
            target.safeguardCharge = sgCharge;
        }
    }
    if (out > 0)
        (0, passives_1.onHitTakenPassive)(target);
    return out;
}
/** Mỗi 1 đơn vị tốc chạy cộng thêm bấy nhiêu tỷ lệ né (moveSpeed 40 -> 10%, 49 -> 12%, 100 -> 25%). */
exports.DODGE_PER_MOVE_SPEED = 0.0025;
/** Trần tỷ lệ né tổng cộng (tránh tướng nhanh + dodge cộng thêm thành bất tử). */
exports.DODGE_MAX = 0.5;
/**
 * Tỷ lệ né đòn thực của `target` = (dodge cộng thêm + moveSpeed * DODGE_PER_MOVE_SPEED), kẹp trong [0, DODGE_MAX].
 * Tốc chạy càng cao thì né càng nhiều (tuyến tính, có trần).
 */
function dodgeChance(target) {
    const raw = target.stats.dodge + target.stats.moveSpeed * exports.DODGE_PER_MOVE_SPEED;
    return Math.max(0, Math.min(exports.DODGE_MAX, raw));
}
/**
 * Thử né một đòn: trả true = đòn trượt (người gọi bỏ qua sát thương/hurt/hút máu nhưng vẫn tốn hồi đòn).
 * Không né được khi đang bị choáng hoặc đóng băng thời gian. Chỉ gọi `random` (rng seed của sim) khi thật sự có cơ hội né, nên replay vẫn tất định.
 * Gọi TRƯỚC `blockedByProtect` để đòn bị né không tốn điểm khiên.
 */
function tryDodge(target, random, nowSec) {
    const frozen = !!target.isTimeFrozen || (target.timeFrozenUntil !== undefined && nowSec < target.timeFrozenUntil);
    const stunned = !!target.effects?.some((ef) => ef.type === 'stun' && ef.duration > 0);
    if (frozen || stunned)
        return false;
    const chance = dodgeChance(target);
    return chance > 0 && random() < chance;
}
/** Khoảng tối thiểu (giây) giữa hai lần hiện chữ "Né!" trên cùng một quân (Muda 0.08s/nhịp sẽ không spam chữ). */
const DODGE_FX_MIN_GAP = 0.4;
/**
 * Né một đòn (mọi đòn/chiêu gây sát thương gọi hàm này thay vì gọi thẳng `tryDodge`): dùng rng né riêng của sim
 * và khi né được thì phát sự kiện `dodge` (chữ nổi "Né!" + vòng sáng ở chỗ quân né). Trả true = đòn trượt.
 */
function dodgeAttack(host, target, nowSec) {
    if (!tryDodge(target, () => host.dodgeRandom(), nowSec))
        return false;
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
function cutSkillVfx(host, caster, skillId, nowSec) {
    for (let i = host.castEvents.length - 1; i >= 0; i--) {
        const ev = host.castEvents[i];
        if (ev.casterId === caster.id && ev.skillId === skillId) {
            if (ev.endedAt === undefined)
                ev.endedAt = nowSec;
            return;
        }
    }
}
/**
 * Protect theo số đòn. Nếu `target` đang có khiên: trừ `cost` điểm (đòn thường 1, chiêu 3), và trả true = đòn bị chặn
 * (phải bỏ qua sát thương + khống chế + hất văng của đòn đó). Hết điểm thì vỡ khiên ngay (protectUntil = now -> VFX khiên tắt). Không khiên: trả false.
 */
function blockedByProtect(target, nowSec, cost) {
    if (!target.protectUntil || nowSec >= target.protectUntil)
        return false;
    const left = (target.protectCharges ?? constants_1.PROTECT_CHARGES) - cost;
    target.protectCharges = Math.max(0, left);
    if (left <= 0)
        target.protectUntil = nowSec;
    return true;
}
/**
 * Đối thủ đang miễn 100% sát thương ngay lúc này: gồng Mega (`mitigate` trả 0) hoặc khiên Protect còn hiệu lực (`blockedByProtect` chặn).
 * Dùng cùng điều kiện với hai hàm đó để AI chọn mục tiêu không đánh vào người mà đòn chắc chắn vô hiệu.
 */
function isImmune(e, nowSec) {
    return !!e.megaTransformingUntil || (!!e.protectUntil && nowSec < e.protectUntil);
}
/** Đang trong thời gian buff Long Vũ (Dragon Dance) chưa. Dùng để nhân công vật lý / tốc độ. */
function isDragonDanceActive(u, nowSec) {
    return !!u.dragonDanceUntil && nowSec < u.dragonDanceUntil;
}
/** Đang trong thời gian cường hóa Sacred Sword (Keldeo) chưa. */
exports.SACRED_SWORD_ATK_MULT = 1.3;
exports.SACRED_SWORD_ASPD_MULT = 1.2;
function isSacredSwordActive(u, nowSec) {
    return !!u.sacredSwordUntil && nowSec < u.sacredSwordUntil;
}
