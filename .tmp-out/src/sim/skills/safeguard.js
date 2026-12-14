"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.safeguard = void 0;
const skillTypes_1 = require("./skillTypes");
const SAFEGUARD_DURATION = 5;
const SAFEGUARD_ENEMY_SCAN = 280;
/**
 * Safeguard (Cresselia): tạo khiên giảm khống chế 5s cho bản thân và đồng đội trong bán kính `sk.range`
 * khi có địch lại gần và ít nhất một đồng minh trong vùng chưa có khiên.
 */
exports.safeguard = {
    id: 'safeguard',
    tryCast(host, u, sk, nowSec) {
        const scan2 = SAFEGUARD_ENEMY_SCAN * SAFEGUARD_ENEMY_SCAN;
        const enemyNear = host.units.some((e) => e.alive && e.team !== u.team && (e.x - u.x) ** 2 + (e.y - u.y) ** 2 <= scan2);
        if (!enemyNear)
            return false;
        const r2 = sk.range * sk.range;
        const allies = host.units.filter((a) => {
            if (!a.alive || a.team !== u.team)
                return false;
            const dx = a.x - u.x;
            const dy = a.y - u.y;
            return dx * dx + dy * dy <= r2;
        });
        if (!allies.some((a) => (a.safeguardRemaining ?? 0) <= 1.0))
            return false;
        for (const a of allies) {
            a.safeguardRemaining = Math.max(a.safeguardRemaining ?? 0, SAFEGUARD_DURATION);
            a.safeguardCharge = 1; // tung (lại) = nạp đầy độ bền
        }
        (0, skillTypes_1.spendSkillCost)(u, sk);
        host.castEvents.push({
            casterId: u.id,
            skillId: sk.id,
            skillName: sk.name,
            x1: u.x,
            y1: u.y,
            x2: u.x,
            y2: u.y,
            radius: sk.range,
            time: nowSec,
        });
        return true;
    },
};
