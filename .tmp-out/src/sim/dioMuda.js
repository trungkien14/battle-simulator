"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.endDioMuda = endDioMuda;
exports.updateDioMuda = updateDioMuda;
const bush_1 = require("./bush");
const combat_1 = require("./combat");
const constants_1 = require("./constants");
const passives_1 = require("./passives");
/** Bộ đếm toàn cục để tạo time offset duy nhất cho mỗi muda_hit event, tránh duplicate React key */
let _mudaHitSeq = 0;
/** Thời gian 1 đợt đấm Muda (giây). Khớp 1.35 trong basicAttack.ts, sprites.ts, castLifetime.ts. */
const MUDA_DURATION = 1.35;
/** Tầm với của Muda tới `e` (tâm-tâm): CÙNG công thức với tầm đánh thường trong sim.step nên "đủ tầm đánh" luôn = "đấm trúng". */
const reachOf = (u, e) => u.stats.attackRange + (u.size + e.size) / 2;
/** Mục tiêu cho Muda: giữ mục tiêu cũ nếu còn sống, nhìn thấy và trong tầm, không thì chọn địch gần nhất nhìn thấy trong tầm; không ai trong tầm -> null. */
function pickBarrageTarget(sim, u, nowSec) {
    const cur = u.targetId ? sim.units.find((t) => t.id === u.targetId && t.alive && t.team !== u.team) : null;
    if (cur && (0, bush_1.canSee)(u, cur, nowSec) && Math.hypot(cur.x - u.x, cur.y - u.y) <= reachOf(u, cur))
        return cur;
    let best = null;
    let bestD = Infinity;
    for (const e of sim.units) {
        if (!e.alive || e.team === u.team || !(0, bush_1.canSee)(u, e, nowSec))
            continue;
        const d = Math.hypot(e.x - u.x, e.y - u.y);
        if (d <= reachOf(u, e) && d < bestD) {
            best = e;
            bestD = d;
        }
    }
    return best;
}
/**
 * Kết thúc Muda NGAY (địch ra khỏi tầm / Dio tung chiêu khác): xoá cờ, cho đánh lại tức thì khi đủ tầm,
 * và cắt ngắn sự kiện VFX Stand The World để hiệu ứng tắt cùng lúc (không chạy nốt phần còn lại của 1.35s).
 */
function endDioMuda(sim, u, nowSec) {
    u.mudaBarrageUntil = undefined;
    u.cd = 0;
    for (const c of sim.castEvents) {
        if (c.casterId === u.id && c.skillId === 'muda_barrage' && nowSec - c.time < (c.chargeDuration ?? MUDA_DURATION)) {
            c.chargeDuration = Math.max(0, nowSec - c.time);
        }
    }
}
/**
 * Đòn đánh thường Muda Muda của Dio:
 * - Dio đứng tư thế chỉ tay về phía mục tiêu. The World hiện ra liên tục tung nắm đấm.
 * - Mỗi đợt 1.35 giây; hết đợt mà còn địch trong tầm thì nối đợt mới ngay (đánh liên tục, không nghỉ).
 * - Mỗi tick kiểm tra tầm: mục tiêu ra khỏi tầm mà không còn địch nào khác trong tầm thì DỪNG NGAY để Dio quay lại luồng
 *   di chuyển/Dash như các tướng cận chiến khác (không đứng đấm vào khoảng không).
 * - Hitbox: hình chữ nhật xoay theo hướng tới mục tiêu, dài bằng tầm với (reachOf), rộng 1.5 lần kích thước Dio.
 * - Gây sát thương nhỏ mỗi 0.08 giây và phát hiệu ứng va chạm tia sáng trắng-vàng hình ngôi sao + chữ MUDA.
 */
