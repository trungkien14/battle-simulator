import { renderAeroblast } from './aeroblast';
import { renderBraveBird } from './braveBird';
import { renderDash } from './dash';
import { renderDodge } from './dodge';
import { renderDragonAscent } from './dragonAscent';
import { renderDragonClaw } from './dragonClaw';
import { renderDragonDance } from './dragonDance';
import { renderEarthquake } from './earthquake';
import { renderFlareBlitz } from './flareBlitz';
import { renderMegaCharging } from './megaCharging';
import { renderMegaEvolution } from './megaEvolution';
import { renderProtect } from './protect';
import { renderRecover } from './recover';
import { renderResurrect } from './resurrect';
import { renderRockSlide } from './rockSlide';
import { renderSacredFire } from './sacredFire';
import { renderTimeStop } from './timeStop';
import { renderTeleport } from './teleport';
import { renderRoadRoller } from './roadRoller';
import { renderMudaHit } from './mudaHit';
import { renderMudaBarrage } from './mudaBarrage';
import { renderWhirlwind } from './whirlwind';
import { renderFreezeShock } from './freezeShock';
import { renderFusionBolt } from './fusionBolt';
import { renderIceBeam } from './iceBeam';
import { renderMoonlight } from './moonlight';
import { renderSafeguard } from './safeguard';
import { renderPsychic } from './psychic';
import { renderHydroPump } from './hydroPump';
import { renderSecretSword } from './secretSword';
import { renderSacredSword } from './sacredSword';
import type { CastVfxContext, CastVfxRenderer } from './vfxTypes';

export type { CastVfxContext, CastVfxRenderer } from './vfxTypes';
export { castMaxAge, visibleCasts } from './castLifetime';

/**
 * VFX chiêu thức theo skillId (đã tách khỏi BattleCanvas). THÊM VFX MỚI: tạo `vfx/<tên>.tsx` export một `CastVfxRenderer`,
 * rồi thêm vào bảng này; nếu VFX sống lâu hơn 0.65s thì thêm thời gian vào `castMaxAge` (castLifetime.ts).
 * Chiêu có VFX nhưng CHƯA có trong bảng thì renderCastVfx trả undefined và BattleCanvas bỏ qua (không vẽ).
 */
const CAST_VFX: Record<string, CastVfxRenderer> = {
  protect: renderProtect,
  dragon_dance: renderDragonDance,
  mega_charging: renderMegaCharging,
  dragon_ascent: renderDragonAscent,
  recover: renderRecover,
  dash: renderDash,
  earthquake: renderEarthquake,
  whirlwind: renderWhirlwind,
  dragon_claw: renderDragonClaw,
  flare_blitz: renderFlareBlitz,
  mega_evolution: renderMegaEvolution,
  rock_slide: renderRockSlide,
  brave_bird: renderBraveBird,
  sacred_fire: renderSacredFire,
  aeroblast: renderAeroblast,
  resurrect: renderResurrect,
  time_stop: renderTimeStop,
  teleport: renderTeleport,
  road_roller: renderRoadRoller,
  road_roller_muda: renderMudaHit,
  muda_hit: renderMudaHit,
  muda_barrage: renderMudaBarrage,
  dodge: renderDodge,
  freeze_shock: renderFreezeShock,
  fusion_bolt: renderFusionBolt,
  ice_beam: renderIceBeam,
  moonlight: renderMoonlight,
  safeguard: renderSafeguard,
  psychic: renderPsychic,
  hydro_pump: renderHydroPump,
  secret_sword: renderSecretSword,
  sacred_sword: renderSacredSword,
};

/**
 * Vẽ VFX của sự kiện chiêu. Trả `undefined` nếu skillId chưa có trong bảng (BattleCanvas rơi xuống nhánh viết tay),
 * trả `null` nếu có renderer nhưng khung này không vẽ gì.
 */
export function renderCastVfx(ctx: CastVfxContext): ReturnType<CastVfxRenderer> | undefined {
  const renderer = CAST_VFX[ctx.ev.skillId];
  return renderer ? renderer(ctx) : undefined;
}
