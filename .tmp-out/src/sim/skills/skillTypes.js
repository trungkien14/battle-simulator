"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.spendSkillCost = spendSkillCost;
/** Trừ mana của chiêu và đặt hồi chiêu (đã giảm theo cooldownReduction, tối đa 75%). */
function spendSkillCost(u, sk) {
    const cdr = Math.min(0.75, Math.max(0, u.stats.cooldownReduction));
    u.mana = Math.max(0, u.mana - sk.manaCost);
    u.skillCds = u.skillCds || {};
    u.skillCds[sk.id] = sk.cooldown * (1 - cdr);
}
