/**
 * 20 chỉ số chung cho MỌI nhân vật (nguồn sự thật duy nhất).
 * Quy ước đơn vị (các hệ thống sau này phải theo đúng):
 *  - "tỷ lệ" là phân số 0..1 (0.25 = 25%): critRate, cooldownReduction, armorPierce, magicPierce, lifeSteal, magicLifeSteal, tenacity, dodge
 *  - critDamage là HỆ SỐ nhân (1.5 = đòn chí mạng gây 150% sát thương)
 *  - attackSpeed = số đòn / giây; moveSpeed = đơn vị thế giới / giây
 *  - hpRegen, manaRegen = lượng hồi mỗi 5 giây
 *  - attackRange tính từ mép thân (như cũ)
 */
export interface Stats {
  physicalAttack: number; // 1  Công vật lý
  magicAttack: number; // 2  Công phép
  maxHp: number; // 3  Máu tối đa
  maxMana: number; // 4  Năng lượng tối đa
  armor: number; // 5  Giáp
  magicDefense: number; // 6  Giáp phép
  attackSpeed: number; // 7  Tốc đánh
  critRate: number; // 8  Tỷ lệ chí mạng
  critDamage: number; // 9  Sát thương chí mạng
  cooldownReduction: number; // 10 Giảm hồi chiêu
  moveSpeed: number; // 11 Tốc chạy
  hpRegen: number; // 12 Hồi máu / 5s
  manaRegen: number; // 13 Hồi năng lượng / 5s
  armorPierce: number; // 14 Xuyên giáp
  magicPierce: number; // 15 Xuyên giáp phép
  lifeSteal: number; // 16 Hút máu
  magicLifeSteal: number; // 17 Hút máu phép
  attackRange: number; // 18 Tầm đánh
  tenacity: number; // 19 Kháng hiệu ứng
  /** 20 Né đòn CỘNG THÊM (tỷ lệ). Tỷ lệ né thực = dodge + moveSpeed * DODGE_PER_MOVE_SPEED, kẹp tối đa DODGE_MAX (xem `dodgeChance` trong combat.ts). */
  dodge: number;
}

export type StatKey = keyof Stats;

/** Giá trị mặc định: nhân vật trong JSON chỉ cần khai báo chỉ số khác mặc định. */
export const DEFAULT_STATS: Readonly<Stats> = {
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
export function makeStats(overrides: Partial<Stats> = {}): Stats {
  return { ...DEFAULT_STATS, ...overrides };
}

/** Metadata cho UI (editor chỉnh chỉ số ở mốc 5): thứ tự hiển thị + tên Anh/Việt. */
export const STAT_INFO: ReadonlyArray<{ key: StatKey; en: string; vi: string }> = [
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
