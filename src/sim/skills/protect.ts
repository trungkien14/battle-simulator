import { PROTECT_CHARGES, PROTECT_MAX_DURATION } from '../constants';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

/**
 * Protect: dựng khiên 3 điểm khi máu < 75% và chưa có khiên còn hiệu lực. Khiên chặn đòn thường (trừ 1) và đòn chiêu (trừ 3)
 * qua `blockedByProtect` (combat.ts); thời hạn an toàn PROTECT_MAX_DURATION. Bản thân chiêu chỉ đặt trạng thái + phát castEvent cho VFX.
 */
export const protect: SkillModule = {
  id: 'protect',
  tryCast(host, u, sk, nowSec) {
    if (!(u.hp < u.maxHp * 0.75 && (!u.protectUntil || nowSec >= u.protectUntil))) return false;
    u.protectUntil = nowSec + PROTECT_MAX_DURATION;
    u.protectCharges = PROTECT_CHARGES;
    spendSkillCost(u, sk);
    host.castEvents.push({
      casterId: u.id,
      skillId: sk.id,
      skillName: sk.name,
      x1: u.x,
      y1: u.y,
      x2: u.x,
      y2: u.y,
      radius: 26,
      time: nowSec,
      chargeDuration: 1.5,
    });
    return true;
  },
};