function updateDioMuda(sim, u, nowSec) {
    if (u.defId !== 'dio' || !u.mudaBarrageUntil)
        return;
    // Kiểm tra tầm mỗi tick: không còn địch nhìn thấy trong tầm -> dừng ngay
    const target = pickBarrageTarget(sim, u, nowSec);
    if (!target) {
        endDioMuda(sim, u, nowSec);
        return;
    }
    u.targetId = target.id;
    u.revealUntil = Math.max(u.revealUntil ?? 0, nowSec + bush_1.BUSH_REVEAL_SEC);
    // Hết 1 đợt đấm mà vẫn còn địch trong tầm: nối đợt mới ngay tại tick này
    if (nowSec >= u.mudaBarrageUntil) {
        u.mudaBarrageUntil = nowSec + MUDA_DURATION;
        u.cd = Math.max(u.cd, MUDA_DURATION);
    }
    const targetX = target.x;
    const targetY = target.y;
    // Đảm bảo sự kiện triệu hồi Stand The World (muda_barrage) luôn hoạt động và bám sát trước mặt kẻ địch.
    // Chỉ tái dùng sự kiện còn sống; hết hạn (nối đợt mới) thì tạo sự kiện mới để VFX không bị cắt.
    let barrageCast = undefined;
    for (let i = sim.castEvents.length - 1; i >= 0; i--) {
        const c = sim.castEvents[i];
        if (c.casterId === u.id && c.skillId === 'muda_barrage') {
            if (nowSec - c.time < (c.chargeDuration ?? MUDA_DURATION) - 1e-6)
                barrageCast = c;
            break;
        }
    }
    if (!barrageCast) {
        barrageCast = {
            casterId: u.id,
            skillId: 'muda_barrage',
            skillName: 'MUDA!',
            x1: u.x,
            y1: u.y,
            x2: targetX,
            y2: targetY,
            time: nowSec,
            radius: 36,
            chargeDuration: Math.max(0.2, u.mudaBarrageUntil - nowSec),
        };
        sim.castEvents.push(barrageCast);
    }
    else {
        barrageCast.x1 = u.x;
        barrageCast.y1 = u.y;
        barrageCast.x2 = targetX;
        barrageCast.y2 = targetY;
    }
    // Đang trong đòn đấm Muda: đứng yên thi triển
    if (nowSec < (u.mudaNextHit ?? 0))
        return;
    u.mudaNextHit = nowSec + 0.08; // nhịp gây sát thương mỗi 0.08 giây
    // Hướng đấm = vector đơn vị từ Dio tới mục tiêu (trước đây chỉ xét trục ngang nên địch lệch dọc là đấm hụt)
    const tdx = targetX - u.x;
    const tdy = targetY - u.y;
    const tlen = Math.hypot(tdx, tdy) || 1;
    const dirX = tdx / tlen;
    const dirY = tdy / tlen;
    const boxWidth = u.size * 1.5;
    let hitAny = false;
    // Đòn Muda Muda chỉ tấn công ĐƠN MỤC TIÊU lên đối thủ được chọn (target)
    if (target.alive && target.team !== u.team && Math.hypot(target.x - u.x, target.y - u.y) <= reachOf(u, target)) {
        // Mỗi nhịp đấm được thử né riêng: nhịp trượt không trừ khiên, không sát thương, không hút máu, không ra ngôi sao MUDA
        if (!(0, combat_1.dodgeAttack)(sim, target, nowSec) && !(0, combat_1.blockedByProtect)(target, nowSec, constants_1.PROTECT_BASIC_COST)) {
            const effectiveArmor = Math.max(0, target.stats.armor * (1 - Math.min(1, u.stats.armorPierce)));
            const rawDmg = Math.max(1, Math.round((u.stats.physicalAttack * 0.28) - (effectiveArmor * 0.12)));
            const finalDmg = (0, combat_1.mitigate)(target, (0, passives_1.boostOutgoing)(u, rawDmg), false, combat_1.SAFEGUARD_DIO_BASIC_HIT_COST);
            const dealt = Math.min(finalDmg, Math.max(0, target.hp)); // máu địch thực sự mất (không tính overkill)
            target.hp -= finalDmg;
            (0, passives_1.vampirismHeal)(u, dealt); // passive Vampirism (Dio)
            target.hurtUntil = nowSec + 0.15;
            sim.hitOccurred = true;
            hitAny = true;
            if (target.hp <= 0) {
                sim.killUnit(target, nowSec);
            }
            // Phát sự kiện va chạm ngôi sao vàng + chữ MUDA lên mục tiêu đơn
            sim.castEvents.push({
                casterId: u.id,
                skillId: 'muda_hit',
                skillName: 'MUDA!',
                x1: u.x,
                y1: u.y,
                x2: target.x + (Math.random() - 0.5) * 10,
                y2: target.y + (Math.random() - 0.5) * 10,
                time: nowSec + (++_mudaHitSeq) * 0.0001,
                radius: 14,
            });
        }
    }
    if (hitAny && u.maxMana > 0) {
        u.mana = Math.min(u.maxMana, u.mana + 1.2);
    }
}
