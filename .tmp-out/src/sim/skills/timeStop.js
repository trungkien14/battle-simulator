"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.timeStop = exports.TIME_STOP_FREEZE_SEC = void 0;
exports.freezeEnemiesInDome = freezeEnemiesInDome;
const skillTypes_1 = require("./skillTypes");
/** 1 ô (tile) = 20px thế giới (cùng quy ước với range `7 * 20` của Aeroblast). */
const TILE = 20;
/** Bán kính Time Stop bị thu nhỏ 2 ô so với công thức gốc `size * 4.8` (Dio size 30: 144 -> 104px). */
const RADIUS_REDUCTION_TILES = 2;
/** Thời gian (giây) kẻ địch trong vòng bị đóng băng. Dùng chung cho Time Stop và Road Roller. */
exports.TIME_STOP_FREEZE_SEC = 1.5;
/**
 * Đóng băng kẻ địch (khác đội `caster`) đang nằm trong vòng (x,y,r) TẠI THỜI ĐIỂM GỌI: ghi mốc `timeFrozenUntil` lên từng unit nên
 * về sau trạng thái không phụ thuộc vị trí, không bị chiêu Time Stop khác ghi đè rút ngắn (chỉ kéo dài, không bao giờ rút).
 * `centerId` (tùy chọn) bị giữ tới `centerUntil` thay vì `nowSec + TIME_STOP_FREEZE_SEC`.
 */
function freezeEnemiesInDome(host, caster, x, y, r, nowSec, centerId, centerUntil) {
    for (const u of host.units) {
        if (!u.alive || u.team === caster.team)
            continue;
        if (Math.hypot(u.x - x, u.y - y) > r && u.id !== centerId)
            continue;
        const until = u.id === centerId && centerUntil !== undefined ? centerUntil : nowSec + exports.TIME_STOP_FREEZE_SEC;
        u.timeFrozenUntil = Math.max(u.timeFrozenUntil ?? 0, until);
        u.isTimeFrozen = true;
    }
}
/**
 * Time Stop (The World) của Dio:
 * - Dio giơ tay, kích hoạt vòng tròn vàng bán kính `size * 4.8 - 2 ô` (Dio size 30 -> 104px).
 * - CHỈ kẻ địch trong vòng bị đóng băng TIME_STOP_FREEZE_SEC (1.5s): tạm dừng animation, không di chuyển/đánh/hồi chiêu.
 * - Đồng đội và Dio hoạt động bình thường (sim.step chỉ đóng băng unit khác đội với người tung chiêu).
 * - KHÔNG THỂ NÉ: chiêu không gọi `dodgeAttack`, và đóng băng còn chặn luôn việc né đòn của người bị đóng băng (xem `tryDodge` trong combat.ts).
 */
exports.timeStop = {
    id: 'time_stop',
    tryCast(host, caster, sk, nowSec) {
        const enemy = host.nearestEnemy(caster);
        if (!enemy)
            return false;
        const dx = enemy.x - caster.x;
        const dy = enemy.y - caster.y;
        const dist = Math.hypot(dx, dy);
        if (dist > sk.range)
            return false;
        (0, skillTypes_1.spendSkillCost)(caster, sk);
        // Kích hoạt trạng thái Time Stop trong Sim
        const radius = Math.max(TILE, Math.round(caster.size * 4.8) - RADIUS_REDUCTION_TILES * TILE);
        const end = nowSec + exports.TIME_STOP_FREEZE_SEC;
        host.timeStop = {
            casterId: caster.id,
            team: caster.team,
            x: caster.x,
            y: caster.y,
            r: radius,
            until: end,
            freezeUntil: end,
        };
        freezeEnemiesInDome(host, caster, caster.x, caster.y, radius, nowSec);
        host.castEvents.push({
            casterId: caster.id,
            skillId: 'time_stop',
            skillName: 'Time Stop!',
            x1: caster.x,
            y1: caster.y,
            x2: caster.x,
            y2: caster.y,
            radius,
            time: nowSec,
            chargeDuration: exports.TIME_STOP_FREEZE_SEC,
        });
        return true;
    },
};
