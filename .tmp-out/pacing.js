"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UNDERDOG_MAX_DMG_BONUS = exports.UNDERDOG_MAX_REGEN_BONUS = exports.UNDERDOG_MAX_SPEED_BONUS = exports.UNDERDOG_MAX_DEFICIT = exports.UNDERDOG_MIN_DEFICIT = exports.ENABLE_UNDERDOG_PACE = exports.PACE_P3_DAMAGE_MAX_BONUS = exports.PACE_P3_DAMAGE_PER_SEC = exports.PACE_P2_REGEN_BONUS = exports.PACE_P2_SPEED_BONUS = exports.PACE_PHASE2_END_SEC = exports.PACE_PHASE3_START = exports.PACE_PHASE2_START = exports.ENABLE_BATTLE_PACING = void 0;
exports.underdogBonus = underdogBonus;
exports.paceAt = paceAt;
/**
 * Nhịp trận 3 hồi (B28 Bước 3, chống snowball/hòa kéo dài). THUẦN HÀM của `nowSec` (giây sim): không rng, không trạng thái,
 * nên replay vẫn tất định và đổi chuỗi seed = KHÔNG. Chỉ Sim.step đọc; không import class Sim.
 *  - Hồi 1 (< PACE_PHASE2_START): bình thường.
 *  - Hồi 2 (PACE_PHASE2_START..PACE_PHASE3_START): +20% tốc đánh và tốc chạy; +25% tốc hồi mana và hồi chiêu (toàn sân, cả hai đội).
 *  - Hồi 3 (>= PACE_PHASE3_START): bỏ buff hồi 2; sát thương gây ra +2%/giây kể từ mốc hồi 3, trần +80% (áp qua `boostOutgoing`, xem `Unit.paceDmg`).
 * Muốn giữ buff hồi 2 sang hồi 3: đặt PACE_PHASE2_END_SEC = Infinity. Chỉnh cân bằng = sửa hằng số bên dưới. ENABLE_BATTLE_PACING = false: tắt hẳn.
 */
exports.ENABLE_BATTLE_PACING = true;
exports.PACE_PHASE2_START = 30; // đồng bộ với METEOR_START_SEC (30s)
exports.PACE_PHASE3_START = 55;
/** Buff hồi 2 hết ở mốc này (mặc định = đầu hồi 3). */
exports.PACE_PHASE2_END_SEC = exports.PACE_PHASE3_START;
exports.PACE_P2_SPEED_BONUS = 0.2;
exports.PACE_P2_REGEN_BONUS = 0; // Tắt tăng hồi mana/chiêu toàn sân ở Hồi 2 để tránh bên đông quân xả hồi máu/khiên hồi đầy máu
exports.PACE_P3_DAMAGE_PER_SEC = 0.02;
exports.PACE_P3_DAMAGE_MAX_BONUS = 0.8;
/** Bù yếu thế (Underdog): kích hoạt khi tổng máu đội mình thấp hơn đối phương >= MIN_DEFICIT, tăng tuyến tính tới trần ở MAX_DEFICIT. */
exports.ENABLE_UNDERDOG_PACE = true;
exports.UNDERDOG_MIN_DEFICIT = 0.2;
exports.UNDERDOG_MAX_DEFICIT = 0.55;
exports.UNDERDOG_MAX_SPEED_BONUS = 0.18;
exports.UNDERDOG_MAX_REGEN_BONUS = 0.2;
exports.UNDERDOG_MAX_DMG_BONUS = 0.15;
const NO_UNDERDOG = { speed: 1, regen: 1, damage: 1 };
/** Hệ số bù cho đội đang thua thiệt tổng máu; thuần hàm, không rng. */
function underdogBonus(myTotalHp, enemyTotalHp) {
    if (!exports.ENABLE_UNDERDOG_PACE || myTotalHp <= 0 || enemyTotalHp <= 0)
        return NO_UNDERDOG;
    const deficit = 1 - myTotalHp / enemyTotalHp;
    if (deficit < exports.UNDERDOG_MIN_DEFICIT)
        return NO_UNDERDOG;
    const t = Math.min(1, (deficit - exports.UNDERDOG_MIN_DEFICIT) / (exports.UNDERDOG_MAX_DEFICIT - exports.UNDERDOG_MIN_DEFICIT));
    return {
        speed: 1 + t * exports.UNDERDOG_MAX_SPEED_BONUS,
        regen: 1 + t * exports.UNDERDOG_MAX_REGEN_BONUS,
        damage: 1 + t * exports.UNDERDOG_MAX_DMG_BONUS,
    };
}
/** Hằng dùng chung (không cấp phát mỗi tick); người gọi KHÔNG được sửa. */
const NEUTRAL = { phase: 1, speed: 1, regen: 1, damage: 1 };
const PHASE2 = { phase: 2, speed: 1 + exports.PACE_P2_SPEED_BONUS, regen: 1 + exports.PACE_P2_REGEN_BONUS, damage: 1 };
function paceAt(nowSec) {
    if (!exports.ENABLE_BATTLE_PACING || nowSec < exports.PACE_PHASE2_START)
        return NEUTRAL;
    const buffed = nowSec < exports.PACE_PHASE2_END_SEC;
    if (nowSec < exports.PACE_PHASE3_START)
        return PHASE2;
    const damage = 1 + Math.min(exports.PACE_P3_DAMAGE_MAX_BONUS, (nowSec - exports.PACE_PHASE3_START) * exports.PACE_P3_DAMAGE_PER_SEC);
    if (buffed)
        return { phase: 3, speed: PHASE2.speed, regen: PHASE2.regen, damage }; // chỉ tới khi PACE_PHASE2_END_SEC > PACE_PHASE3_START
    return { phase: 3, speed: 1, regen: 1, damage };
}
