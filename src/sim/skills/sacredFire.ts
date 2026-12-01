import { castBeamSkill, resolveBeam } from './beam';
import type { SkillModule } from './skillTypes';

/**
 * Sacred Fire (Ho-oh): tụ lực 0.25s rồi bắn luồng thánh hỏa tới địch XA NHẤT trong `sk.range`, bay 0.16s, nổ bùng bán kính 55px.
 * Cơ chế tia + nổ dùng chung với Aeroblast (xem beam.ts).
 */
export const sacredFire: SkillModule = {
  id: 'sacred_fire',
  tryCast: (host, u, sk, nowSec) =>
    castBeamSkill(host, u, sk, nowSec, { range: sk.range, chargeDuration: 0.25, flyDuration: 0.16, radius: 55 }),
  resolve: resolveBeam,
};
