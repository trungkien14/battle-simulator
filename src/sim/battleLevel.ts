import type { Unit } from './types';

/**
 * Hệ thống Cấp độ trong trận (Lv1 -> Lv2 -> Lv3) kết hợp 2 đường đối trọng:
 *  - Chiến công (Veteran): hạ 1 địch hoặc gây sát thương >= 1.5x maxHp -> +1 cấp (tối đa 1 lần từ đường này), hồi 10% maxHp, gắn ấn Truy nã (Bounty).
 *  - Di sản (Avenger): mỗi đồng đội cùng (team, defId) chết -> đồng đội cùng loại còn sống +1 cấp; nếu Đội trưởng chết -> +15% tốc chạy 4s.
 * Thuần hàm, không rng, không import Sim -> replay tất định 100%, không sửa u.stats nên không xung đột Mega/SlowStart/restartBattle.
 */
export const ENABLE_BATTLE_LEVEL = true;
export const MAX_BATTLE_LEVEL = 3;

export const VETERAN_DMG_HP_MULT = 1.5;
export const VETERAN_HEAL_FRAC = 0.1;

export const BOUNTY_RADIUS = 120;
export const BOUNTY_HEAL_FRAC = 0.15;
export const BOUNTY_MANA = 20;

export const CAPTAIN_AVENGER_SPEED_BONUS = 0.15;
export const CAPTAIN_AVENGER_DURATION = 4;

export const LEVEL_DMG_PER_STACK = 0.16; // Lv2: x1.16, Lv3: x1.32
export const LEVEL_ATK_SPEED_PER_STACK = 0.12; // Lv2: x1.12, Lv3: x1.24
export const AVENGER_CDR_PER_STACK = 0.1; // +10% tốc hồi chiêu mỗi tầng Di sản

export function resetBattleLevel(u: Unit): void {
  u.battleLevel = undefined;
  u.avengerLevels = undefined;
  u.veteranUsed = undefined;
  u.bounty = undefined;
  u.avengerSpeedUntil = undefined;
}

export function levelDamageMult(u: Unit): number {
  const lv = u.battleLevel ?? 1;
  return lv > 1 ? 1 + (lv - 1) * LEVEL_DMG_PER_STACK : 1;
}

export function levelAtkSpeedMult(u: Unit): number {
  const lv = u.battleLevel ?? 1;
  return lv > 1 ? 1 + (lv - 1) * LEVEL_ATK_SPEED_PER_STACK : 1;
}

export function levelRegenMult(u: Unit): number {
  const av = u.avengerLevels ?? 0;
  return av > 0 ? 1 + av * AVENGER_CDR_PER_STACK : 1;
}

export function avengerMoveMult(u: Unit, nowSec: number): number {
  return u.avengerSpeedUntil !== undefined && nowSec < u.avengerSpeedUntil ? 1 + CAPTAIN_AVENGER_SPEED_BONUS : 1;
}

function promoteUnit(u: Unit): boolean {
  const cur = u.battleLevel ?? 1;
  if (cur >= MAX_BATTLE_LEVEL) return false;
  u.battleLevel = (cur + 1) as 1 | 2 | 3;
  return true;
}

/** Kiểm tra thăng cấp Chiến công khi gây đủ sát thương hoặc vừa hạ gục địch. */
export function tryVeteranLevelUp(u: Unit, gotKill = false): void {
  if (!ENABLE_BATTLE_LEVEL || !u.alive || u.veteranUsed) return;
  const dmgDone = u.damageDealt ?? 0;
  if (!gotKill && dmgDone < u.maxHp * VETERAN_DMG_HP_MULT) return;
  u.veteranUsed = true;
  u.bounty = true;
  promoteUnit(u);
  if (u.hp < u.maxHp) {
    u.hp = Math.min(u.maxHp, u.hp + Math.max(1, Math.round(u.maxHp * VETERAN_HEAL_FRAC)));
  }
}

/** Xử lý khi `victim` tử trận: (1) phát Bounty nếu có Truy nã; (2) cộng Di sản cho đồng đội cùng defId. */
export function onUnitDeathEscalation(victim: Unit, killer: Unit | null, units: readonly Unit[], nowSec: number): void {
  if (!ENABLE_BATTLE_LEVEL) return;

  // 1. Truy nã (Bounty): thưởng cho kẻ kết liễu & đồng đội gần
  if (victim.bounty && killer && killer.alive && killer.team !== victim.team) {
    const rSq = BOUNTY_RADIUS * BOUNTY_RADIUS;
    for (const ally of units) {
      if (!ally.alive || ally.team !== killer.team) continue;
      const dx = ally.x - killer.x;
      const dy = ally.y - killer.y;
      if (dx * dx + dy * dy <= rSq) {
        if (ally.hp < ally.maxHp) {
          ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(1, Math.round(ally.maxHp * BOUNTY_HEAL_FRAC)));
        }
        if (ally.maxMana > 0) {
          ally.mana = Math.min(ally.maxMana, ally.mana + BOUNTY_MANA);
        }
      }
    }
  }

  // 2. Di sản đồng đội (Avenger): đồng đội cùng (team, defId) còn sống nhận +1 cấp
  const isCaptain = victim.squadRole === 'captain';
  for (const ally of units) {
    if (!ally.alive || ally.id === victim.id || ally.team !== victim.team || ally.defId !== victim.defId) continue;
    ally.avengerLevels = Math.min(MAX_BATTLE_LEVEL - 1, (ally.avengerLevels ?? 0) + 1);
    promoteUnit(ally);
    if (isCaptain) {
      ally.avengerSpeedUntil = nowSec + CAPTAIN_AVENGER_DURATION;
    }
  }
}
