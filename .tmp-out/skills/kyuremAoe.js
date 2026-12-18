"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyKyuremAoe = applyKyuremAoe;
const combat_1 = require("../combat");
const constants_1 = require("../constants");
const passives_1 = require("../passives");
/** Sát thương cộng thêm cố định cho MỖI chiêu của Black Kyurem (cộng vào tổng vật lý + phép, sau giáp/kháng phép, trước `mitigate`). Chỉnh cân bằng = sửa hằng số này. */
const KYUREM_SKILL_FLAT_BONUS = 3;
/**
 * Áp sát thương AOE lai (vật lý + phép) và xác suất đóng băng/tê liệt cho bộ chiêu Black Kyurem.
 * Trả true nếu có ít nhất 1 mục tiêu không né được đòn.
 */
function applyKyuremAoe(host, caster, targets, multiplier, stunChance, stunDur, nowSec) {
    let anyNotDodged = false;
    for (const tgt of targets) {
        if ((0, combat_1.dodgeAttack)(host, tgt, nowSec))
            continue;
        anyNotDodged = true;
        if ((0, combat_1.blockedByProtect)(tgt, nowSec, constants_1.PROTECT_SKILL_COST))
            continue;
        const effArmor = Math.max(0, tgt.stats.armor * (1 - Math.min(1, caster.stats.armorPierce)));
        const effMDef = Math.max(0, tgt.stats.magicDefense * (1 - Math.min(1, caster.stats.magicPierce)));
        const phys = caster.stats.physicalAttack * multiplier * 0.4;
        const magic = caster.stats.magicAttack * multiplier * 0.8;
        const raw = Math.max(1, Math.round((phys - effArmor) + (magic - effMDef) + KYUREM_SKILL_FLAT_BONUS));
        const dmg = (0, combat_1.mitigate)(tgt, (0, passives_1.boostOutgoing)(caster, raw));
        tgt.hp -= dmg;
        tgt.hurtUntil = nowSec + 0.25;
        host.hitOccurred = true;
        if (stunChance > 0 && host.random() < stunChance) {
            (0, combat_1.applyDebuff)(tgt, 'stun', stunDur);
        }
        if (tgt.hp <= 0)
            host.killUnit(tgt, nowSec);
    }
    return anyNotDodged;
}
