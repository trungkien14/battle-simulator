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
/**
 * Công thức điểm (thuần hàm, chỉ đọc số liệu, không ảnh hưởng sim): điểm = 100 x trung bình có trọng số của 3 phần trăm đóng góp
 * trong ĐỘI (gây sát thương / chịu sát thương / hồi máu) + thưởng sống sót. Thành phần nào tổng đội = 0 thì bỏ khỏi trung bình
 * (đội không có hồi máu thì không bị chia phần vô nghĩa). Chỉnh cân bằng = sửa 4 hằng số dưới.
 */
const SCORE_W_DEALT = 0.55;
const SCORE_W_TAKEN = 0.2; // chịu đòn thay đồng đội (tank) cũng là đóng góp
const SCORE_W_HEALED = 0.15;
const SCORE_ALIVE_BONUS = 10;
/** Gom số liệu của một đội từ danh sách quân đã đặt (kể cả quân đã chết); sắp xếp theo ĐIỂM giảm dần (rows[0] = MVP). */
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
    const wSum = (totalDealt > 0 ? SCORE_W_DEALT : 0) + (totalTaken > 0 ? SCORE_W_TAKEN : 0) + (totalHealed > 0 ? SCORE_W_HEALED : 0);
    const rows = members.map((unit) => {
        const dealt = unit.damageDealt ?? 0;
        const taken = unit.damageTaken ?? 0;
        const healed = unit.healingDone ?? 0;
        const dealtShare = share(dealt, totalDealt);
        const takenShare = share(taken, totalTaken);
        const healedShare = share(healed, totalHealed);
        const base = wSum > 0 ? (100 * (SCORE_W_DEALT * dealtShare + SCORE_W_TAKEN * takenShare + SCORE_W_HEALED * healedShare)) / wSum : 0;
        const score = Math.round((base + (unit.alive ? SCORE_ALIVE_BONUS : 0)) * 10) / 10;
        return { unit, dealt, taken, healed, dealtShare, takenShare, healedShare, score };
    });
    rows.sort((a, b) => b.score - a.score || b.dealt - a.dealt || b.healed - a.healed || a.unit.id - b.unit.id);
    const mvp = rows.length > 0 && wSum > 0 ? rows[0] : undefined;
    return { team, rows, mvp, totalDealt, totalTaken, totalHealed };
}
