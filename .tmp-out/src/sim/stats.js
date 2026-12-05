"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STAT_INFO = exports.DEFAULT_STATS = void 0;
exports.makeStats = makeStats;
/** Giá trị mặc định: nhân vật trong JSON chỉ cần khai báo chỉ số khác mặc định. */
exports.DEFAULT_STATS = {
    physicalAttack: 0,
    magicAttack: 0,
    maxHp: 100,
    maxMana: 0,
    armor: 0,
    magicDefense: 0,
    attackSpeed: 1,
    critRate: 0,
    critDamage: 1.5,
    cooldownReduction: 0,
    moveSpeed: 40,
    hpRegen: 0,
    manaRegen: 0,
    armorPierce: 0,
    magicPierce: 0,
    lifeSteal: 0,
    magicLifeSteal: 0,
    attackRange: 4,
    tenacity: 0,
    dodge: 0.03, // +3% né đòn cộng thêm cho MỌI nhân vật (units.json không ghi đè dodge)
};
/** Tạo bộ chỉ số đầy đủ: mặc định + phần ghi đè (luôn trả bản sao mới, sửa thoải mái không ảnh hưởng nơi khác). */
function makeStats(overrides = {}) {
    return { ...exports.DEFAULT_STATS, ...overrides };
}
/** Metadata cho UI (editor chỉnh chỉ số ở mốc 5): thứ tự hiển thị + tên Anh/Việt. */
exports.STAT_INFO = [
    { key: 'physicalAttack', en: 'Physical Attack', vi: 'Công vật lý' },
    { key: 'magicAttack', en: 'Magic Attack', vi: 'Công phép' },
    { key: 'maxHp', en: 'Max HP', vi: 'Máu tối đa' },
    { key: 'maxMana', en: 'Max Mana', vi: 'Năng lượng tối đa' },
    { key: 'armor', en: 'Armor', vi: 'Giáp' },
    { key: 'magicDefense', en: 'Magic Defense', vi: 'Giáp phép' },
    { key: 'attackSpeed', en: 'Attack Speed', vi: 'Tốc đánh' },
    { key: 'critRate', en: 'Critical Rate', vi: 'Tỷ lệ chí mạng' },
    { key: 'critDamage', en: 'Critical Damage', vi: 'Sát thương chí mạng' },
    { key: 'cooldownReduction', en: 'Cooldown Reduction', vi: 'Giảm hồi chiêu' },
    { key: 'moveSpeed', en: 'Movement Speed', vi: 'Tốc chạy' },
    { key: 'hpRegen', en: 'HP Regen', vi: 'Hồi máu/5s' },
    { key: 'manaRegen', en: 'Mana Regen', vi: 'Hồi năng lượng/5s' },
    { key: 'armorPierce', en: 'Armor Pierce', vi: 'Xuyên giáp' },
    { key: 'magicPierce', en: 'Magic Pierce', vi: 'Xuyên giáp phép' },
    { key: 'lifeSteal', en: 'Life Steal', vi: 'Hút máu' },
    { key: 'magicLifeSteal', en: 'Magic Life Steal', vi: 'Hút máu phép' },
    { key: 'attackRange', en: 'Attack Range', vi: 'Tầm đánh' },
    { key: 'tenacity', en: 'Tenacity', vi: 'Kháng hiệu ứng' },
    { key: 'dodge', en: 'Dodge', vi: 'Né đòn (cộng thêm)' },
];
