"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PASSIVE_BY_DEF = void 0;
exports.damageTakenAfterPassive = damageTakenAfterPassive;
exports.boostOutgoing = boostOutgoing;
exports.onCrit = onCrit;
exports.vampirismHeal = vampirismHeal;
exports.tryRebirth = tryRebirth;
exports.onHitTakenPassive = onHitTakenPassive;
exports.justiceHeartPhysicalMult = justiceHeartPhysicalMult;
exports.updatePassive = updatePassive;
exports.computeAuraSlow = computeAuraSlow;
exports.applyLunarAura = applyLunarAura;
/**
 * Passive (nội tại) theo defId, cùng kiểu với MEGA_BOOSTS: tướng không có trong bảng thì không có passive.
 * Chỉ ĐỌC/GHI chỉ số + cờ trạng thái trên Unit, không dùng rng, không import class Sim -> replay vẫn tất định.
 * Điểm móc: damageTakenAfterPassive (gọi trong `mitigate`), boostOutgoing (bọc sát thương gây ra), onCrit (đòn thường chí mạng),
 * tryRebirth (gọi trong `Sim.killUnit`), updatePassive (mỗi tick). Cờ trạng thái nằm ở Unit và được reset trong `Sim.restartBattle`.
 */
exports.PASSIVE_BY_DEF = {
    lugia: { id: 'multiscale', name: 'Multiscale', desc: 'Mỗi 2% máu đã mất = miễn 1% sát thương nhận vào (tối đa 50%).' },
    hooh: { id: 'resurrect', name: 'Resurrect', desc: '1 lần/trận: đòn chí tử -> sống lại với 30% máu.' },
    charizard: { id: 'blaze', name: 'Blaze', desc: 'Sát thương gây ra +1% mỗi 1% máu đã mất (tối đa +30%).' },
    rayquaza: { id: 'delta_stream', name: 'Delta Stream', desc: 'Mỗi đòn đánh thường chí mạng giảm 0.5s hồi mọi chiêu.' },
    regigigas: { id: 'slow_start', name: 'Slow Start', desc: '8s đầu: tốc đánh và tốc chạy -35%; sau đó +25% công vật lý và tốc đánh.' },
    dio: { id: 'vampirism', name: 'Vampirism', desc: 'Hồi ~16.15% sát thương thực gây ra bằng Muda (chỉ còn 40% mức hồi khi máu trên 80%).' },
    black_kyurem: { id: 'chilling_aura', name: 'Chilling Aura', desc: 'Làm chậm 30% tốc đánh và tốc chạy của kẻ địch trong vòng 3 tiles (60px).' },
    cresselia: { id: 'lunar_aura', name: 'Lunar Aura', desc: 'Mỗi giây hồi 0.5% maxHp cho bản thân và 1 đồng đội có % máu thấp nhất trong 90px (không cộng dồn).' },
    keldeo: { id: 'justice_heart', name: 'Justice Heart', desc: 'Mỗi lần chịu sát thương từ một đòn: +4% công vật lý (tối đa 5 tầng = +20%), tự hết sau 6s từ lần bị đánh gần nhất. Không cộng khi né hoặc bị khiên chặn.' },
};
/** Multiscale: cứ MULTISCALE_MISSING_STEP (2%) máu đã mất = MULTISCALE_REDUCTION_STEP (1%) miễn thương, tuyến tính; tối đa 50% khi máu về 0. */
const MULTISCALE_MISSING_STEP = 0.02;
const MULTISCALE_REDUCTION_STEP = 0.01;
const MULTISCALE_PER_MISSING = MULTISCALE_REDUCTION_STEP / MULTISCALE_MISSING_STEP;
/** Tái Sinh: tỷ lệ máu hồi lại khi sống lại. */
const REBIRTH_HP_FRAC = 0.3;
/** Blaze: +1% sát thương mỗi 1% máu mất, trần +30%. */
const BLAZE_CAP = 0.3;
/** Delta Stream: số giây giảm hồi chiêu mỗi đòn chí mạng. */
const DELTA_STREAM_CDR = 0.5;
/** Slow Start: thời gian (giây sim kể từ lúc bắt đầu trận), mức giảm đầu trận, mức tăng sau đó. */
const SLOW_START_SECONDS = 8;
const SLOW_START_PENALTY = 0.35;
const SLOW_START_BONUS = 0.25;
/**
 * Vampirism (Dio): tỷ lệ hồi trên sát thương thực; khi máu > ngưỡng chỉ còn hệ số `HIGH_HP_MULT` của mức hồi (~16.15% -> ~6.46%).
 * 0.15 * 14/13: bù lại phần hồi máu mất đi khi ATK Dio giảm 14 -> 13 (sát thương giảm ~7% nên hồi/đòn giữ nguyên như cũ).
 */
