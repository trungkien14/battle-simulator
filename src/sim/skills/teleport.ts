import { clampX, clampY } from '../arena';
import { isolationFactor, neighborCount } from '../assassin';
import { isImmune } from '../combat';
import type { SkillDef, Unit } from '../types';
import { spendSkillCost } from './skillTypes';
import type { SkillHost, SkillModule } from './skillTypes';

/** Chỉ teleport khi mục tiêu cách xa hơn tầm đánh + khoảng này (gần hơn thì đi bộ/đánh luôn, không phí 60 mana). */
const MIN_GAP = 60;
/** Đã có địch trong tầm đánh + khoảng này tức Dio đang giao tranh -> không teleport bỏ dở trận đánh. */
const BUSY_MARGIN = 20;
/** Máu dưới mức này (tỉ lệ) thì không lao vào một mình. */
const MIN_HP_FRAC = 0.4;
/** Mục tiêu có quá số đồng đội này đứng cạnh (trong 80px) coi là cụm đông -> không đáp xuống đó. */
const MAX_TARGET_NEIGHBORS = 2;
/** Trọng số máu yếu trong điểm: hệ số = (1 - HP_WEIGHT) + HP_WEIGHT * %máu (máu 0% -> 0.35, đầy -> 1). */
const HP_WEIGHT = 0.65;
/** Khe hở (px) giữa hai thân khi đáp xuống sát mục tiêu (cùng ý với MELEE_CONTACT_PAD của sim). */
const LAND_PAD = 4;

/**
 * Điểm đáp sát `t`: thử lần lượt sau lưng (xa Dio nhất) -> hai bên -> trước mặt; chọn điểm đầu tiên (sau khi kẹp mép sân)
 * còn nằm trong tầm đánh và không đè lên mục tiêu. Không điểm nào hợp lệ -> null.
 */
function landingSpot(u: Unit, t: Unit): { x: number; y: number } | null {
  const contact = (u.size + t.size) / 2 + LAND_PAD;
  const reach = u.stats.attackRange + (u.size + t.size) / 2;
  const dx = t.x - u.x;
  const dy = t.y - u.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const dirs: Array<[number, number]> = [
    [ux, uy],
    [-uy, ux],
    [uy, -ux],
    [-ux, -uy],
  ];
  for (const [ax, ay] of dirs) {
    const x = clampX(t.x + ax * contact, u.size);
    const y = clampY(t.y + ay * contact, u.size);
    const d = Math.hypot(x - t.x, y - t.y);
    if (d >= contact * 0.7 && d <= reach - 2) return { x, y };
  }
  return null;
}

/**
 * Teleport của Dio: dịch chuyển tức thì tới kẻ địch "đứng lẻ và máu yếu nhất" trong bán kính quét `sk.range`.
 * - Điểm mục tiêu = isolationFactor (càng nhiều đồng đội đứng cạnh càng xấu) * hệ số máu (máu càng thấp càng tốt); điểm thấp nhất thắng.
 * - Loại: địch miễn thương (Mega/Protect), cụm quá đông, ngoài tầm quét, hoặc đã nằm trong tầm đánh sẵn.
 * - Chỉ dùng khi Dio còn đủ máu (>= 40%) và chưa giao tranh (không có địch trong tầm đánh + 20px).
 * - Đáp sát lưng mục tiêu, khóa mục tiêu đó 2.5s (như một lần chọn mục tiêu) để Muda áp sát ngay thay vì đổi sang người khác.
 * Không dùng rng -> replay tất định. "Tầm nhìn màn hình" = bán kính `range` trong units.json (sim không biết camera).
 */
export const teleport: SkillModule = {
  id: 'teleport',
  tryCast(host: SkillHost, caster: Unit, sk: SkillDef, nowSec: number): boolean {
    if (caster.hp < caster.maxHp * MIN_HP_FRAC) return false;
    const visible = host.visibleEnemies(caster, nowSec);
    if (visible.length < 1) return false;
    let near = visible[0];
    let nearD = Math.hypot(near.x - caster.x, near.y - caster.y);
    for (let i = 1; i < visible.length; i++) {
      const d = Math.hypot(visible[i].x - caster.x, visible[i].y - caster.y);
      if (d < nearD) {
        nearD = d;
        near = visible[i];
      }
    }
    const busyReach = caster.stats.attackRange + (caster.size + near.size) / 2 + BUSY_MARGIN;
    if (nearD <= busyReach) return false;

    let best: Unit | null = null;
    let bestSpot: { x: number; y: number } | null = null;
    let bestScore = Infinity;
    for (const e of visible) {
      if (isImmune(e, nowSec)) continue;
      const d = Math.hypot(e.x - caster.x, e.y - caster.y);
      if (d > sk.range) continue;
      const reach = caster.stats.attackRange + (caster.size + e.size) / 2;
      if (d <= reach + MIN_GAP) continue;
      if (neighborCount(host.units, e) > MAX_TARGET_NEIGHBORS) continue;
      const hpFrac = e.maxHp > 0 ? Math.max(0, e.hp) / e.maxHp : 1;
      const score = isolationFactor(host.units, e) * (1 - HP_WEIGHT + HP_WEIGHT * hpFrac);
      if (score >= bestScore) continue;
      const spot = landingSpot(caster, e);
      if (!spot) continue;
      best = e;
      bestSpot = spot;
      bestScore = score;
    }
    if (!best || !bestSpot) return false;

    spendSkillCost(caster, sk);
    host.castEvents.push({
      casterId: caster.id,
      skillId: sk.id,
      skillName: 'Teleport!',
      x1: caster.x,
      y1: caster.y,
      x2: bestSpot.x,
      y2: bestSpot.y,
      radius: 24,
      time: nowSec,
    });
    caster.x = bestSpot.x;
    caster.y = bestSpot.y;
    caster.targetId = best.id;
    caster.retargetAt = nowSec + 2.5;
    return true;
  },
};
