"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TRAITS = exports.CAPTAIN_HP_MULT = exports.ENABLE_SQUAD_ROLES = void 0;
exports.revertSquadRole = revertSquadRole;
exports.assignSquadRoles = assignSquadRoles;
/**
 * Phân vai "Đội trưởng & Phẩm chất" đầu trận (Ý 3). Chỉ đụng chỉ số, KHÔNG đụng AI/vẽ.
 * Gọi 1 lần ở Sim.start() với rng có seed (replay tất định); restartBattle gọi `revertSquadRole` để hoàn nguyên.
 */
exports.ENABLE_SQUAD_ROLES = true;
exports.CAPTAIN_HP_MULT = 1.15;
exports.TRAITS = ['berserk', 'swift', 'arcane', 'bulwark'];
/** Áp phẩm chất lên một bộ chỉ số (sửa tại chỗ). Nhân tương đối; giảm hồi chiêu/né là cộng điểm tỷ lệ. */
function applyTrait(s, trait) {
    switch (trait) {
        case 'berserk': // Cuồng chiến: +12% công, -8% máu
            s.physicalAttack *= 1.12;
            s.magicAttack *= 1.12;
            s.maxHp *= 0.92;
            break;
        case 'swift': // Thần tốc: +12% tốc chạy & tốc đánh, né +2 điểm %
            s.moveSpeed *= 1.12;
            s.attackSpeed *= 1.12;
            s.dodge += 0.02;
            break;
        case 'arcane': // Bí thuật: +15% hồi mana, +8 điểm % giảm hồi chiêu
            s.manaRegen *= 1.15;
            s.cooldownReduction += 0.08;
            break;
        case 'bulwark': // Kiên cố: +15% giáp & kháng phép
            s.armor *= 1.15;
            s.magicDefense *= 1.15;
            break;
    }
}
/** Hoàn nguyên vai trò/phẩm chất về chỉ số gốc (gọi ở restartBattle, trước khi đặt hp = maxHp). */
function revertSquadRole(u) {
    if (u.roleBase) {
        u.maxHp = u.roleBase.maxHp;
        u.stats = { ...u.roleBase.stats };
        u.baseStats = u.roleBase.baseStats ? { ...u.roleBase.baseStats } : undefined;
        u.roleBase = undefined;
    }
    u.squadRole = undefined;
    u.trait = undefined;
}
/**
 * Nhóm quân sống cùng (team, defId): >= 2 quân thì 1 Đội trưởng (+15% maxHp), còn lại Cận vệ nhận 1 phẩm chất;
 * nhóm 1 quân (đi lẻ) nhận 1 phẩm chất. Thứ tự duyệt = thứ tự `units` (id tăng dần) và mỗi nhóm gọi rng đúng
 * (1 lần chọn đội trưởng nếu nhóm >= 2) + (1 lần mỗi quân nhận phẩm chất) nên cùng seed ra cùng kết quả.
 */
function assignSquadRoles(units, rng) {
    const groups = new Map();
    for (const u of units) {
        if (!u.alive)
            continue;
        revertSquadRole(u); // phòng khi còn dấu cũ
        const key = `${u.team}:${u.defId}`;
        const g = groups.get(key);
        if (g)
            g.push(u);
        else
            groups.set(key, [u]);
    }
    for (const g of groups.values()) {
        const captain = g.length >= 2 ? g[Math.min(g.length - 1, Math.floor(rng() * g.length))] : null;
        for (const u of g) {
            u.roleBase = { maxHp: u.maxHp, stats: { ...u.stats }, baseStats: u.baseStats ? { ...u.baseStats } : undefined };
            if (u === captain) {
                u.squadRole = 'captain';
                scaleMaxHp(u, exports.CAPTAIN_HP_MULT);
            }
            else {
                const trait = exports.TRAITS[Math.min(exports.TRAITS.length - 1, Math.floor(rng() * exports.TRAITS.length))];
                u.trait = trait;
                applyTrait(u.stats, trait);
                if (u.baseStats)
                    applyTrait(u.baseStats, trait);
                syncMaxHp(u);
            }
        }
    }
}
/** Nhân maxHp (cả `stats`, `baseStats`, `maxHp` của Unit), máu hiện tại = đầy. */
function scaleMaxHp(u, mult) {
    u.stats.maxHp *= mult;
    if (u.baseStats)
        u.baseStats.maxHp *= mult;
    syncMaxHp(u);
}
/** Làm tròn maxHp từ `stats`, đồng bộ `Unit.maxHp`, `hp`, `statHp` (mốc thống kê) và `baseStats`. */
function syncMaxHp(u) {
    const hp = Math.max(1, Math.round(u.stats.maxHp));
    u.stats.maxHp = hp;
    if (u.baseStats)
        u.baseStats.maxHp = hp;
    u.maxHp = hp;
    u.hp = hp;
    u.statHp = hp;
}
