"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.flushStats = flushStats;
exports.summarizeTeam = summarizeTeam;
/**
 * Dồn mọi thay đổi máu kể từ lần flush trước vào bộ đếm, ghi công cho `actor`, rồi đặt lại mốc `statHp`.
 * Sát thương được chặn ở phần máu còn lại (không tính overkill). Đồng đội/chính mình trừ máu (hồi sinh, phản đòn) chỉ tính `damageTaken`, không tính `damageDealt`.
 * Chi phí O(số quân) mỗi lần gọi.
 */
function flushStats(units, actor, auraHealer) {
    for (let i = 0; i < units.length; i++) {
        const u = units[i];
        const prev = u.statHp;
        if (prev === undefined)
            continue;
        const cur = u.hp > 0 ? u.hp : 0;
        if (cur === prev)
            continue;
        u.statHp = cur;
        if (cur < prev) {
            const lost = prev - cur;
            u.damageTaken = (u.damageTaken ?? 0) + lost;
            if (actor && actor.team !== u.team)
                actor.damageDealt = (actor.damageDealt ?? 0) + lost;
        }
        else {
            const healer = actor ?? auraHealer?.(u);
            if (healer)
                healer.healingDone = (healer.healingDone ?? 0) + (cur - prev);
        }
    }
}
/** Gom số liệu của một đội từ danh sách quân đã đặt (kể cả quân đã chết); sắp xếp theo sát thương gây ra giảm dần, rồi theo máu hồi. */
function summarizeTeam(roster, team) {
    const members = roster.filter((u) => u.team === team);
    let totalDealt = 0;
    let totalTaken = 0;
    let totalHealed = 0;
    for (const u of members) {
        totalDealt += u.damageDealt ?? 0;
        totalTaken += u.damageTaken ?? 0;
        totalHealed += u.healingDone ?? 0;
    }
    const share = (v, total) => (total > 0 ? v / total : 0);
    const rows = members.map((unit) => {
        const dealt = unit.damageDealt ?? 0;
        const taken = unit.damageTaken ?? 0;
        const healed = unit.healingDone ?? 0;
        return { unit, dealt, taken, healed, dealtShare: share(dealt, totalDealt), takenShare: share(taken, totalTaken), healedShare: share(healed, totalHealed) };
    });
    rows.sort((a, b) => b.dealt - a.dealt || b.healed - a.healed || a.unit.id - b.unit.id);
    return { team, rows, totalDealt, totalTaken, totalHealed };
}