const VAMPIRISM_RATE = 0.15 * (14 / 13);
const VAMPIRISM_HIGH_HP_FRAC = 0.8;
const VAMPIRISM_HIGH_HP_MULT = 0.4;
/** Justice Heart (Keldeo): +4% công vật lý mỗi tầng, tối đa 5 tầng (+20%), hết sau 6s kể từ lần bị đánh gần nhất. */
const JUSTICE_HEART_ATK_PER_STACK = 0.04;
const JUSTICE_HEART_MAX_STACKS = 5;
const JUSTICE_HEART_DURATION = 6;
/** Tỷ lệ máu đã mất (0..1). */
function missingHpFrac(u) {
    return u.maxHp > 0 ? Math.min(1, Math.max(0, 1 - u.hp / u.maxHp)) : 0;
}
/** Sát thương `dmg` mà `target` nhận vào sau passive phòng thủ (Multiscale của Lugia). Sát thương dương luôn còn tối thiểu 1. */
function damageTakenAfterPassive(target, dmg) {
    if (dmg <= 0 || target.defId !== 'lugia')
        return dmg;
    const reduction = missingHpFrac(target) * MULTISCALE_PER_MISSING;
    return Math.max(1, Math.round(dmg * (1 - reduction)));
}
/** Bọc sát thương `attacker` gây ra (trước `mitigate`): Blaze của Charizard, rồi hệ số nhịp trận hồi 3 (`Unit.paceDmg`, pacing.ts; không đặt = 1). */
function boostOutgoing(attacker, dmg) {
    if (dmg <= 0)
        return dmg;
    let out = dmg;
    if (attacker.defId === 'charizard')
        out = Math.max(1, Math.round(out * (1 + Math.min(BLAZE_CAP, missingHpFrac(attacker)))));
    const pace = attacker.paceDmg ?? 1;
    return pace > 1 ? Math.max(1, Math.round(out * pace)) : out;
}
/** Gọi khi đòn đánh thường của `attacker` chí mạng: Delta Stream của Rayquaza giảm hồi mọi chiêu. */
function onCrit(attacker) {
    if (attacker.defId !== 'rayquaza' || !attacker.skillCds)
        return;
    for (const k in attacker.skillCds) {
        attacker.skillCds[k] = Math.max(0, attacker.skillCds[k] - DELTA_STREAM_CDR);
    }
}
/**
 * Vampirism của Dio: hồi máu theo `dealt` = máu địch THỰC SỰ mất (sau Protect/mitigate, đã chặn overkill).
 * Chỉ gọi từ đòn thường/Muda, KHÔNG gọi từ Road Roller/Time Stop. `dealt <= 0` (khiên chặn, Mega miễn) -> không hồi.
 */
