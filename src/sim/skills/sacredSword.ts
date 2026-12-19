import { isSacredSwordActive } from '../combat';
import { spendSkillCost } from './skillTypes';
import type { SkillModule } from './skillTypes';

const SACRED_SWORD_DURATION = 6;

/**
 * Sacred Sword (Keldeo): tự cường hóa bản thân trong 6s (+30% công vật lý, +20% tốc đánh),
 * đồng thời cường hóa sừng trên đầu thành thanh kiếm năng lượng vàng cam.
 */
export const sacredSword: SkillModule = {
  id: 'sacred_sword',
  tryCast(_host, u, sk, nowSec) {
    if (isSacredSwordActive(u, nowSec)) return false;
    u.sacredSwordUntil = nowSec + SACRED_SWORD_DURATION;
    spendSkillCost(u, sk);
    _host.castEvents.push({
      casterId: u.id,
      skillId: sk.id,
      skillName: sk.name,
      x1: u.x,
      y1: u.y,
      x2: u.x,
      y2: u.y,
      radius: 28,
      time: nowSec,
    });
    return true;
  },
};
