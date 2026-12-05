"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLASS_BUFFS = exports.SECONDARY_CLASS_WEIGHT = void 0;
exports.applyClassBuffs = applyClassBuffs;
/**
 * Buff chỉ số theo class (bản KHÔNG đánh đổi). Thuần hàm, không rng/không trạng thái -> replay vẫn tất định.
 * - `mul`: nhân tương đối (value 0.06 = x1.06). Dùng cho chỉ số "lượng" (HP, công, giáp, tốc chạy, hồi, critDamage là hệ số nhân...).
 * - `add`: cộng thẳng (value 0.04 = +4 điểm %). Dùng cho chỉ số "tỷ lệ" 0..1 (critRate, tenacity, cooldownReduction, armorPierce...).
 * Class đầu trong `classes` nhận 100% buff, class thứ hai nhận SECONDARY_CLASS_WEIGHT (50%).
 * Chỉnh cân bằng = sửa bảng CLASS_BUFFS ở đây, không rải vào nơi khác.
 */
exports.SECONDARY_CLASS_WEIGHT = 0.5;
exports.CLASS_BUFFS = {
    fighter: [
        { stat: 'maxHp', mode: 'mul', value: 0.06 },
        { stat: 'physicalAttack', mode: 'mul', value: 0.05 },
    ],
    assassin: [
        { stat: 'moveSpeed', mode: 'mul', value: 0.05 },
        { stat: 'critDamage', mode: 'mul', value: 0.08 },
        { stat: 'armorPierce', mode: 'add', value: 0.04 },
    ],
    tank: [
        { stat: 'maxHp', mode: 'mul', value: 0.08 },
        { stat: 'armor', mode: 'mul', value: 0.08 },
        { stat: 'magicDefense', mode: 'mul', value: 0.08 },
        { stat: 'tenacity', mode: 'add', value: 0.1 },
    ],
    mage: [
        { stat: 'magicAttack', mode: 'mul', value: 0.06 },
        { stat: 'manaRegen', mode: 'mul', value: 0.08 },
        { stat: 'cooldownReduction', mode: 'add', value: 0.04 },
    ],
    marksman: [
        { stat: 'attackSpeed', mode: 'mul', value: 0.08 },
        { stat: 'attackRange', mode: 'mul', value: 0.04 },
        { stat: 'critRate', mode: 'add', value: 0.04 },
    ],
    support: [
        { stat: 'hpRegen', mode: 'mul', value: 0.08 },
        { stat: 'manaRegen', mode: 'mul', value: 0.08 },
        { stat: 'cooldownReduction', mode: 'add', value: 0.06 },
    ],
};
/** Trả BẢN SAO `stats` đã cộng buff của các class (không sửa bản gốc). Không có class thì trả bản sao nguyên vẹn. */
function applyClassBuffs(stats, classes) {
    const out = { ...stats };
    if (!classes)
        return out;
    classes.forEach((c, i) => {
        const w = i === 0 ? 1 : exports.SECONDARY_CLASS_WEIGHT;
        for (const b of exports.CLASS_BUFFS[c]) {
            out[b.stat] = b.mode === 'mul' ? out[b.stat] * (1 + b.value * w) : out[b.stat] + b.value * w;
        }
    });
    return out;
}
