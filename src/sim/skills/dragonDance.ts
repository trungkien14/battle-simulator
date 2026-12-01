import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

/**
 * Dragon Dance: tự buff 6s (khi chưa có buff còn hiệu lực). Sim đọc `dragonDanceUntil` để nhân +40% công vật lý và +25% tốc đánh/chạy
 * (xem `isDragonDanceActive` trong combat.ts); chiêu chỉ đặt mốc thời gian + phát castEvent cho VFX.
 */
export const dragonDance: SkillModule = {
  id: 'dragon_dance',
  tryCast(host, u, sk, nowSec) {
    if (u.dragonDanceUntil && nowSec < u.dragonDanceUntil) return false;
    u.dragonDanceUntil = nowSec + 6.0;
    spendSkillCost(u, sk);
    host.castEvents.push({
      casterId: u.id,
      skillId: sk.id,
      skillName: sk.name,
      x1: u.x,
      y1: u.y,
      x2: u.x,
      y2: u.y,
      radius: 30,
      time: nowSec,
    });
    return true;
  },
};
