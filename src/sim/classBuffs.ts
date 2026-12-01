import type { Stats } from './stats';
import type { UnitClass } from './types';

/**
 * Buff chỉ số theo class (bản KHÔNG đánh đổi). Thuần hàm, không rng/không trạng thái -> replay vẫn tất định.
 * - `mul`: nhân tương đối (value 0.06 = x1.06). Dùng cho chỉ số "lượng" (HP, công, giáp, tốc chạy, hồi, critDamage là hệ số nhân...).
 * - `add`: cộng thẳng (value 0.04 = +4 điểm %). Dùng cho chỉ số "tỷ lệ" 0..1 (critRate, tenacity, cooldownReduction, armorPierce...).
 * Class đầu trong `classes` nhận 100% buff, class thứ hai nhận SECONDARY_CLASS_WEIGHT (50%).
 * Chỉnh cân bằng = sửa bảng CLASS_BUFFS ở đây, không rải vào nơi khác.
 */
export const SECONDARY_CLASS_WEIGHT = 0.5;

interface ClassBuff {
  stat: keyof Stats;
  mode: 'mul' | 'add';
  value: number;
}

export const CLASS_BUFFS: Record<UnitClass, ClassBuff[]> = {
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
export function applyClassBuffs(stats: Stats, classes?: UnitClass[]): Stats {
  const out: Stats = { ...stats };
  if (!classes) return out;
  classes.forEach((c, i) => {
    const w = i === 0 ? 1 : SECONDARY_CLASS_WEIGHT;
    for (const b of CLASS_BUFFS[c]) {
      out[b.stat] = b.mode === 'mul' ? out[b.stat] * (1 + b.value * w) : out[b.stat] + b.value * w;
    }
  });
  return out;
}
