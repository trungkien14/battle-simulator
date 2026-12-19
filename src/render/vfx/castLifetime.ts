import type { Sim } from '../../sim/sim';
import type { SkillCastEvent } from '../../sim/types';
import { DA_CHARGE_DEFAULT, DA_EXPLOSION } from './dragonAscent';

/** Thời gian sống (giây) của VFX từng chiêu. Dùng chung cho lọc sự kiện và vẽ. Chiêu mới có VFX dài hơn 0.65s phải thêm vào đây. */
export function castMaxAge(ev: SkillCastEvent): number {
  switch (ev.skillId) {
    case 'aeroblast': return 1.25;
    case 'dash': return 0.35;
    case 'brave_bird': return 0.73;
    case 'sacred_fire': return 0.81;
    case 'protect': return ev.chargeDuration ?? 1.5;
    case 'mega_charging': return ev.chargeDuration ?? 2.0;
    case 'mega_evolution': return 1.4;
    case 'flare_blitz': return 0.78;
    case 'dragon_dance': return 0.8;
    case 'dragon_ascent': return DA_CHARGE_DEFAULT + DA_EXPLOSION;
    case 'earthquake': return 0.75;
    case 'rock_slide': return 0.85;
    case 'resurrect': return 0.9;
    case 'time_stop': return (ev.chargeDuration ?? 3.0) + 0.2;
    case 'teleport': return 0.5;
    case 'road_roller': return 6.0;
    case 'road_roller_muda': return 0.35;
    case 'muda_hit': return 0.35;
    case 'muda_barrage': return 1.35;
    case 'dodge': return 0.4;
    case 'freeze_shock': return 1.6;
    case 'fusion_bolt': return 1.65;
    case 'ice_beam': return 0.85;
    case 'hydro_pump': return 0.75;
    case 'secret_sword': return 0.65;
    case 'sacred_sword': return 0.7;
    case 'kyurem_basic_aoe': return 0.45;
    default: return 0.65;
  }
}

/** Trần số VFX nặng vẽ cùng lúc (chiêu rẻ protect/mega_charging không tính). */
const MAX_HEAVY_CASTS = 6; // Phiên 168: 10 -> 6 (giảm node Skia khi giao tranh đông; chưa đo FPS, nếu VFX bị mất thấy rõ thì tăng lại 8)
/** Trần riêng cho VFX spam tần suất cao để tránh bùng nổ khi đông quân (vd 20v20 Dio). */
const MAX_SPAM_CASTS = 24;

const SPAM_CAST_IDS = new Set(['muda_hit', 'road_roller_muda', 'dodge']);
const CHEAP_CAST_IDS = new Set([
  'protect',
  'mega_charging',
  'time_stop',
  'road_roller',
  'muda_barrage',
  'kyurem_basic_aoe',
]);

function capTail(events: SkillCastEvent[], max: number): SkillCastEvent[] {
  const drop = events.length - max;
  return drop > 0 ? events.slice(drop) : events;
}

/**
 * Chọn VFX cần dựng cho khung này. Lọc TRƯỚC khi áp trần: bỏ sự kiện đã hết hạn và nằm ngoài khung nhìn,
 * để chúng không chiếm chỗ của VFX đang thấy. Nếu vẫn quá trần thì bỏ cái CŨ nhất (đã mờ gần hết).
 */
export function visibleCasts(sim: Sim, viewL: number, viewR: number): SkillCastEvent[] {
  const nowSec = sim.tick / 30;
  const cheap: SkillCastEvent[] = [];
  const spam: SkillCastEvent[] = [];
  const heavy: SkillCastEvent[] = [];
  for (const ev of sim.castEvents) {
    const age = nowSec - ev.time;
    if (age < 0 || age > castMaxAge(ev)) continue;
    if (ev.endedAt !== undefined && nowSec >= ev.endedAt) continue; // mọi mục tiêu đã né: cắt VFX trúng đòn
    if (Math.max(ev.x1, ev.x2) + 90 < viewL || Math.min(ev.x1, ev.x2) - 90 > viewR) continue;
    if (SPAM_CAST_IDS.has(ev.skillId)) spam.push(ev);
    else if (CHEAP_CAST_IDS.has(ev.skillId)) cheap.push(ev);
    else heavy.push(ev);
  }
  return cheap.concat(capTail(spam, MAX_SPAM_CASTS), capTail(heavy, MAX_HEAVY_CASTS));
}