import { castBeamSkill, resolveBeam } from './beam';
import type { SkillModule } from './skillTypes';

/**
 * Aeroblast (Lugia): tụ lực 0.35s rồi bắn luồng bão hình nón xoắn ốc tới địch XA NHẤT trong 7 ô (140px), bay 0.20s, nổ cột lốc xoáy bão khổng lồ tại đích.
 * Cơ chế tia + nổ dùng chung với Sacred Fire (xem beam.ts).
 */
export const aeroblast: SkillModule = {
  id: 'aeroblast',
  tryCast: (host, u, sk, nowSec) =>
    castBeamSkill(host, u, sk, nowSec, { range: 7 * 20, chargeDuration: 0.35, flyDuration: 0.2, radius: 55 }),
  resolve: resolveBeam,
};