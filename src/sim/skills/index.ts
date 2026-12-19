import { BUSH_REVEAL_SEC } from '../bush';
import type { Unit } from '../types';
import { aeroblast } from './aeroblast';
import { resolveBeam } from './beam';
import { braveBird } from './braveBird';
import { dragonAscent } from './dragonAscent';
import { dragonClaw } from './dragonClaw';
import { dragonDance } from './dragonDance';
import { earthquake } from './earthquake';
import { flareBlitz } from './flareBlitz';
import { protect } from './protect';
import { recover } from './recover';
import { rockSlide } from './rockSlide';
import { sacredFire } from './sacredFire';
import { timeStop } from './timeStop';
import { roadRoller } from './roadRoller';
import { teleport } from './teleport';
import { freezeShock } from './freezeShock';
import { fusionBolt } from './fusionBolt';
import { iceBeam } from './iceBeam';
import { moonlight } from './moonlight';
import { safeguard } from './safeguard';
import { psychic } from './psychic';
import { hydroPump } from './hydroPump';
import { secretSword } from './secretSword';
import { sacredSword } from './sacredSword';
import type { SkillHost, SkillModule } from './skillTypes';
import { whirlwind } from './whirlwind';

export { updateDash } from './dash';
export { updateMegaEvolution } from './megaEvolution';
export { updateRoadRollerCharge } from './roadRoller';
export type { SkillHost, SkillModule } from './skillTypes';

/**
 * Danh sách chiêu theo id. THÊM CHIÊU MỚI: tạo file `skills/<tên>.ts` export một `SkillModule`, rồi thêm vào mảng này
 * (và thêm skill vào units.json). Chiêu có pha tụ lực/lao tới thì viết thêm `resolve`.
 */
const SKILL_MODULES: SkillModule[] = [
  recover,
  whirlwind,
  aeroblast,
  sacredFire,
  braveBird,
  protect,
  dragonDance,
  dragonClaw,
  flareBlitz,
  dragonAscent,
  earthquake,
  rockSlide,
  timeStop,
  roadRoller,
  teleport,
  freezeShock,
  fusionBolt,
  iceBeam,
  moonlight,
  safeguard,
  psychic,
  hydroPump,
  secretSword,
  sacredSword,
];

const BY_ID = new Map<string, SkillModule>(SKILL_MODULES.map((m) => [m.id, m]));

/**
 * Xét các chiêu của `u` theo thứ tự khai báo: chiêu đầu tiên đủ mana + hết hồi chiêu + thỏa điều kiện chiến thuật (`tryCast` trả true) được tung,
 * các chiêu sau bỏ qua trong tick này. Dash không nằm ở đây (xem updateDash).
 */
export function castReadySkills(host: SkillHost, u: Unit, nowSec: number) {
  if (!u.skills) return;
  for (const sk of u.skills) {
    if (sk.id === 'dash') continue;
    if (u.mana >= sk.manaCost && (u.skillCds?.[sk.id] ?? 0) <= 0) {
      const mod = BY_ID.get(sk.id);
      if (mod && mod.tryCast(host, u, sk, nowSec)) {
        u.revealUntil = Math.max(u.revealUntil ?? 0, nowSec + BUSH_REVEAL_SEC);
        break;
      }
    }
  }
}

/**
 * Áp hiệu ứng khi chiêu tụ lực của `u` kết thúc: dùng `resolve` của chiêu đó; chiêu không có module riêng được coi là chiêu tia (`resolveBeam`).
 */
export function resolveChargedSkill(host: SkillHost, u: Unit, nowSec: number) {
  const cs = u.chargingSkill;
  if (!cs) return;
  u.revealUntil = Math.max(u.revealUntil ?? 0, nowSec + BUSH_REVEAL_SEC);
  const mod = BY_ID.get(cs.skillId);
  if (mod?.resolve) mod.resolve(host, u, cs, nowSec);
  else resolveBeam(host, u, cs, nowSec);
}