function vampirismHeal(attacker, dealt) {
    if (dealt <= 0 || attacker.defId !== 'dio' || !attacker.alive)
        return;
    const mult = attacker.hp > attacker.maxHp * VAMPIRISM_HIGH_HP_FRAC ? VAMPIRISM_HIGH_HP_MULT : 1;
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + dealt * VAMPIRISM_RATE * mult);
}
/** Gọi khi `u` vừa hết máu (hp <= 0). Trả true nếu được sống lại (Tái Sinh của Ho-oh) -> sim KHÔNG đánh dấu chết. */
function tryRebirth(u) {
    if (u.defId !== 'hooh' || u.rebirthUsed || u.hp > 0)
        return false;
    u.rebirthUsed = true;
    u.hp = u.maxHp * REBIRTH_HP_FRAC;
    u.effects = [];
    u.chargingSkill = undefined;
    return true;
}
/** Gọi khi `target` chịu sát thương thực (> 0, đã qua né đòn & khiên Protect): cộng tầng Justice Heart cho Keldeo. */
function onHitTakenPassive(target) {
    if (target.defId !== 'keldeo' || !target.alive)
        return;
    target.justiceHeartStacks = Math.min(JUSTICE_HEART_MAX_STACKS, (target.justiceHeartStacks ?? 0) + 1);
    target.justiceHeartRemaining = JUSTICE_HEART_DURATION;
}
/** Hệ số công vật lý từ nội tại Justice Heart của Keldeo (1..1.2). */
function justiceHeartPhysicalMult(u) {
    if (u.defId !== 'keldeo' || !u.justiceHeartStacks)
        return 1;
    return 1 + u.justiceHeartStacks * JUSTICE_HEART_ATK_PER_STACK;
}
/** Cập nhật passive theo thời gian mỗi tick (Slow Start của Regigigas, Justice Heart của Keldeo). `nowSec` = thời gian sim kể từ lúc bắt đầu trận. */
function updatePassive(u, nowSec, dt = 0) {
    if (u.defId === 'keldeo') {
        if (u.justiceHeartRemaining !== undefined && dt > 0) {
            u.justiceHeartRemaining -= dt;
            if (u.justiceHeartRemaining <= 0) {
                u.justiceHeartRemaining = undefined;
                u.justiceHeartStacks = undefined;
            }
        }
        return;
    }
    if (u.defId !== 'regigigas')
        return;
    const phase = u.slowStartPhase ?? 0;
    if (phase === 0) {
        u.stats.attackSpeed *= 1 - SLOW_START_PENALTY;
        u.stats.moveSpeed *= 1 - SLOW_START_PENALTY;
        u.slowStartPhase = 1;
    }
    else if (phase === 1 && nowSec >= SLOW_START_SECONDS) {
        u.stats.attackSpeed = (u.stats.attackSpeed / (1 - SLOW_START_PENALTY)) * (1 + SLOW_START_BONUS);
        u.stats.moveSpeed /= 1 - SLOW_START_PENALTY;
        u.stats.physicalAttack *= 1 + SLOW_START_BONUS;
        u.slowStartPhase = 2;
    }
}
/** Chilling Aura (Black Kyurem): bán kính 3 tiles (60px) và mức làm chậm tốc đánh + tốc chạy (không cộng dồn). */
const CHILLING_AURA_RADIUS = 60;
const CHILLING_AURA_SLOW = 0.3;
/** Trả mức làm chậm từ aura Black Kyurem địch gần nhất trong vòng 3 tiles (giảm theo tenacity), 0 nếu ngoài tầm. */
function computeAuraSlow(u, allUnits) {
    for (const other of allUnits) {
        if (!other.alive || other.team === u.team || other.defId !== 'black_kyurem')
            continue;
        const dx = other.x - u.x;
        const dy = other.y - u.y;
        const r = CHILLING_AURA_RADIUS + other.size * 0.5;
        if (dx * dx + dy * dy <= r * r) {
            return CHILLING_AURA_SLOW * (1 - Math.min(0.85, u.stats.tenacity));
        }
    }
    return 0;
}
/** Lunar Aura (Cresselia): mỗi giây hồi 0.5% maxHp cho CHÍNH MÌNH và 1 đồng đội có % máu thấp nhất trong bán kính 90px (không tính bản thân), không cộng dồn. */
const LUNAR_AURA_RADIUS = 90;
const LUNAR_AURA_RATE = 0.005;
function applyLunarAura(units, dt) {
    const sources = units.filter((u) => u.alive && u.defId === 'cresselia' && !u.isTimeFrozen);
    if (sources.length === 0)
        return;
    const bestRate = new Map();
    const r2 = LUNAR_AURA_RADIUS * LUNAR_AURA_RADIUS;
    // Nhiều Cresselia: mỗi con tự hồi mình + chọn 1 đồng đội CHƯA có ai hồi (taken gồm mọi Cresselia và đồng đội đã được chọn), xét theo id để tất định.
    sources.sort((a, b) => a.id - b.id);
    const taken = new Set(sources.map((s) => s.id));
    for (const src of sources) {
        let lowest = null;
        let lowestFrac = Infinity;
        for (const ally of units) {
            if (!ally.alive || ally.team !== src.team || taken.has(ally.id))
                continue;
            const dx = ally.x - src.x;
            const dy = ally.y - src.y;
            if (dx * dx + dy * dy <= r2) {
                const frac = ally.maxHp > 0 ? ally.hp / ally.maxHp : 1;
                if (frac < lowestFrac || (frac === lowestFrac && lowest && ally.id < lowest.id)) {
                    lowestFrac = frac;
                    lowest = ally;
                }
            }
        }
        if (lowest)
            taken.add(lowest.id);
        for (const target of lowest ? [src, lowest] : [src]) {
            const prev = bestRate.get(target.id) ?? 0;
            if (LUNAR_AURA_RATE > prev)
                bestRate.set(target.id, LUNAR_AURA_RATE);
        }
    }
    for (const u of units) {
        if (!u.alive || u.hp >= u.maxHp)
            continue;
        const rate = bestRate.get(u.id);
        if (rate)
            u.hp = Math.min(u.maxHp, u.hp + u.maxHp * rate * dt);
    }
}
