"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AVENGER_CDR_PER_STACK = exports.LEVEL_ATK_SPEED_PER_STACK = exports.LEVEL_DMG_PER_STACK = exports.CAPTAIN_AVENGER_DURATION = exports.CAPTAIN_AVENGER_SPEED_BONUS = exports.BOUNTY_MANA = exports.BOUNTY_HEAL_FRAC = exports.BOUNTY_RADIUS = exports.AVENGER_MAX_RECIPIENTS = exports.VETERAN_HEAL_FRAC = exports.VETERAN_DMG_HP_MULT = exports.MAX_BATTLE_LEVEL = exports.ENABLE_BATTLE_LEVEL = void 0;
exports.resetBattleLevel = resetBattleLevel;
exports.levelDamageMult = levelDamageMult;
exports.levelAtkSpeedMult = levelAtkSpeedMult;
exports.levelRegenMult = levelRegenMult;
exports.avengerMoveMult = avengerMoveMult;
exports.tryVeteranLevelUp = tryVeteranLevelUp;
exports.onUnitDeathEscalation = onUnitDeathEscalation;
/**
 * Hệ thống Cấp độ trong trận (Lv1 -> Lv2 -> Lv3) kết hợp 2 đường đối trọng:
 *  - Chiến công (Veteran): hạ 1 địch hoặc gây sát thương >= 1.5x maxHp -> +1 cấp (tối đa 1 lần từ đường này), gắn ấn Truy nã (Bounty); không hồi máu để tránh snowball.
 *  - Di sản (Avenger): mỗi đồng đội tử trận -> tối đa AVENGER_MAX_RECIPIENTS (2) đồng đội cùng team gần nhất còn sống +1 cấp; nếu Đội trưởng chết -> +15% tốc chạy 4s.
 * Thuần hàm, không rng, không import Sim -> replay tất định 100%, không sửa u.stats nên không xung đột Mega/SlowStart/restartBattle.
 */
exports.ENABLE_BATTLE_LEVEL = true;
exports.MAX_BATTLE_LEVEL = 3;
exports.VETERAN_DMG_HP_MULT = 1.5;
exports.VETERAN_HEAL_FRAC = 0;
exports.AVENGER_MAX_RECIPIENTS = 2;
exports.BOUNTY_RADIUS = 120;
exports.BOUNTY_HEAL_FRAC = 0.15;
exports.BOUNTY_MANA = 20;
exports.CAPTAIN_AVENGER_SPEED_BONUS = 0.15;
exports.CAPTAIN_AVENGER_DURATION = 4;
exports.LEVEL_DMG_PER_STACK = 0.16; // Lv2: x1.16, Lv3: x1.32
exports.LEVEL_ATK_SPEED_PER_STACK = 0.12; // Lv2: x1.12, Lv3: x1.24
exports.AVENGER_CDR_PER_STACK = 0.1; // +10% tốc hồi chiêu mỗi tầng Di sản
function resetBattleLevel(u) {
    u.battleLevel = undefined;
    u.avengerLevels = undefined;
    u.veteranUsed = undefined;
    u.bounty = undefined;
    u.avengerSpeedUntil = undefined;
}
function levelDamageMult(u) {
    const lv = u.battleLevel ?? 1;
    return lv > 1 ? 1 + (lv - 1) * exports.LEVEL_DMG_PER_STACK : 1;
}
function levelAtkSpeedMult(u) {
    const lv = u.battleLevel ?? 1;
    return lv > 1 ? 1 + (lv - 1) * exports.LEVEL_ATK_SPEED_PER_STACK : 1;
}
function levelRegenMult(u) {
    const av = u.avengerLevels ?? 0;
    return av > 0 ? 1 + av * exports.AVENGER_CDR_PER_STACK : 1;
}
function avengerMoveMult(u, nowSec) {
    return u.avengerSpeedUntil !== undefined && nowSec < u.avengerSpeedUntil ? 1 + exports.CAPTAIN_AVENGER_SPEED_BONUS : 1;
}
function promoteUnit(u) {
    const cur = u.battleLevel ?? 1;
    if (cur >= exports.MAX_BATTLE_LEVEL)
        return false;
    u.battleLevel = (cur + 1);
    return true;
}
/** Kiểm tra thăng cấp Chiến công khi gây đủ sát thương hoặc vừa hạ gục địch. */
function tryVeteranLevelUp(u, gotKill = false) {
    if (!exports.ENABLE_BATTLE_LEVEL || !u.alive || u.veteranUsed)
        return;
    const dmgDone = u.damageDealt ?? 0;
    if (!gotKill && dmgDone < u.maxHp * exports.VETERAN_DMG_HP_MULT)
        return;
    u.veteranUsed = true;
    u.bounty = true;
    promoteUnit(u);
    if (exports.VETERAN_HEAL_FRAC > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + Math.max(1, Math.round(u.maxHp * exports.VETERAN_HEAL_FRAC)));
    }
}
/** Xử lý khi `victim` tử trận: (1) phát Bounty nếu có Truy nã; (2) cộng Di sản cho đồng đội cùng defId. */
function onUnitDeathEscalation(victim, killer, units, nowSec) {
    if (!exports.ENABLE_BATTLE_LEVEL)
        return;
    // 1. Truy nã (Bounty): thưởng cho kẻ kết liễu & đồng đội gần
    if (victim.bounty && killer && killer.alive && killer.team !== victim.team) {
        const rSq = exports.BOUNTY_RADIUS * exports.BOUNTY_RADIUS;
        for (const ally of units) {
            if (!ally.alive || ally.team !== killer.team)
                continue;
            const dx = ally.x - killer.x;
            const dy = ally.y - killer.y;
            if (dx * dx + dy * dy <= rSq) {
                if (ally.hp < ally.maxHp) {
                    ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(1, Math.round(ally.maxHp * exports.BOUNTY_HEAL_FRAC)));
                }
                if (ally.maxMana > 0) {
                    ally.mana = Math.min(ally.maxMana, ally.mana + exports.BOUNTY_MANA);
                }
            }
        }
    }
    // 2. Di sản đồng đội (Avenger): tối đa AVENGER_MAX_RECIPIENTS đồng đội cùng team gần vị trí tử trận nhất còn sống nhận +1 cấp
    const isCaptain = victim.squadRole === 'captain';
    const candidates = [];
    for (const ally of units) {
        if (!ally.alive || ally.id === victim.id || ally.team !== victim.team)
            continue;
        const dx = ally.x - victim.x;
        const dy = ally.y - victim.y;
        candidates.push({ ally, d2: dx * dx + dy * dy });
    }
    candidates.sort((a, b) => a.d2 - b.d2 || a.ally.id - b.ally.id);
    const limit = Math.min(exports.AVENGER_MAX_RECIPIENTS, candidates.length);
    for (let i = 0; i < limit; i++) {
        const { ally } = candidates[i];
        ally.avengerLevels = Math.min(exports.MAX_BATTLE_LEVEL - 1, (ally.avengerLevels ?? 0) + 1);
        promoteUnit(ally);
        if (isCaptain) {
            ally.avengerSpeedUntil = nowSec + exports.CAPTAIN_AVENGER_DURATION;
        }
    }
}
