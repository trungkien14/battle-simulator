import { ARENA_MAX_Y, ARENA_MIN_Y, clamp, clampX, clampY, edgeInward } from './arena';
import { ASSASSIN_SCAN_RANGE, assassinApproachDir, isAssassin, isolationFactor } from './assassin';
import { assassinWaitBush, buildBushGrid, Bush, BushGrid, canSee, ENABLE_BUSH, findBushAt, generateRandomBushes, nearestBush } from './bush';
import { applyClassBuffs } from './classBuffs';
import { AMBUSH_BAIT_MARGIN, AMBUSH_LOCKOUT_SEC, assignAmbushBushes, buildPeelCache, clearAmbushPins, isAmbushBait, peelTargetCached, allySpreadPush, assassinHoldDistance, assassinRetreatDistance, BACKLINE_RETREAT_SLACK, dangerAvoidDir, dangerSpreadFactor, entersDangerZone, entersMeteorZone, assassinStrikeSignal, backlineHoldDistance, backlineRetreatDistance, backlineRetreatSteer, blitzkriegReleasesHold, blitzkriegTargetFactor, DIVE_SCAN_RANGE, diveActive, diveTargetFactor, fighterAssassinPlan, fighterAssassinTargetFactor, isFighterAssassin, isPillarCaster, isPincerCenter, meteorSpreadFactor, NO_PLAN, PEEL_HOLD_SEC, peelRetreatDir, PINCER_FLANK_MAX_MULT, PINCER_FLANK_SPREAD, pincerFlankSide, pincerWingHoldDistance, pincerWings, PLAN_EVAL_INTERVAL, RETREAT_CHASE_MAX_SEC, RETREAT_LOCKOUT_SEC, RETREAT_MAX_SEC, retreatChased, retreatDir, retreatShouldContinue, retreatShouldStart, selectTeamPlan, shouldSpringAmbush, SPREAD_STEP_FRAC, targetClassFactor, antiFocusFactor } from './tactics';
import { performBasicAttack } from './basicAttack';
import type { PeelCache, TeamPlan, WingCount } from './tactics';
import { applyDebuff, isImmune, mitigate } from './combat';
import { endDioMuda, updateDioMuda } from './dioMuda';
import {
  METEOR_DAMAGE,
  METEOR_DAMAGE_FRAC,
  METEOR_DAMAGE_FRAC_MAX,
  METEOR_DOUBLE_AFTER_SEC,
  METEOR_EXPLODE_DURATION,
  METEOR_GAP_BIG_MAX,
  METEOR_GAP_BIG_MIN,
  METEOR_GAP_EXTRA_MAX,
  METEOR_GAP_FULL,
  METEOR_GAP_INTERVAL_FLOOR,
  METEOR_GAP_INTERVAL_MIN_SCALE,
  METEOR_GAP_MIN,
  METEOR_GAP_RATIO_MIN,
  METEOR_GAP_RATIO_MIN_DIFF,
  METEOR_GAP_RECHECK_SEC,
  METEOR_GAP_SMALL_MAX,
  METEOR_INTERVAL_MIN,
  METEOR_INTERVAL_MIN_SCALE,
  METEOR_INTERVAL_VAR,
  METEOR_RAMP_SECONDS,
  METEOR_SCALE_MIN_GAP,
  METEOR_CROWD_SIDE_BONUS,
  METEOR_CROWD_SIDE_MAX_PROB, METEOR_CROWD_DAMAGE_BONUS,
  METEOR_LEAD_BIAS,
  METEOR_RADIUS,
  METEOR_START_SEC,
  METEOR_STUN_DURATION,
  METEOR_WARN_DURATION,
  OBSTACLE_MAX,
  OBSTACLE_SIZE_MULT,
} from './constants';
import { mulberry32 } from './rng';
import { flushStats } from './battleStats';
import { assignSquadRoles, ENABLE_SQUAD_ROLES, revertSquadRole } from './squadRoles';
import { buildNav, FLAT_LAYOUT, generateTerrain, navSteer } from './terrain';
import type { TerrainLayout, TerrainNav } from './terrain';
import { applyLunarAura, computeAuraSlow, tryRebirth, updatePassive } from './passives';
import { CROWD_RADIUS, OUTER_GUARD_FRAC, pillarShouldKite, RANGED_HOLD_FRAC, rangedMove } from './rangedOrbit';
import { castReadySkills, resolveChargedSkill, updateDash, updateMegaEvolution, updateRoadRollerCharge } from './skills';
import type { SkillHost } from './skills';
import { DeathEvent, MeteorEvent, Obstacle, Phase, SkillCastEvent, Team, TimeStopState, Unit, UnitDef, WORLD } from './types';
import { getMeteorAvoidanceVector, tryMeteorSkillEvasion } from './meteorEvasion';
import { ENABLE_SLOW_ZONE, SLOW_ZONE_LIFE, SLOW_ZONE_MAX, SLOW_ZONE_RADIUS_FRAC, slowZoneMult } from './slowZone';
import type { SlowZone } from './slowZone';
import { paceAt, underdogBonus } from './pacing';
import {
  avengerMoveMult,
  levelAtkSpeedMult,
  levelDamageMult,
  levelRegenMult,
  onUnitDeathEscalation,
  resetBattleLevel,
  tryVeteranLevelUp,
} from './battleLevel';
import { findChokes, pickDefensePoint } from './defense';
import type { Choke } from './defense';
import { DEFEND_COUNTER_SEC, DEFEND_FRONT_HOLD_RADIUS, DEFEND_HOLD_RADIUS, defendCounterReady, defendHoldMode, defendRoleAnchor } from './defendHold';
import { isFrontline } from './tactics';

// Giữ nguyên đường import cũ của các file khác (App, BattleCanvas, ...): các hàm hình học sân nay nằm ở arena.ts.
export { ARENA_MAX_Y, ARENA_MIN_Y, clampX, clampY };

const CELL = 32;
/** Kích thước quân lớn nhất trong units.json (Regigigas/Dio = 30); dùng để tính bán kính quét lưới cho luật giãn đồng đội. Thêm quân to hơn thì tăng hằng này. */
const MAX_UNIT_SIZE = 30;
const COLS = Math.ceil(WORLD.w / CELL);
const ROWS = Math.ceil(WORLD.h / CELL);
const MAX_RING = Math.max(COLS, ROWS);

/** Chu kỳ (giây) mỗi quân được phép chọn lại mục tiêu. Giữa hai lần chỉ đổi khi mục tiêu chết. */
const RETARGET_INTERVAL = 2.5;

/** Tướng cận chiến: attackRange < ngưỡng này (Regigigas 14, Dio 36). Không orbit/kiting mà ép sát mục tiêu tới "chạm thân". Tướng tầm gần kế tiếp là Rayquaza 60 nên ngưỡng 55 không ảnh hưởng ai khác; đặt ngưỡng <= tầm của một tướng = tướng đó chuyển sang orbit/kiting. */
const MELEE_MAX_RANGE = 55;
/** Tướng LUÔN đi kiểu cận chiến dù attackRange >= MELEE_MAX_RANGE (Black Kyurem 70, lớn hơn Rayquaza 60/Charizard 65 nên không thể nâng ngưỡng mà không kéo hai tướng kia theo). Thêm defId vào đây thay vì nâng ngưỡng. */
const MELEE_WALKER_DEFS: ReadonlySet<string> = new Set(['black_kyurem']);
/** Khe hở (px, tâm-tâm) cộng thêm vào tổng nửa kích thước khi cận chiến áp sát. Nhỏ hơn tầm đánh nên luôn đánh được, lớn hơn ngưỡng tách va chạm (0.95) nên không bị đẩy ra. */
const MELEE_CONTACT_PAD = 4;

/** Chướng ngại vật ngẫu nhiên: kích thước, thời gian cảnh báo/sống, chu kỳ sinh (số lượng tối đa: OBSTACLE_MAX trong constants.ts). */
const OBSTACLE_R_MIN = 11 * OBSTACLE_SIZE_MULT;
const OBSTACLE_R_MAX = 16 * OBSTACLE_SIZE_MULT;
const OBSTACLE_WARN = 0.6;
const OBSTACLE_LIFE_MIN = 14;
const OBSTACLE_LIFE_VAR = 6;
const OBSTACLE_INTERVAL_MIN = 2.5;
const OBSTACLE_INTERVAL_VAR = 2;
/** Xác suất mỗi lần thử đặt đá "neo" quanh một quân sống bất kì (nơi đông quân được chọn nhiều hơn); phần còn lại rải đều cả sân. */
const OBSTACLE_CROWD_BIAS = 0.75;
const OBSTACLE_CROWD_RADIUS = 90;
/** Va đá khi bị hất văng: sát thương = % maxHp (x0.5..1 tùy quãng đường còn lại lúc đâm) + choáng ngắn. Đá cứng mới gây va chạm. 5% -> tăng 10% = 5.5%. Chỉ áp cho bị đẩy/hất vào đá (`knockback`), đi bộ tự chạm đá (`collideObstacles`) không gây dame. */
const OBSTACLE_CRASH_HP_FRAC = 0.05 * 1.1;
const OBSTACLE_CRASH_STUN = 0.5;
/** Tảng đá vỡ ở tâm hố thiên thạch (B27): sống 12.5s (giữa 10-15s yêu cầu; hằng số cố định, KHÔNG gọi rng nên chuỗi seed không đổi). Vẫn bị chặn bởi OBSTACLE_MAX qua `obstacleCount()`. */
const METEOR_ROCK_LIFE = 12.5;

/** Pha TẬP HỢP đầu trận (theo đội): quân đi tới bụi cỏ gần nhất cùng phía (đội không có bụi: điểm tập kết = tâm đội lúc Bắt đầu) rồi chờ; đủ RALLY_QUORUM quân vào chỗ hoặc quá RALLY_MAX_SEC thì THẢ = chốt `assassinStrike` (tái dùng luật giữ hàng, không thêm luật đi riêng). Quân có địch trong RALLY_DEFEND_DIST, đã mất máu hoặc dính choáng/làm chậm thì thôi chờ (tự vệ). ENABLE_RALLY = false: bỏ hẳn pha này. */
const ENABLE_RALLY = true;
const RALLY_QUORUM = 0.6;
const RALLY_MAX_SEC = 8;
const RALLY_DEFEND_DIST = 90;
const RALLY_POINT_RADIUS = 60;
/** Chỉ tập hợp ở TỐI ĐA bấy nhiêu bụi: các bụi cùng phía có TỔNG khoảng cách tới mọi quân của đội nhỏ nhất (chọn lúc `start()`). Tránh chia đội thành nhiều cụm cách xa. */
const RALLY_MAX_BUSHES = 2;
/** Địa hình biến đổi: thiên thạch chạm đất PHÁ các cụm bụi có tâm nằm trong bán kính nổ (mất chỗ ẩn nấp của Sát thủ). Bụi bị phá chỉ trong trận hiện tại; Chơi lại/Xóa quân khôi phục từ `bushesAll`. false = thiên thạch không đụng bụi. */
const ENABLE_METEOR_DESTROY_BUSH = true;

/**
 * Hệ số nhân chu kỳ rơi thiên thạch theo thời gian trận: 1 lúc đầu, giảm tuyến tính tới METEOR_INTERVAL_MIN_SCALE sau METEOR_RAMP_SECONDS giây, rồi giữ nguyên.
 * Thuần hàm của nowSec (không rng) nên replay vẫn tất định.
 */
function meteorIntervalScale(nowSec: number): number {
  const t = clamp(nowSec / METEOR_RAMP_SECONDS, 0, 1);
  return 1 - (1 - METEOR_INTERVAL_MIN_SCALE) * t;
}

/**
 * Tỉ lệ maxHp mà thiên thạch gây theo thời gian trận (gốc = METEOR_START_SEC, lúc viên đầu tiên rơi): METEOR_DAMAGE_FRAC (20%) lúc đầu, tăng tuyến tính tới METEOR_DAMAGE_FRAC_MAX (40%) sau METEOR_RAMP_SECONDS giây, rồi giữ nguyên. Trần METEOR_DAMAGE KHÔNG đổi theo thời gian.
 * Cùng đường tăng với meteorIntervalScale (dày + nặng dần về cuối trận). Thuần hàm của nowSec (không rng) nên replay vẫn tất định.
 */
function meteorDamageFrac(nowSec: number): number {
  const t = clamp((nowSec - METEOR_START_SEC) / METEOR_RAMP_SECONDS, 0, 1);
  return METEOR_DAMAGE_FRAC + (METEOR_DAMAGE_FRAC_MAX - METEOR_DAMAGE_FRAC) * t;
}

/**
 * Mục đích: cho biết thiên thạch có ĐƯỢC PHÉP rơi không, dựa trên số quân sống của hai đội.
 * Cách hoạt động: chênh quân >= METEOR_GAP_MIN (6) thì cho rơi. Chênh nhỏ hơn thì chỉ cho rơi ở ngoại lệ "123 với 789":
 * bên ít quân có 1..3 quân và bên đông có 7..9 quân (không quan trọng đội nào đông). Còn lại (vd 5v5, 10v6, 3v6) thì không rơi.
 * Thuần hàm của hai số đếm (không rng) nên replay vẫn tất định.
 */
function isMeteorAllowedByArmyGap(aliveCountTeam0: number, aliveCountTeam1: number): boolean {
  const smallerSide = Math.min(aliveCountTeam0, aliveCountTeam1);
  const biggerSide = Math.max(aliveCountTeam0, aliveCountTeam1);
  if (biggerSide - smallerSide >= METEOR_GAP_MIN) return true;
  // Phiên 282: ngoại lệ tỉ lệ (3v1, 4v2, 5v2, 6v3): bên đông >= 2 lần bên ít và chênh >= 2 thì vẫn rơi để bên yếu có cửa lật kèo
  if (smallerSide >= 1 && biggerSide >= smallerSide * METEOR_GAP_RATIO_MIN && biggerSide - smallerSide >= METEOR_GAP_RATIO_MIN_DIFF) return true;
  return smallerSide >= 1 && smallerSide <= METEOR_GAP_SMALL_MAX && biggerSide >= METEOR_GAP_BIG_MIN && biggerSide <= METEOR_GAP_BIG_MAX;
}

/**
 * Mục đích: mức "nặng" của thiên thạch theo độ chênh quân, từ 0 (mức chênh tối thiểu) tới 1 (chênh tối đa).
 * Cách hoạt động: chênh quân tuyệt đối <= METEOR_SCALE_MIN_GAP (9) thì 0 (không scale, rơi ở mức gốc); vượt mốc thì tuyến tính 0 tại 9 -> 1 tại METEOR_GAP_FULL (24), kẹp 0..1
 * (liên tục tại mốc, không nhảy vọt; ca ngoại lệ 1-3 vs 7-9 chênh nhỏ nên cũng ra 0). Dùng để tăng số viên mỗi đợt (dày) và rút ngắn chu kỳ (nhanh).
 */
function meteorGapSeverity(aliveCountTeam0: number, aliveCountTeam1: number): number {
  const armyGap = Math.abs(aliveCountTeam0 - aliveCountTeam1);
  if (armyGap <= METEOR_SCALE_MIN_GAP) return 0;
  return clamp((armyGap - METEOR_SCALE_MIN_GAP) / (METEOR_GAP_FULL - METEOR_SCALE_MIN_GAP), 0, 1);
}

const cellX = (x: number) => clamp(Math.floor(x / CELL), 0, COLS - 1);
const cellY = (y: number) => clamp(Math.floor(y / CELL), 0, ROWS - 1);

/** Bên nào của sân: trái tâm dải giữa = team 0, phải = team 1. */
export const sideOf = (x: number): Team => (x < WORLD.wallX ? 0 : 1);

export class Sim implements SkillHost {
  units: Unit[] = [];
  /** Danh sách MỌI quân đã đặt (kể cả đã chết). `units` bị lọc bỏ quân chết trong step(), nên Chơi lại phải khôi phục từ đây. Chỉ place()/clearAll() đụng vào. */
  private roster: Unit[] = [];
  castEvents: SkillCastEvent[] = [];
  obstacles: Obstacle[] = [];
  bushes: Bush[] = [];
  /** Công tắc của người chơi: bật/tắt bụi cỏ (B20). Là cài đặt nên start()/restartBattle()/clearAll() KHÔNG reset. Đổi qua `setBushesEnabled`. */
  bushesEnabled = ENABLE_BUSH;
  /** Tăng mỗi khi `bushes` thay đổi để lớp render cache lại `SkPicture` bụi cỏ. */
  bushVersion = 0;
  /** Bụi vừa sinh, CHƯA lọc địa hình; `bushes` = bản đã bỏ các cụm đè lên địa hình (xem `applyBushFilter`). */
  private bushesAll: Bush[] = [];
  /** Địa hình KHÔNG thể đi qua (núi, sông, hồ; xem terrain.ts) do nút "Địa hình" sinh ngẫu nhiên. Là cài đặt người chơi: start()/restartBattle()/clearAll() KHÔNG reset, chỉ `randomizeTerrain` đổi (và chỉ lúc placing). */
  terrain: TerrainLayout = FLAT_LAYOUT;
  /** Tăng mỗi khi `terrain` đổi để lớp render cache lại `SkPicture` địa hình. */
  terrainVersion = 0;
  /** Lưới dẫn đường A* của địa hình hiện tại; null = sân phẳng (không tốn chi phí dẫn đường). */
  private terrainNav: TerrainNav | null = null;
  /** Các hình tròn địa hình dưới dạng `Obstacle` cố định (id ÂM, không hết hạn, cứng từ giây 0) để dùng lại va chạm/hất văng/né đá của đá thường; luôn nằm trong `obstacles`. Đếm đá tự sinh phải qua `obstacleCount()` (chỉ tính id > 0). */
  private terrainObstacles: Obstacle[] = [];
  /** Luồng rng riêng cho địa hình: không ăn vào rng chính nên bấm nút Địa hình không đổi chuỗi số ngẫu nhiên của trận. */
  private terrainRng: () => number;
  meteors: MeteorEvent[] = [];
  /** Vùng làm chậm do hố thiên thạch (B27, slowZone.ts): tạo ở `resolveMeteorImpact`, `step()` nhân vào `speedMult`, hết hạn thì dọn; reset ở start/restartBattle/clearAll. */
  slowZones: SlowZone[] = [];
  private nextSlowZoneId = 1;
  /** Công tắc của người chơi: false = KHÔNG sinh thêm sự kiện ngẫu nhiên của môi trường (thiên thạch + đá tự sinh). Là cài đặt, không phải trạng thái trận nên start()/restartBattle()/clearAll() KHÔNG reset. Đổi qua `setRandomEvents`. */
  randomEventsEnabled = true;
  private nextObstacleAt = 2;
  private nextObstacleId = 1;
  private nextMeteorAt = METEOR_START_SEC; // viên đầu tiên rơi từ giây METEOR_START_SEC (28)
  private nextMeteorId = 1;
  deathEvents: DeathEvent[] = [];
  maxBudget = 500;
  phase: Phase = 'placing';
  wallActive = true;
  winner: Team | null = null;
  tick = 0;
  timeStop?: TimeStopState;
  hitOccurred = false; // cờ đánh dấu có đòn đánh trúng trong tick vừa qua (phục vụ SFX/rung)
  shootOccurred = false; // cờ đánh dấu có đòn tấn công vừa phóng ra (phục vụ SFX bắn)
  private nextId = 1;
  /** Tín hiệu "sát thủ được lao vào" theo đội (chốt true một lần trong trận, xem tactics.ts assassinStrikeSignal). Reset ở start(). */
  private assassinStrike: [boolean, boolean] = [false, false];
  /** Đội còn đang ở pha tập hợp đầu trận (xem RALLY_*). Bật ở `start()`, tắt khi `updateRally` báo thả. */
  private rallyActive: [boolean, boolean] = [false, false];
  /** Bụi cùng phía của từng đội (lọc 1 lần ở `start()`: bụi không đổi trong trận) và điểm tập kết dự phòng khi đội không có bụi. */
  private rallyBushes: [Bush[], Bush[]] = [[], []];
  private rallyPoint: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  /** Bảng hậu tuyến bị áp sát cho peel, dựng 1 lần đầu mỗi tick (tactics.ts buildPeelCache) để `pickTarget` không quét O(N^2) cho từng quân. */
  private peelCache: PeelCache = [[], []];
  /** Số đồng đội đang nhắm mỗi địch (id địch -> số quân), dựng 1 lần đầu mỗi tick từ `targetId`; `pickTarget` dùng cho `antiFocusFactor` (tactics.ts). */
  private focusCount = new Map<number, number>();
  /** Nguồn aura làm chậm (Black Kyurem còn sống), lọc 1 lần đầu mỗi tick để `computeAuraSlow` duyệt danh sách ngắn (thường rỗng) thay vì toàn bộ quân cho từng quân. */
  private auraSources: Unit[] = [];
  /** Có vùng `danger` nào còn hiệu lực không: false = bỏ qua mọi kiểm `entersDangerZone`/`dangerAvoidDir` (kết quả chắc chắn là không chặn/không né). Cache theo (tick, số castEvents): chiêu đẩy thêm event giữa tick thì quét lại nên cùng kết quả bản cũ; không đổi thì O(1). */
  private get dangerActive(): boolean {
    if (this.dangerScanTick !== this.tick || this.dangerScanLen !== this.castEvents.length) {
      this.dangerScanTick = this.tick;
      this.dangerScanLen = this.castEvents.length;
      this.dangerScanOn = false;
      for (const ev of this.castEvents) {
        const z = ev.danger;
        if (z && this.dangerNowSec >= z.fromSec && this.dangerNowSec < z.untilSec) {
          this.dangerScanOn = true;
          break;
        }
      }
    }
    return this.dangerScanOn;
  }
  private dangerNowSec = 0;
  private dangerScanTick = -1;
  private dangerScanLen = -1;
  private dangerScanOn = false;
  /** Kế hoạch tấn công theo ĐỘI (bộ chọn một kế hoạch/đội, xem tactics.ts `selectTeamPlan`). Tính lại đầu `step()` mỗi PLAN_EVAL_INTERVAL, khóa PLAN_LOCK_DURATION; reset ở `start()`. */
  private teamPlans: [TeamPlan, TeamPlan] = [NO_PLAN, NO_PLAN];
  /** B23 [2a]: cache đội nào có điểm thủ (cổ chai, defense.ts) trong địa hình hiện tại; chỉ tính lại khi `terrainVersion` đổi (findChokes O(N^2)). */
  private chokeCache: { ver: number; pts: [Choke | null, Choke | null] } = { ver: -1, pts: [null, null] };
  private hasDefensePoint(tm: Team): boolean {
    return this.defensePointOf(tm) !== null;
  }
  /** B23 [2b]: tọa độ điểm thủ của đội (cổ chai tốt nhất trong nửa sân của nó) hoặc null; dùng chung cache với `hasDefensePoint`. */
  private defensePointOf(tm: Team): Choke | null {
    if (this.chokeCache.ver !== this.terrainVersion) {
      const chokes = findChokes(this.terrain.blobs);
      this.chokeCache = { ver: this.terrainVersion, pts: [pickDefensePoint(chokes, 0), pickDefensePoint(chokes, 1)] };
    }
    return this.chokeCache.pts[tm];
  }
  /** Số đồng đội mỗi cánh trên/dưới của đội, chỉ có khi kế hoạch đội là 'pincer' (tính lại đầu mỗi `step()`, xem tactics.ts `pincerWings`); null = bọc sườn theo luật chẵn/lẻ id cũ. */
  private pincerWingCounts: [WingCount | null, WingCount | null] = [null, null];
  /** Mốc hết khóa sau khi kết thúc kế hoạch 'ambush' (chặn hai đội mai phục lặp lại vô hạn). Reset ở `start()`. */
  private ambushLockoutUntil: [number, number] = [0, 0];
  /** B23 [2c]: mốc (giây sim) hết đợt PHẢN CÔNG của từng đội 'defend' (trong đợt quân bỏ giữ chỗ để tiến đánh). Trạng thái duy nhất của [2c], hàm quyết định `defendCounterReady` vẫn thuần. Reset ở `start()`. */
  private defendCounterUntil: [number, number] = [0, 0];
  private byId = new Map<number, Unit>(); // tra nhanh unit theo id (dùng giữ mục tiêu)
  private currentActor: Unit | null = null; // quân đang hành động trong tick, để killUnit ghi nhận người kết liễu cho Chiến công/Bounty
  private roadToggle: Team = 0; // luân phiên đội khi tâm màn hình nằm trên dải đường giữa
  private rng: () => number;
  /** Luồng rng riêng cho né đòn: không ăn vào rng chính nên thứ tự số ngẫu nhiên của phần còn lại (chọn mục tiêu, đá, crit...) không đổi. */
  private dodgeRng: () => number;
  /** Luồng rng riêng cho bụi cỏ: tách khỏi rng chính để bật/tắt bụi không lệch replay phần còn lại. */
  private bushRng: () => number;
  private bushGrid: BushGrid = { cells: [] };
  private bushById = new Map<number, Bush>();
  // Spatial hash: grids[team][cellIndex] = danh sách unit trong ô (khởi tạo sẵn để rebuildGrids không cấp phát mảng mới mỗi tick)
  private grids: Unit[][][] = [
    Array.from({ length: COLS * ROWS }, () => []),
    Array.from({ length: COLS * ROWS }, () => []),
  ];
  private dirtyCells: [number[], number[]] = [[], []];
  /** Vector dùng chung cho enemyCrowdPush (tránh cấp object mỗi tick mỗi quân). */
  private crowdPushScratch = { x: 0, y: 0 };

  /** `seed` = seed trận (rng chính, né đòn): giữ cố định để replay/test tất định. `envSeed` = seed riêng cho địa hình + bụi cỏ (mặc định = seed, nên script headless không đổi); App truyền seed ngẫu nhiên để mỗi lần mở app ra map khác. */
  constructor(seed = 1, envSeed = seed) {
    this.rng = mulberry32(seed);
    this.dodgeRng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
    this.bushRng = mulberry32((envSeed ^ 0x517cc1b7) >>> 0);
    this.terrainRng = mulberry32((envSeed ^ 0x2545f491) >>> 0);
    this.applyBushFilter(); // mặc định sân KHÔNG cỏ (và không địa hình): cỏ chỉ sinh khi bấm nút Địa hình (randomizeTerrain); đây chỉ dựng lưới bụi rỗng
  }

  // ---- Giao diện SkillHost: phần sim mà các chiêu trong skills/ được phép dùng ----

  /** Số ngẫu nhiên [0,1) cho né đòn, từ luồng rng riêng (có seed nên vẫn tất định). */
  dodgeRandom(): number {
    return this.dodgeRng();
  }

  /** Số ngẫu nhiên [0,1) từ RNG có seed (mọi nhiễu của chiêu phải đi qua đây để replay tất định). */
  random(): number {
    return this.rng();
  }

  /** Bật/tắt sự kiện ngẫu nhiên (thiên thạch + đá tự sinh). Tắt thì hủy ngay thiên thạch còn đang cảnh báo (chưa chạm đất); vụ nổ đang diễn ra và đá đã có tự hết hạn. Đá do chiêu Rock Slide không thuộc nhóm này. */
  setRandomEvents(on: boolean) {
    this.randomEventsEnabled = on;
    if (!on) this.meteors = this.meteors.filter((m) => m.landed);
  }

  private refreshBushes() {
    this.bushesAll = this.bushesEnabled ? generateRandomBushes(this.bushRng, this.terrain.id === 'forest_path') : [];
    this.applyBushFilter();
  }

  /** Lọc `bushesAll` bỏ cụm bụi đè lên địa hình rồi dựng lại lưới tra cứu. Không dùng rng. */
  private applyBushFilter() {
    const t = this.terrainObstacles;
    this.bushes = t.length === 0 ? this.bushesAll : this.bushesAll.filter((b) => !t.some((o) => Math.hypot(b.x - o.x, b.y - o.y) < b.r * 0.8 + o.r));
    this.bushGrid = buildBushGrid(this.bushes);
    this.bushById.clear();
    for (const b of this.bushes) this.bushById.set(b.id, b);
    this.bushesDamaged = false;
    this.bushVersion++;
  }

  /** Có cụm bụi nào đã bị thiên thạch phá trong trận này không (để `restoreBushes` chỉ dựng lại khi cần). `applyBushFilter` đặt lại false. */
  private bushesDamaged = false;

  /** Phá mọi cụm bụi có tâm nằm trong bán kính `r` quanh (x,y): bỏ khỏi `bushes`, dựng lại lưới/bảng tra, tăng `bushVersion` để render vẽ lại. Quân đang đứng trong bụi mất `bushId` ở đầu tick kế (hết ẩn). Không dùng rng; `bushesAll` giữ nguyên để khôi phục. */
  private destroyBushesIn(x: number, y: number, r: number) {
    if (!ENABLE_METEOR_DESTROY_BUSH || this.bushes.length === 0) return;
    const kept = this.bushes.filter((b) => Math.hypot(b.x - x, b.y - y) > r);
    if (kept.length === this.bushes.length) return;
    this.bushes = kept;
    this.bushGrid = buildBushGrid(kept);
    this.bushById.clear();
    for (const b of kept) this.bushById.set(b.id, b);
    this.bushVersion++;
    this.bushesDamaged = true;
  }

  /** Khôi phục bụi đã bị thiên thạch phá (dựng lại từ `bushesAll` đã lọc địa hình). Gọi khi Chơi lại/Xóa quân; không làm gì nếu chưa có bụi nào bị phá. */
  private restoreBushes() {
    if (this.bushesDamaged) this.applyBushFilter();
  }

  /** Bật/tắt bụi cỏ (B20). Là cài đặt của người chơi nên không reset khi Chơi lại/Xóa quân. */
  setBushesEnabled(on: boolean) {
    if (!ENABLE_BUSH) on = false;
    this.bushesEnabled = on;
    this.refreshBushes();
  }

  /** Quân kích thước `size` đặt tại (x,y) có đè lên địa hình không (bán kính quân = nửa cạnh). */
  private inTerrain(x: number, y: number, size: number): boolean {
    const t = this.terrainObstacles;
    for (let i = 0; i < t.length; i++) {
      const o = t[i];
      const m = o.r + size / 2;
      const dx = x - o.x;
      if (dx >= m || dx <= -m) continue;
      const dy = y - o.y;
      if (dx * dx + dy * dy < m * m) return true;
    }
    return false;
  }

  /** Đẩy điểm (x,y) ra khỏi mọi hình tròn địa hình (tối đa 4 lượt vì các hình tròn chồng nhau thành dải). */
  private pushOutOfTerrain(x: number, y: number, size: number): { x: number; y: number } {
    const t = this.terrainObstacles;
    let px = x;
    let py = y;
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (let i = 0; i < t.length; i++) {
        const o = t[i];
        const m = o.r + size / 2 + 2;
        const dx = px - o.x;
        const dy = py - o.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (d >= m) continue;
        px += (dx / d) * (m - d);
        py += (dy / d) * (m - d);
        moved = true;
      }
      if (!moved) break;
    }
    return { x: px, y: py };
  }

  /**
   * Nút "Địa hình": sinh bố cục địa hình KHÔNG thể đi qua mới (núi, sông, hồ; terrain.ts, rng riêng) - CHỈ lúc `placing`.
   * Quân đã đặt đè lên địa hình mới được đẩy ra qua `moveUnit` (vẫn nằm trong nửa sân của đội, `spawnX/Y` cập nhật); bụi cỏ cũng được sinh lại rồi lọc bỏ cụm đè địa hình.
   * Trả tên bố cục (hoặc tên hiện tại nếu không đang placing).
   */
  randomizeTerrain(): string {
    if (this.phase !== 'placing') return this.terrain.name;
    this.terrain = generateTerrain(this.terrainRng);
    const blobs = this.terrain.blobs;
    this.terrainNav = blobs.length > 0 ? buildNav(blobs) : null;
    this.terrainObstacles = blobs.map((b, i) => ({ id: -(i + 1), x: b.x, y: b.y, r: b.r, bornAt: 0, solidAt: 0, expireAt: Infinity }));
    this.obstacles = this.terrainObstacles.slice(); // đang placing: trong `obstacles` chỉ có địa hình
    this.terrainVersion++;
    for (const u of this.units) if (u.alive) this.moveUnit(u, u.x, u.y);
    this.refreshBushes(); // sinh lại cả bụi cỏ cùng lúc với địa hình (bushRng riêng); refreshBushes đã gọi applyBushFilter
    return this.terrain.name;
  }

  /** Kế hoạch đội hiện tại của `team` (CHỈ ĐỌC): lớp hiển thị kế hoạch (render/planOverlay.ts, App.tsx) dùng; không đổi trạng thái sim, không rng. */
  planOf(team: Team): Readonly<TeamPlan> {
    return this.teamPlans[team];
  }

  /** Số đồng đội mỗi cánh trên/dưới của `team` khi kế hoạch là 'pincer' (CHỈ ĐỌC); null = không có (kế hoạch khác hoặc hết địch). */
  wingsOf(team: Team): Readonly<WingCount> | null {
    return this.pincerWingCounts[team];
  }

  /** Số chướng ngại vật hiện có (chiêu tạo đá kiểm tra trần OBSTACLE_MAX). */
  obstacleCount(): number {
    let n = 0;
    for (const o of this.obstacles) if (o.id > 0) n++; // địa hình (id âm) không tính vào trần OBSTACLE_MAX
    return n;
  }

  /** Thêm một chướng ngại vật do chiêu tạo ra; sim cấp id. */
  addObstacle(o: Omit<Obstacle, 'id'>) {
    this.obstacles.push({ id: this.nextObstacleId++, ...o });
  }

  /** Tổng điểm quân đã đặt của một đội */
  teamCost(team: Team): number {
    let sum = 0;
    for (const u of this.units) {
      if (u.team === team) sum += u.cost;
    }
    return sum;
  }

  /** Team 0 (trái) chỉ được đặt bên trái dải giữa, team 1 (phải) bên phải, không vượt ra vùng khuất mép map/UI. */
  canPlace(team: Team, x: number, y: number, size: number, _cost = 10): boolean {
    if (this.phase !== 'placing') return false;
    const h = size / 2;
    if (y < ARENA_MIN_Y || y > ARENA_MAX_Y) return false;
    if (this.inTerrain(x, y, size)) return false;
    const wallLeft = WORLD.wallX - WORLD.wallW / 2;
    const wallRight = WORLD.wallX + WORLD.wallW / 2;
    return team === 0 ? x - h >= 0 && x + h <= wallLeft : x - h >= wallRight && x + h <= WORLD.w;
  }

  place(def: UnitDef, team: Team, x: number, y: number): Unit | null {
    const cost = def.cost ?? 10;
    if (!this.canPlace(team, x, y, def.size, cost)) return null;
    const px = x + (this.rng() - 0.5) * 0.5; // lệch nhẹ để tránh trùng tọa độ tuyệt đối
    const py = y + (this.rng() - 0.5) * 0.5;
    const buffed = applyClassBuffs(def.stats, def.classes); // buff theo class, tính 1 lần lúc đặt quân
    const u: Unit = {
      id: this.nextId++,
      defId: def.id,
      classes: def.classes ? [...def.classes] : undefined,
      team,
      x: px,
      y: py,
      spawnX: px,
      spawnY: py,
      size: def.size,
      color: def.color,
      cost,
      hp: buffed.maxHp,
      maxHp: buffed.maxHp,
      mana: 0,
      maxMana: buffed.maxMana,
      stats: { ...buffed },
      baseStats: { ...buffed },
      cd: 0,
      alive: true,
      skills: def.skills ? [...def.skills] : undefined,
      skillCds: {},
      statHp: buffed.maxHp,
      damageDealt: 0,
      damageTaken: 0,
      healingDone: 0,
      effects: [],
    };
    this.units.push(u);
    this.roster.push(u);
    return u;
  }

  /** Quân đã đặt gần điểm (x,y) nhất trong tầm chạm (nửa cạnh + pad), hoặc null. Quân đặt sau (nằm trên) thắng khi bằng nhau. */
  unitAt(x: number, y: number, pad: number): Unit | null {
    let best: Unit | null = null;
    let bd = Infinity;
    for (const u of this.units) {
      if (!u.alive) continue;
      const r = u.size / 2 + pad;
      const dx = Math.abs(u.x - x);
      const dy = Math.abs(u.y - y);
      if (dx > r || dy > r) continue;
      const d = dx * dx + dy * dy;
      if (d <= bd) {
        bd = d;
        best = u;
      }
    }
    return best;
  }

  /** Dời quân đã đặt (chỉ lúc placing). Vị trí bị kẹp trong vùng của đội nó nên luôn hợp lệ. */
  moveUnit(u: Unit, x: number, y: number) {
    if (this.phase !== 'placing') return;
    const h = u.size / 2;
    const wallLeft = WORLD.wallX - WORLD.wallW / 2;
    const wallRight = WORLD.wallX + WORLD.wallW / 2;
    const minX = u.team === 0 ? h : wallRight + h;
    const maxX = u.team === 0 ? wallLeft - h : WORLD.w - h;
    const p = this.pushOutOfTerrain(clamp(x, minX, maxX), clampY(y, u.size), u.size); // kéo quân qua địa hình thì trượt quanh vật cản thay vì chồng lên
    u.x = clamp(p.x, minX, maxX);
    u.y = clampY(p.y, u.size);
    u.spawnX = u.x;
    u.spawnY = u.y;
  }

  /**
   * Xáo trộn: xếp lại quân đã đặt (chỉ lúc placing) Ở VỊ TRÍ NGẪU NHIÊN BẤT KÌ trong nửa sân của đội mình. `teams` = đội cần xáo (mỗi đội xáo độc lập).
   * Với mỗi quân: bốc ngẫu nhiên (rng seed) tối đa SHUFFLE_TRIES điểm trong vùng hợp lệ (cùng giới hạn với `moveUnit`), lấy
   * điểm đầu tiên không chồng lên quân đã xếp; không có thì lấy điểm có khoảng hở tốt nhất. Dùng `moveUnit` để gán nên
   * `spawnX/spawnY` (điểm Chơi lại) cập nhật theo. Trả số quân đã xáo.
   */
  shuffleTeams(teams: Team[]): number {
    if (this.phase !== 'placing') return 0;
    const SHUFFLE_TRIES = 40;
    const half = WORLD.wallW / 2;
    let moved = 0;
    for (const team of teams) {
      const group = this.units.filter((u) => u.alive && u.team === team);
      const placed: { x: number; y: number; size: number }[] = [];
      for (const u of group) {
        const h = u.size / 2;
        const minX = team === 0 ? h : WORLD.wallX + half + h;
        const maxX = team === 0 ? WORLD.wallX - half - h : WORLD.w - h;
        let bx = u.x;
        let by = u.y;
        let bestGap = -Infinity;
        for (let t = 0; t < SHUFFLE_TRIES; t++) {
          const x = minX + this.rng() * (maxX - minX);
          const y = ARENA_MIN_Y + this.rng() * (ARENA_MAX_Y - ARENA_MIN_Y);
          if (this.inTerrain(x, y, u.size)) continue; // điểm rơi vào núi/sông: bốc lại
          // khoảng hở tới quân gần nhất (hình vuông, trục nào xa hơn thì tính trục đó); >= 0 = không chồng
          let gap = Infinity;
          for (const p of placed) {
            const m = (p.size + u.size) / 2 + 2;
            gap = Math.min(gap, Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) - m);
          }
          if (gap > bestGap) {
            bestGap = gap;
            bx = x;
            by = y;
          }
          if (gap >= 0) break;
        }
        this.moveUnit(u, bx, by);
        placed.push({ x: u.x, y: u.y, size: u.size });
      }
      moved += group.length;
    }
    return moved;
  }

  /**
   * Đặt quân quanh điểm (cx,cy) mà không trùng vị trí quân nào: thử tâm trước, rồi các vòng tròn lớn dần
   * (vòng r có 6r điểm, góc bắt đầu ngẫu nhiên theo seed), kẹp mỗi điểm vào vùng của đội.
   * Đội = bên sân chứa cx; nếu cx nằm trên dải đường giữa thì luân phiên xanh/đỏ. Trả null nếu hết chỗ.
   */
  spawnNear(def: UnitDef, cx: number, cy: number): Unit | null {
    if (this.phase !== 'placing') return null;
    const half = WORLD.wallW / 2;
    const onRoad = Math.abs(cx - WORLD.wallX) < half;
    const team: Team = onRoad ? this.roadToggle : sideOf(cx);
    const h = def.size / 2 + 0.01; // dư nhỏ để canPlace không từ chối vì sai số số thực
    const minX = team === 0 ? h : WORLD.wallX + half + h;
    const maxX = team === 0 ? WORLD.wallX - half - h : WORLD.w - h;
    const minY = ARENA_MIN_Y;
    const maxY = ARENA_MAX_Y;
    const step = def.size + 4;
    // quân là hình vuông -> trùng khi cả hai trục cùng gần hơn (tổng nửa cạnh + khe 2)
    const free = (x: number, y: number) => {
      if (this.inTerrain(x, y, def.size)) return false;
      for (const u of this.units) {
        if (!u.alive) continue;
        const m = (u.size + def.size) / 2 + 2;
        if (Math.abs(u.x - x) < m && Math.abs(u.y - y) < m) return false;
      }
      return true;
    };
    for (let ring = 0; ring <= 30; ring++) {
      const n = ring === 0 ? 1 : ring * 6;
      const a0 = this.rng() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const ang = a0 + (i / n) * Math.PI * 2;
        const x = clamp(cx + Math.cos(ang) * ring * step, minX, maxX);
        const y = clamp(cy + Math.sin(ang) * ring * step, minY, maxY);
        if (!free(x, y)) continue;
        const u = this.place(def, team, x, y);
        if (u && onRoad) this.roadToggle = team === 0 ? 1 : 0;
        return u;
      }
    }
    return null;
  }

  /** Tra cứu quân theo id (chỉ đọc, cập nhật mỗi đầu step). */
  get unitById(): ReadonlyMap<number, Unit> {
    return this.byId;
  }

  /** Mọi quân đã đặt (kể cả quân đã chết trong trận) — CHỈ ĐỌC; bảng thống kê cuối trận cần cả quân đã bị `step()` lọc khỏi `units`. */
  get allUnits(): readonly Unit[] {
    return this.roster;
  }

  count(team: Team): number {
    let n = 0;
    for (const u of this.units) if (u.alive && u.team === team) n++;
    return n;
  }

  /**
   * Trạng thái rút lui hồi phục của `u` (máy trạng thái 2 trạng thái lưu trên `retreatUntil`/`retreatReadyAt`). Trả hướng rút nếu tick này đang rút, null nếu đánh bình thường.
   * Đang rút: tiếp tục khi máu < 50% + chưa hết RETREAT_MAX_SEC + còn hướng rút; ngược lại kết thúc và khóa RETREAT_LOCKOUT_SEC.
   * Chưa rút: vào rút khi máu < 30%, hết khóa, còn đồng đội, KHÔNG đang miễn 100% sát thương (Protect/Mega: cứ đánh).
   */
  private updateRetreat(u: Unit, nowSec: number): { x: number; y: number } | null {
    // TANKER (class CHÍNH = 'tank', hiện Regigigas) và Pháp sư + Tanker (Lugia, `isPillarCaster`) KHÔNG rút lui: quay lưng khi đang giáp địch thì ăn đòn tầm xa mà không đánh trả, lỗ hơn cứ áp sát gây sát thương. Xóa cờ rút (nếu có) rồi đánh bình thường. Sát thủ (Dio) và quân tầm xa khác vẫn rút + nghỉ như cũ.
    if (u.classes?.[0] === 'tank' || isPillarCaster(u)) {
      u.retreatUntil = undefined;
      u.retreatRestUntil = undefined;
      return null;
    }
    if (u.retreatUntil !== undefined) {
      if (retreatShouldContinue(u)) {
        const d = retreatDir(u, this.units, this.obstacles, nowSec);
        // Hết RETREAT_MAX_SEC mà vẫn bị địch đuổi sát thì rút tiếp, nhưng tổng một lần rút <= RETREAT_CHASE_MAX_SEC (không chạy vòng vô tận)
        const chased = retreatChased(u, this.units) && nowSec < (u.retreatStartAt ?? u.retreatUntil) + RETREAT_CHASE_MAX_SEC;
        if ((nowSec < u.retreatUntil || chased) && d) return d;
      }
      u.retreatUntil = undefined;
      u.retreatRestUntil = undefined;
      u.retreatReadyAt = nowSec + RETREAT_LOCKOUT_SEC;
      return null;
    }
    if (retreatShouldStart(u, nowSec, this.units) && !isImmune(u, nowSec)) {
      const d = retreatDir(u, this.units, this.obstacles, nowSec);
      if (d) {
        u.retreatUntil = nowSec + RETREAT_MAX_SEC;
        u.retreatStartAt = nowSec;
        return d;
      }
    }
    return null;
  }

  start() {
    if (this.phase !== 'placing') return;
    if (this.count(0) === 0 || this.count(1) === 0) return;
    this.phase = 'fighting';
    if (ENABLE_SQUAD_ROLES) assignSquadRoles(this.units, this.rng); // Ý 3: Đội trưởng + Phẩm chất (rng seed -> replay tất định)
    this.assassinStrike = [false, false];
    this.rallyActive = [ENABLE_RALLY, ENABLE_RALLY];
    this.rallyBushes = [this.bushes.filter((b) => sideOf(b.x) === 0), this.bushes.filter((b) => sideOf(b.x) === 1)];
    for (const tm of [0, 1] as const) {
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (const u of this.units) {
        if (u.alive && u.team === tm) {
          sx += u.x;
          sy += u.y;
          n++;
        }
      }
      this.rallyPoint[tm] = n > 0 ? this.pushOutOfTerrain(sx / n, sy / n, 0) : { x: WORLD.wallX, y: WORLD.h / 2 };
      const mine = this.units.filter((u) => u.alive && u.team === tm);
      const sumDist = (b: { x: number; y: number }) => {
        let s = 0;
        for (const u of mine) s += Math.hypot(b.x - u.x, b.y - u.y);
        return s;
      };
      this.rallyBushes[tm] = this.rallyBushes[tm]
        .map((b) => ({ b, d: sumDist(b) }))
        .sort((p, q) => p.d - q.d)
        .slice(0, RALLY_MAX_BUSHES)
        .map((e) => e.b);
    }
    this.teamPlans = [NO_PLAN, NO_PLAN];
    this.pincerWingCounts = [null, null];
    this.ambushLockoutUntil = [0, 0];
    this.defendCounterUntil = [0, 0];
    for (const u of this.units) u.ambushBushId = undefined;
    this.obstacles = this.terrainObstacles.slice(); // đá cũ bị xóa nhưng địa hình giữ nguyên
    this.terrainNav?.routes.clear();
    this.meteors = [];
    this.slowZones = [];
    this.nextObstacleAt = 2;
    this.nextMeteorAt = METEOR_START_SEC;
    this.wallActive = false;
  }

  /**
   * Reset về trạng thái sau khi đã đặt xong quân: giữ nguyên quân và vị trí ban đầu (spawnX, spawnY),
   * hồi phục toàn bộ máu, năng lượng, hiệu ứng và đưa về phase placing có tường.
   */
  restartBattle() {
    this.obstacles = this.terrainObstacles.slice();
    this.terrainNav?.routes.clear();
    this.meteors = [];
    this.slowZones = [];
    this.nextMeteorAt = METEOR_START_SEC;
    this.restoreBushes(); // bụi bị thiên thạch phá trong trận thì mọc lại
    this.units = [...this.roster]; // đưa quân đã chết trong trận trở lại sân (step() đã lọc chúng khỏi units)
    for (const u of this.units) {
      revertSquadRole(u); // hoàn nguyên Đội trưởng/Phẩm chất trước khi đặt hp = maxHp (Bắt đầu lại sẽ bốc vai mới)
      resetBattleLevel(u);
      u.paceDmg = undefined;
      u.x = u.spawnX;
      u.y = u.spawnY;
      u.alive = true;
      u.hp = u.maxHp;
      u.mana = 0;
      u.cd = 0;
      u.skillCds = {};
      u.effects = [];
      u.chargingSkill = undefined;
      u.targetId = undefined;
      u.hurtUntil = undefined;
      u.smokeUntil = undefined;
      u.isMega = false;
      u.megaTransformingUntil = undefined;
      u.megaTransformStart = undefined;
      u.protectUntil = undefined;
      u.protectCharges = undefined;
      u.dragonDanceUntil = undefined;
      u.sacredSwordUntil = undefined;
      u.justiceHeartStacks = undefined;
      u.justiceHeartRemaining = undefined;
      u.clawUntil = undefined;
      u.retargetAt = undefined;
      u.orbitDir = undefined;
      u.rebirthUsed = undefined;
      u.slowStartPhase = undefined;
      u.mudaBarrageUntil = undefined;
      u.mudaNextHit = undefined;
      u.rrNextPunch = undefined;
      u.rrInitialHit = undefined;
      u.isTimeFrozen = undefined;
      u.timeFrozenUntil = undefined;
      u.dodgeFxAt = undefined;
      u.retreatUntil = undefined;
      u.retreatRestUntil = undefined;
      u.retreatReadyAt = undefined;
      u.auraSlow = undefined;
      u.bushId = undefined;
      u.revealUntil = undefined;
      u.ambushBushId = undefined;
      u.kyuremDrRemaining = undefined;
      u.statHp = u.maxHp;
      u.damageDealt = 0;
      u.damageTaken = 0;
      u.healingDone = 0;
      u.kills = 0;
      u.assists = 0;
      u.hitBy = undefined;
      u.safeguardRemaining = undefined;
      u.safeguardCharge = undefined;
      if (u.baseStats) {
        u.stats = { ...u.baseStats };
      }
    }
    this.timeStop = undefined;
    this.castEvents = [];
    this.deathEvents = [];
    this.phase = 'placing';
    this.wallActive = true;
    this.winner = null;
    this.tick = 0;
    // bụi cỏ giữ nguyên như địa hình (chỉ nút Địa hình mới đổi cả hai)
  }

  /** Xoá sạch toàn bộ quân trên sân và đặt lại trạng thái placing trống. */
  clearAll() {
    this.timeStop = undefined;
    this.obstacles = this.terrainObstacles.slice();
    this.terrainNav?.routes.clear();
    this.meteors = [];
    this.slowZones = [];
    this.restoreBushes();
    this.units = [];
    this.roster = [];
    this.castEvents = [];
    this.deathEvents = [];
    this.phase = 'placing';
    this.wallActive = true;
    this.winner = null;
    this.tick = 0;
    // bụi cỏ giữ nguyên như địa hình (chỉ nút Địa hình mới đổi cả hai)
  }

  /** Quân đã vào chỗ chờ chưa: có bụi cùng phía thì phải ĐANG trong bụi; đội không có bụi thì trong RALLY_POINT_RADIUS quanh điểm tập kết. Quân đang tự vệ tính là xong (không kéo tụt tỉ lệ). Quá RALLY_MAX_SEC thì thả bất kể. Trả true = THẢ. Thuần đọc, không rng. */
  private updateRally(tm: Team, nowSec: number): boolean {
    if (nowSec >= RALLY_MAX_SEC) return true;
    const p = this.rallyPoint[tm];
    const hasBush = this.rallyBushes[tm].length > 0;
    let total = 0;
    let ready = 0;
    for (const u of this.units) {
      if (!u.alive || u.team !== tm) continue;
      total++;
      if (hasBush ? u.bushId !== undefined : Math.hypot(u.x - p.x, u.y - p.y) <= RALLY_POINT_RADIUS) ready++; // quân đang bị áp sát mà CHƯA về tới chỗ thì không tính (đang vừa lùi vừa đánh), tránh thả cả đội sớm
    }
    return total === 0 || ready >= total * RALLY_QUORUM;
  }

  /** Quân thôi chờ ở pha tập hợp: đã mất máu, đang dính hiệu ứng (choáng/làm chậm) hoặc có địch trong RALLY_DEFEND_DIST (quét lưới địch quanh quân, không quét toàn bộ). */
  private rallyDefending(u: Unit): boolean {
    if (u.hp < u.maxHp || (u.effects !== undefined && u.effects.length > 0)) return true;
    const g = this.grids[1 - u.team];
    const span = Math.ceil(RALLY_DEFEND_DIST / CELL);
    const cx = cellX(u.x);
    const cy = cellY(u.y);
    for (let gy = Math.max(0, cy - span); gy <= Math.min(ROWS - 1, cy + span); gy++) {
      for (let gx = Math.max(0, cx - span); gx <= Math.min(COLS - 1, cx + span); gx++) {
        const cell = g[gy * COLS + gx];
        if (!cell) continue;
        for (const e of cell) {
          if (e.alive && Math.hypot(e.x - u.x, e.y - u.y) <= RALLY_DEFEND_DIST) return true;
        }
      }
    }
    return false;
  }

  reset() {
    this.clearAll();
  }

  /** Đánh dấu `target` đã chết và ghi sự kiện tử trận (cho VFX). Gọi nhiều lần vẫn chỉ ghi một lần. */
  killUnit(target: Unit, time: number) {
    if (!target.alive) return;
    if (tryRebirth(target)) {
      target.statHp = target.hp; // hồi sinh KHÔNG phải hồi máu: bỏ mốc cũ để thống kê không ghi +30% máu là "healingDone"
      // passive Resurrect (Ho-oh): sống lại thay vì chết, phát sự kiện cho VFX + chữ nổi
      this.castEvents.push({
        casterId: target.id,
        skillId: 'resurrect',
        skillName: 'Resurrect!',
        x1: target.x,
        y1: target.y,
        x2: target.x,
        y2: target.y,
        radius: 50,
        time,
      });
      return;
    }
    target.alive = false;
    if (this.currentActor && this.currentActor.team !== target.team) {
      tryVeteranLevelUp(this.currentActor, true);
    }
    onUnitDeathEscalation(target, this.currentActor, this.units, time);
    this.deathEvents.push({
      unitId: target.id,
      defId: target.defId,
      team: target.team,
      x: target.x,
      y: target.y,
      size: target.size,
      color: target.color,
      time,
    });
  }

  /**
   * Một tick mô phỏng (dt = 1/30s). Thứ tự: dọn sự kiện hết hạn + dựng lưới -> sinh/dọn chướng ngại vật -> với mỗi quân sống:
   * hồi chiêu/hiệu ứng/hồi máu mana -> tiến hóa Mega -> (choáng/gồng thì dừng) -> kết thúc tụ lực chiêu -> tung chiêu mới -> Dash
   * -> chọn mục tiêu + di chuyển + đánh thường; cuối tick: tách va chạm, đẩy khỏi đá, loại quân chết, xét thắng thua.
   */
  step(dt: number) {
    if (this.phase !== 'fighting') return;
    this.tick++;
    const nowSec = this.tick * dt;
    this.castEvents = this.castEvents.filter((e) => nowSec - e.time < (e.skillId === 'dragon_ascent' ? 1.5 : e.skillId === 'freeze_shock' ? 1.7 : 0.95) || (e.danger !== undefined && nowSec < e.danger.untilSec)); // sự kiện có vùng danger còn hiệu lực (vd Road Roller 4.6s) không bị dọn sớm; renderer vẫn lọc theo castMaxAge nên VFX không lặp // dragon_ascent: 0.85s bay lên + lao xuống, 0.55s nổ; freeze_shock: 0.95s + 0.65s nổ
    this.deathEvents = this.deathEvents.filter((e) => nowSec - e.time < 0.8);
    this.rebuildGrids();
    this.byId.clear();
    for (const e of this.units) {
      this.byId.set(e.id, e);
      e.statHp = e.hp > 0 ? e.hp : 0; // mốc máu đầu tick cho thống kê cuối trận (battleStats.ts)
    }
    this.peelCache = buildPeelCache(this.units, (e) => isImmune(e, nowSec));
    this.focusCount.clear();
    for (const a of this.units) {
      if (!a.alive || a.targetId === undefined) continue;
      this.focusCount.set(a.targetId, (this.focusCount.get(a.targetId) ?? 0) + 1);
    }
    this.auraSources.length = 0;
    this.dangerNowSec = nowSec;
    this.dangerScanTick = -1; // buộc quét lại ở lần hỏi đầu tick (castEvents vừa được lọc)
    const hasLiving: [boolean, boolean] = [false, false];
    const teamHp: [number, number] = [0, 0];
    const checkBush = this.bushesEnabled && this.bushes.length > 0;
    for (const e of this.units) {
      if (!e.alive) continue;
      hasLiving[e.team] = true;
      teamHp[e.team] += Math.max(0, e.hp);
      if (e.defId === 'black_kyurem') this.auraSources.push(e);
      e.bushId = checkBush ? findBushAt(this.bushGrid, e.x, e.y) : undefined;
    }
    applyLunarAura(this.units, dt);
    // Thống kê: hồi máu thụ động Lunar Aura (chưa có lượt của ai) ghi công cho Cresselia cùng đội còn sống
    flushStats(this.units, null, (healed) => this.units.find((c) => c.alive && c.team === healed.team && c.defId === 'cresselia'));

    // Sát thủ chờ đúng lúc (tactics.ts): khi đủ tín hiệu thì cả đội lao vào, chốt một lần (không quay lại chờ)
    for (const tm of [0, 1] as const) {
      if (this.rallyActive[tm] && this.updateRally(tm, nowSec)) {
        this.rallyActive[tm] = false;
        this.assassinStrike[tm] = true; // thả: cả đội cùng tiến qua luật giữ hàng sẵn có (hậu tuyến/sát thủ hết bị giữ)
      }
      if (!this.assassinStrike[tm] && assassinStrikeSignal(tm, this.units, this.castEvents, nowSec, (id) => this.byId.get(id))) {
        this.assassinStrike[tm] = true;
      }
      if (this.teamPlans[tm].kind === 'ambush' && shouldSpringAmbush(tm, this.units, this.bushById, this.assassinStrike[tm], nowSec, this.teamPlans[tm])) {
        this.teamPlans[tm] = { kind: 'none', band: -1, lockUntil: nowSec, evalAt: nowSec + PLAN_EVAL_INTERVAL };
        this.ambushLockoutUntil[tm] = nowSec + AMBUSH_LOCKOUT_SEC;
        clearAmbushPins(tm, this.units);
      }
      const prevKind = this.teamPlans[tm].kind;
      this.teamPlans[tm] = selectTeamPlan(tm, this.units, this.teamPlans[tm], nowSec, checkBush ? this.bushes : [], this.ambushLockoutUntil[tm], !this.rallyActive[tm] && this.hasDefensePoint(tm)); // kế hoạch đội (BLITZKRIEG, AMBUSH hoặc PINCER, chỉ một)
      if (this.teamPlans[tm].kind === 'ambush') {
        assignAmbushBushes(tm, this.units, this.bushes);
      } else if (prevKind === 'ambush') {
        clearAmbushPins(tm, this.units);
      }
      if (this.teamPlans[tm].kind === 'defend' && nowSec >= this.defendCounterUntil[tm]) {
        const counterPt = this.defensePointOf(tm); // phản công [2c]: địch lọt vào vùng thủ mà ta vượt trội tại chỗ thì cả đội xuất kích DEFEND_COUNTER_SEC giây
        if (counterPt && defendCounterReady(tm, counterPt, this.units)) this.defendCounterUntil[tm] = nowSec + DEFEND_COUNTER_SEC;
      }
      this.pincerWingCounts[tm] = this.teamPlans[tm].kind === 'pincer' ? pincerWings(tm, this.units) : null; // gọng kìm: đếm đồng đội mỗi cánh MỖI tick (trạng thái hiện tại, không rng)
    }

    // Chướng ngại vật: dọn cái hết hạn, đến hẹn thì sinh thêm (ưu tiên nơi đông quân)
    this.obstacles = this.obstacles.filter((o) => nowSec < o.expireAt);
    if (this.slowZones.length > 0) this.slowZones = this.slowZones.filter((z) => nowSec < z.expireAt);
    if (!this.randomEventsEnabled) {
      this.nextObstacleAt = nowSec + OBSTACLE_INTERVAL_MIN; // đang tắt: dời lịch (không dùng rng) để bật lại không sinh dồn ngay
    } else if (nowSec >= this.nextObstacleAt) {
      this.spawnObstacle(nowSec);
      this.nextObstacleAt = nowSec + OBSTACLE_INTERVAL_MIN + this.rng() * OBSTACLE_INTERVAL_VAR;
    }

    // Sự kiện thiên thạch ngẫu nhiên rơi từ trên trời
    this.meteors = this.meteors.filter((m) => nowSec < m.expireAt);
    if (!this.randomEventsEnabled) {
      this.nextMeteorAt = Math.max(this.nextMeteorAt, nowSec + METEOR_INTERVAL_MIN); // đang tắt: luôn cách >= 6s nên `meteorSpreadFactor` (giãn đội trước 1.5s) không kích hoạt vô ích; không dùng rng
    } else {
      // Cổng chênh quân (Phiên 256): chỉ rơi khi chênh quân đủ lớn (hoặc ngoại lệ 1-3 vs 7-9); chênh càng nhiều càng dày (nhiều viên/đợt) và càng nhanh (chu kỳ ngắn)
      const armyCountTeam0 = this.count(0);
      const armyCountTeam1 = this.count(1);
      if (!isMeteorAllowedByArmyGap(armyCountTeam0, armyCountTeam1)) {
        this.nextMeteorAt = Math.max(this.nextMeteorAt, nowSec + METEOR_GAP_RECHECK_SEC); // bị chặn: dời lịch (không dùng rng) để cổng mở lại không sinh dồn ngay và `meteorSpreadFactor` không giãn đội vô ích
      } else if (nowSec >= this.nextMeteorAt) {
        const gapSeverity = meteorGapSeverity(armyCountTeam0, armyCountTeam1);
        const meteorsThisWave = (nowSec >= METEOR_DOUBLE_AFTER_SEC ? 2 : 1) + Math.round(gapSeverity * METEOR_GAP_EXTRA_MAX); // sau 2 phút: 2 viên gốc (spawnMeteor tự tránh đẻ trùng viên vừa sinh) + thêm viên theo độ chênh
        for (let waveIndex = 0; waveIndex < meteorsThisWave; waveIndex++) this.spawnMeteor(nowSec);
        const timeBasedInterval = (METEOR_INTERVAL_MIN + this.rng() * METEOR_INTERVAL_VAR) * meteorIntervalScale(nowSec);
        const gapIntervalScale = 1 - (1 - METEOR_GAP_INTERVAL_MIN_SCALE) * gapSeverity;
        this.nextMeteorAt = nowSec + Math.max(METEOR_GAP_INTERVAL_FLOOR, timeBasedInterval * gapIntervalScale);
      }
    }
    for (const m of this.meteors) {
      if (nowSec >= m.landAt && !m.landed) {
        m.landed = true;
        this.resolveMeteorImpact(m, nowSec);
      }
    }

    // Time Stop / Road Roller của Dio: vòm hết hạn thì xoá (kiểm tra 1 lần/tick, không phụ thuộc quân nào)
    if (this.timeStop && nowSec >= this.timeStop.until) this.timeStop = undefined;

    // Giãn đội hình khi thiên thạch đang cảnh báo/sắp sinh (tactics.ts): 1 = bình thường (co cụm), tối đa SPREAD_MAX; tính 1 lần/tick cho cả hai đội
    flushStats(this.units, null); // sát thương môi trường (thiên thạch...) trước các lượt: chỉ tính damageTaken
    const pace = paceAt(nowSec); // nhịp trận 3 hồi (B28 Bước 3): thuần hàm của nowSec, không rng
    const underdog = [underdogBonus(teamHp[0], teamHp[1]), underdogBonus(teamHp[1], teamHp[0])] as const;
    for (const pu of this.units) pu.paceDmg = pace.damage * underdog[pu.team].damage * levelDamageMult(pu); // hồi 3 + bù yếu thế + cấp trận (Lv1..3), boostOutgoing đọc
    let statActor: Unit | null = null; // quân đang có lượt, để ghi công thay đổi máu cho đúng người (battleStats.ts)
    this.currentActor = null;
    const spread = meteorSpreadFactor(this.meteors, this.nextMeteorAt, nowSec);
    // Theo đội: thêm giãn khi chiêu AoE của đội kia đang có vùng danger (castEvents.danger); lấy max với giãn do thiên thạch
    const spreadByTeam = [
      Math.max(spread, dangerSpreadFactor(0, this.castEvents, nowSec)),
      Math.max(spread, dangerSpreadFactor(1, this.castEvents, nowSec)),
    ];

    for (const u of this.units) {
      if (!u.alive) continue;

      // Ngưng đọng thời gian: mốc `timeFrozenUntil` do Dio đặt một lần lúc tung chiêu (chỉ kẻ địch trong vòm). Trạng thái này độc lập
      // với vị trí hiện tại (bị đẩy ra khỏi vòm vẫn đóng băng), với chiêu Dio khác và với stun/hiệu ứng: chỉ hết khi hết thời gian.
      if (u.timeFrozenUntil !== undefined && nowSec < u.timeFrozenUntil) {
        u.isTimeFrozen = true;
        continue; // Bị đóng băng hoàn toàn: dừng hồi chiêu, hồi máu, di chuyển, đánh
      }
      u.isTimeFrozen = false;
      // Thống kê: dồn thay đổi máu của lượt trước cho quân trước đó, rồi chuyển lượt sang u (quân đóng băng ở trên không có lượt nên không vào đây)
      flushStats(this.units, statActor, undefined, nowSec);
      if (statActor) {
        tryVeteranLevelUp(statActor, false);
        statActor.paceDmg = pace.damage * underdog[statActor.team].damage * levelDamageMult(statActor);
      }
      statActor = u;
      this.currentActor = u;
      u.timeFrozenUntil = undefined;
      const uSpeed = pace.speed * underdog[u.team].speed;
      const uRegen = pace.regen * underdog[u.team].regen;

      updatePassive(u, nowSec, dt); // passive theo thời gian (Slow Start của Regigigas, Justice Heart của Keldeo)

      // Liên hoàn đấm Muda Muda của Dio:
      updateDioMuda(this, u, nowSec);
      if (u.mudaBarrageUntil && nowSec < u.mudaBarrageUntil) {
        // Bị choáng thì ngắt Muda ngay (hiệu ứng choáng được xử lý ở luồng thường bên dưới)
        if (u.effects?.some((ef) => ef.type === 'stun')) {
          endDioMuda(this, u, nowSec);
        } else {
          // Đang đứng đấm: hồi chiêu, hồi máu, hồi mana vẫn chạy (trước đây `continue` làm Muda liên tục đóng băng mọi hồi chiêu và không bao giờ tung được chiêu)
          u.cd = Math.max(0, u.cd - dt * uSpeed * levelAtkSpeedMult(u));
          if (u.skillCds) {
            const regenMult = uRegen * levelRegenMult(u);
            for (const k in u.skillCds) u.skillCds[k] = Math.max(0, u.skillCds[k] - dt * regenMult);
          }
          if (u.stats.hpRegen > 0 && u.hp < u.maxHp) {
            u.hp = Math.min(u.maxHp, u.hp + (u.stats.hpRegen / 5) * dt);
            u.statHp = u.hp; // hồi tự nhiên không tính vào healingDone
          }
          if (u.maxMana > 0 && u.stats.manaRegen > 0 && u.mana < u.maxMana) {
            u.mana = Math.min(u.maxMana, u.mana + (u.stats.manaRegen / 5) * dt * uRegen * levelRegenMult(u));
          }
          // Chiêu đủ mana + hết hồi (Time Stop, Road Roller) được phép ngắt Muda; chiêu tụ lực thì kết thúc Muda để vào luồng tụ lực
          castReadySkills(this, u, nowSec);
          if (u.chargingSkill) endDioMuda(this, u, nowSec);
          else continue; // Đang đứng thi triển liên hoàn đấm
        }
      }
      u.cd = Math.max(0, u.cd - dt * uSpeed * levelAtkSpeedMult(u));
      if (u.kyuremDrRemaining !== undefined) {
        u.kyuremDrRemaining = u.kyuremDrRemaining > dt ? u.kyuremDrRemaining - dt : undefined;
      }
      if (u.safeguardRemaining !== undefined) {
        u.safeguardRemaining = u.safeguardRemaining > dt ? u.safeguardRemaining - dt : undefined;
      }
      if (u.skillCds) {
        const regenMult = uRegen * levelRegenMult(u);
        for (const k in u.skillCds) {
          u.skillCds[k] = Math.max(0, u.skillCds[k] - dt * regenMult);
        }
      }

      // Cập nhật hiệu ứng trạng thái (choáng / làm chậm) + aura làm chậm (Black Kyurem)
      let isStunned = false;
      u.auraSlow = computeAuraSlow(u, this.auraSources); // chỉ Black Kyurem mới là nguồn nên truyền danh sách đã lọc (cùng kết quả, không quét toàn bộ quân)
      let speedMult = 1.0 - u.auraSlow;
      if (u.effects && u.effects.length > 0) {
        for (const ef of u.effects) {
          ef.duration -= dt;
          if (ef.type === 'stun') isStunned = true;
          if (ef.type === 'slow' && ef.value) speedMult *= (1 - ef.value);
        }
        u.effects = u.effects.filter((ef) => ef.duration > 0);
      }
      speedMult *= uSpeed * avengerMoveMult(u, nowSec); // nhịp trận hồi 2 + bù yếu thế + báo thù khi Đội trưởng chết
      if (this.slowZones.length > 0) speedMult *= slowZoneMult(this.slowZones, u.x, u.y, nowSec); // hố thiên thạch: chạy chậm trong vùng (B27)

      // Hồi máu & hồi mana mỗi 5 giây
      if (u.stats.hpRegen > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + (u.stats.hpRegen / 5) * dt);
        u.statHp = u.hp; // hồi tự nhiên không tính vào healingDone
      }
      if (u.maxMana > 0 && u.stats.manaRegen > 0 && u.mana < u.maxMana) {
        u.mana = Math.min(u.maxMana, u.mana + (u.stats.manaRegen / 5) * dt * uRegen * levelRegenMult(u));
      }

      // Tiến hóa Mega (Charizard, Rayquaza): kích hoạt/bộc phát/gồng 2s, xem skills/megaEvolution.ts. Đang gồng thì không di chuyển, đánh hay tung chiêu
      if (updateMegaEvolution(this, u, nowSec)) continue;

      if (isStunned) {
        u.chargingSkill = undefined; // Choáng làm ngắt kỹ năng đang tụ lực
        continue; // Đang bị choáng -> đứng yên không di chuyển/đánh/chiêu
      }

      // Đang tụ lực / phóng chiêu: hết thời gian tụ lực thì áp hiệu ứng (xem skills/); trong lúc đó đứng yên, không di chuyển/đánh thường
      if (u.chargingSkill) {
        u.chargingSkill.remaining -= dt;
        if (u.chargingSkill.skillId === 'road_roller') {
          updateRoadRollerCharge(this, u, nowSec, dt);
        }
        if (u.chargingSkill.remaining <= 0) {
          resolveChargedSkill(this, u, nowSec);
          u.chargingSkill = undefined;
        }
        continue;
      }

      // Né thiên thạch bằng Dash / Teleport / Protect khẩn cấp nếu đang trong vùng nguy hiểm
      if (this.meteors.length > 0) {
        tryMeteorSkillEvasion(this, u, nowSec, this.meteors);
      }

      // Thi triển kỹ năng khi đủ mana & hồi chiêu (mỗi chiêu một module trong skills/), rồi Dash/Blink (chiêu chung, tách riêng để không cướp mana chiêu đắt)
      castReadySkills(this, u, nowSec);
      updateDash(this, u, nowSec);

      // Kiểm tra xu hướng né vùng thiên thạch rơi cho tất cả các nhân vật
      const meteorAvoid = this.meteors.length > 0 ? getMeteorAvoidanceVector(u, this.meteors, nowSec) : null;
      if (meteorAvoid && meteorAvoid.inDanger) {
        const avoidStep = u.stats.moveSpeed * speedMult * dt;
        u.x = clampX(u.x + meteorAvoid.vx * avoidStep, u.size);
        u.y = clampY(u.y + meteorAvoid.vy * avoidStep, u.size);
        continue; // Đang chạy thoát khỏi vùng thiên thạch rơi
      }

      // Né CHỦ ĐỘNG vùng danger của chiêu AoE địch (B1, tactics.ts dangerAvoidDir): đang đứng trong vùng thì chạy ra. Bỏ qua quân miễn 100% sát thương (không cần né) và quân vừa bắt đầu tụ lực. Thiên thạch (khối trên) vẫn ưu tiên hơn.
      if (this.dangerActive && !u.chargingSkill && !isImmune(u, nowSec)) {
        const dangerAvoid = dangerAvoidDir(u, this.castEvents, nowSec);
        if (dangerAvoid) {
          const dangerStep = u.stats.moveSpeed * speedMult * dt;
          u.x = clampX(u.x + dangerAvoid.x * dangerStep, u.size);
          u.y = clampY(u.y + dangerAvoid.y * dangerStep, u.size);
          continue;
        }
      }

      // Pha tập hợp đầu trận: chưa thả và chưa bị áp sát/dính đòn thì đi tới bụi gần nhất (hoặc điểm tập kết) với tốc độ gốc rồi đứng chờ; né thiên thạch/danger ở trên vẫn ưu tiên hơn
      if (this.rallyActive[u.team]) {
        const rallyFight = this.rallyDefending(u); // bị áp sát/dính đòn: vẫn lùi về điểm tập kết nhưng đánh trả (không lao lên)
        const rb = nearestBush(this.rallyBushes[u.team], u.x, u.y);
        const gx = rb ? rb.x : this.rallyPoint[u.team].x;
        const gy = rb ? rb.y : this.rallyPoint[u.team].y;
        const rd = Math.hypot(gx - u.x, gy - u.y);
        if (rb ? u.bushId === undefined : rd > RALLY_POINT_RADIUS) {
          const rNav = this.terrainNav ? navSteer(this.terrainNav, u.id, u.x, u.y, gx, gy, this.tick) : null;
          const rStep = Math.min(u.stats.moveSpeed * speedMult * dt, rd);
          const rx = clampX(u.x + (rNav ? rNav.x : (gx - u.x) / (rd || 0.0001)) * rStep, u.size);
          const ry = clampY(u.y + (rNav ? rNav.y : (gy - u.y) / (rd || 0.0001)) * rStep, u.size);
          if (!entersMeteorZone(rx, ry, u.size, this.meteors, nowSec) && (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, rx, ry, this.castEvents, nowSec))) {
            u.x = rx;
            u.y = ry;
          }
        }
        if (rallyFight) {
          const ft = this.pickTarget(u, nowSec);
          u.targetId = ft ? ft.id : undefined;
          if (ft && u.cd <= 0 && Math.hypot(ft.x - u.x, ft.y - u.y) <= u.stats.attackRange + (u.size + ft.size) / 2) performBasicAttack(this, u, ft, nowSec);
        }
        continue;
      }

      const t = this.pickTarget(u, nowSec);
      u.targetId = t ? t.id : undefined;
      if (this.teamPlans[u.team].kind === 'ambush' && checkBush && u.ambushBushId !== undefined) {
        const ab = this.bushById.get(u.ambushBushId);
        if (ab) {
          const bait = isAmbushBait(u);
          if (bait || u.bushId !== ab.id) {
            const gx = bait ? clampX(ab.x + (u.team === 0 ? 1 : -1) * (ab.r + u.size / 2 + AMBUSH_BAIT_MARGIN), u.size) : ab.x;
            const gy = bait ? clampY(ab.y, u.size) : ab.y;
            const bdx = gx - u.x;
            const bdy = gy - u.y;
            const bd = Math.hypot(bdx, bdy);
            if (bd > 6) {
              const bStep = Math.min(u.stats.moveSpeed * speedMult * dt, bd);
              const bx = clampX(u.x + (bdx / bd) * bStep, u.size);
              const by = clampY(u.y + (bdy / bd) * bStep, u.size);
              if (!entersMeteorZone(bx, by, u.size, this.meteors, nowSec) && (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, bx, by, this.castEvents, nowSec))) {
                u.x = bx;
                u.y = by;
              }
            }
          }
          if (bait && t && u.cd <= 0 && Math.hypot(t.x - u.x, t.y - u.y) <= u.stats.attackRange + (u.size + t.size) / 2) {
            performBasicAttack(this, u, t, nowSec);
          }
          continue;
        }
      }
      if (!t) {
        // Fallback bụi cỏ (B20.2): còn địch sống nhưng tất cả đang ẩn -> tiến về tâm bụi gần nhất
        if (checkBush && hasLiving[1 - u.team]) {
          const b = nearestBush(this.bushes, u.x, u.y);
          if (b) {
            const bdx = b.x - u.x;
            const bdy = b.y - u.y;
            const bd = Math.hypot(bdx, bdy);
            if (bd > 6) {
              const bStep = Math.min(u.stats.moveSpeed * speedMult * dt, bd);
              const bx = clampX(u.x + (bdx / bd) * bStep, u.size);
              const by = clampY(u.y + (bdy / bd) * bStep, u.size);
              if (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, bx, by, this.castEvents, nowSec)) {
                u.x = bx;
                u.y = by;
              }
            }
          }
        }
        continue;
      }
      const dx = t.x - u.x;
      const dy = t.y - u.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      const reach = u.stats.attackRange + (u.size + t.size) / 2;
      const isMelee = u.stats.attackRange < MELEE_MAX_RANGE || MELEE_WALKER_DEFS.has(u.defId);
      const contact = (u.size + t.size) / 2 + MELEE_CONTACT_PAD; // khoảng cách tâm-tâm khi cận chiến áp sát
      // Rút lui hồi phục (tactics.ts): máu thấp thì lùi về đồng đội/xa địch, vẫn đánh thường nếu mục tiêu còn trong tầm. (Recover tự tung ở castReadySkills phía trên khi máu < 50% và đủ mana.)
      const rdir = this.updateRetreat(u, nowSec);
      if (rdir) {
        const rs = u.stats.moveSpeed * speedMult * dt;
        const rtX = clampX(u.x + rdir.x * rs, u.size);
        const rtY = clampY(u.y + rdir.y * rs, u.size);
        // Bước rút cũng không được VÀO vùng danger (nếu không: rút vào -> khối né đầu tick đẩy ra -> rút vào... rung ở biên vùng). Bị chặn thì đứng yên tick này.
        if (!this.dangerActive || !entersDangerZone(u, rtX, rtY, this.castEvents, nowSec)) {
          u.x = rtX;
          u.y = rtY;
        }
        if (dist <= reach && u.cd <= 0) performBasicAttack(this, u, t, nowSec);
        continue;
      }
      if (dist <= reach) {
        if (isMelee) {
          // Cận chiến: cùng một luật với lúc tiến (đi thẳng vào mục tiêu) nên ở ranh giới tầm đánh không đổi hướng mỗi tick (hết rung), và áp sát tới chạm thân
          if (dist > contact) {
            const meleeSpeed = (u.dragonDanceUntil && nowSec < u.dragonDanceUntil) ? 1.25 : 1.0;
            const mNav = this.terrainNav ? navSteer(this.terrainNav, u.id, u.x, u.y, t.x, t.y, this.tick) : null; // địch trong tầm nhưng nằm sau núi/sông: vòng qua lối đi
            const mStep = Math.min(u.stats.moveSpeed * speedMult * meleeSpeed * dt, dist - contact);
            const mvx = clampX(u.x + (mNav ? mNav.x : dx / dist) * mStep, u.size);
            const mvy = clampY(u.y + (mNav ? mNav.y : dy / dist) * mStep, u.size);
            if (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, mvx, mvy, this.castEvents, nowSec)) {
              u.x = mvx;
              u.y = mvy;
            }
          }
        } else if (!isPillarCaster(u) || pillarShouldKite(dist, reach, u.maxHp > 0 ? u.hp / u.maxHp : 1)) {
          // Tầm xa: orbit + kiting giữ đòn đánh sát mép tầm (xem rangedOrbit.ts). Pháp sư + Tanker (Lugia) chỉ vào khối này khi bị ép sát hoặc máu thấp (pillarShouldKite), còn lại đứng trụ tại chỗ và vẫn đánh thường ngay dưới
          // Khi hai bên đối đầu trực diện theo phương ngang (|dy| nhỏ), thêm độ lệch góc để vector tiếp tuyến luôn có lực xoay thoát khỏi trục ngang
          const effDy = Math.abs(dy) < 8 ? (u.id % 2 === 0 ? 12 : -12) : dy;
          const effDist = Math.hypot(dx, effDy) || dist;
          const tangentX = -effDy / effDist;
          const tangentY = dx / effDist;
          const orbitDir = this.pickOrbitDir(u, tangentY);
          const crowd = this.enemyCrowdPush(u, t.id, CROWD_RADIUS);
          const move = rangedMove({
            tangentX,
            tangentY,
            orbitDir,
            toTargetX: dx,
            toTargetY: dy,
            dist,
            reach,
            x: u.x,
            size: u.size,
            edgeY: edgeInward(u.y),
            crowdPushX: crowd.x,
            crowdPushY: crowd.y,
          });
          const rangedDanceMult = (u.dragonDanceUntil && nowSec < u.dragonDanceUntil) ? 1.25 : 1.0;
          const rangedStep = u.stats.moveSpeed * speedMult * rangedDanceMult * move.speedFrac * dt;
          let mvX = move.dirX * rangedStep;
          let mvY = move.dirY * rangedStep;
          // Giãn đội hình (tactics.ts): thiên thạch sắp rơi thì tản khỏi đồng đội, chỉ khi vị trí mới còn trong tầm đánh (OUTER_GUARD_FRAC)
          const sp = allySpreadPush(u, this.units, spreadByTeam[u.team]);
          if (sp) {
            const ss = u.stats.moveSpeed * speedMult * rangedDanceMult * dt * SPREAD_STEP_FRAC;
            if (Math.hypot(t.x - (u.x + mvX + sp.x * ss), t.y - (u.y + mvY + sp.y * ss)) <= reach * OUTER_GUARD_FRAC) {
              mvX += sp.x * ss;
              mvY += sp.y * ss;
            }
          }
          // Che chắn (peel): hậu tuyến bị áp sát thì rút về tiền tuyến, nhưng chỉ khi bước rút vẫn nằm trong tầm đánh (OUTER_GUARD_FRAC) để không văng khỏi tầm
          const flee = peelRetreatDir(u, this.units);
          if (flee) {
            const fs = u.stats.moveSpeed * speedMult * rangedDanceMult * dt;
            const fx = u.x + flee.x * fs;
            const fy = u.y + flee.y * fs;
            if (Math.hypot(t.x - fx, t.y - fy) <= reach * OUTER_GUARD_FRAC && !entersMeteorZone(fx, fy, u.size, this.meteors, nowSec) && !(this.dangerActive && entersDangerZone(u, fx, fy, this.castEvents, nowSec))) {
              mvX = flee.x * fs;
              mvY = flee.y * fs;
            }
          }
          // Tầm xa trong tầm đánh: orbit/kiting/giãn không được bước vào vùng danger (cùng lý do với nhánh tiến quân); bị chặn thì đứng yên tick này và vẫn đánh thường
          const rgX = clampX(u.x + mvX, u.size);
          const rgY = clampY(u.y + mvY, u.size);
          if (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, rgX, rgY, this.castEvents, nowSec)) {
            u.x = rgX;
            u.y = rgY;
          }

        }

        // Đòn đánh thường: xem basicAttack.ts
        if (u.cd <= 0) performBasicAttack(this, u, t, nowSec);
      } else {
        // Thế thủ (B23 [2b], defendHold.ts): đội ở kế hoạch 'defend' mà địch còn xa thì lùi/đi về điểm thủ (cổ chai) rồi đứng chờ; địch vào gần thì rơi xuống luật tiến quân cũ. Cùng kiểm thiên thạch/danger như các nhánh di chuyển khác.
        // Nếu mục tiêu đã lọt qua sau điểm thủ (địch đi đường vòng/bọc hậu), thôi giữ cổ chai để quay lại đánh trả.
        const rawDefendPt = this.teamPlans[u.team].kind === 'defend' && nowSec >= this.defendCounterUntil[u.team] ? this.defensePointOf(u.team) : null;
        const chokeBreached = rawDefendPt && (u.team === 0 ? t.x < rawDefendPt.x - 10 : t.x > rawDefendPt.x + 10);
        const defendPt0 = rawDefendPt && !chokeBreached ? rawDefendPt : null;
        // Tiền tuyến giữ cửa cổ chai, hậu tuyến lùi sau cổ chai (né địa hình/đá cứng, defendHold.ts)
        const roleAnchor = defendPt0 ? defendRoleAnchor(u, defendPt0, this.obstacles, nowSec) : null;
        const defendPt = roleAnchor ? { x: clampX(roleAnchor.x, u.size), y: clampY(roleAnchor.y, u.size) } : defendPt0;
        if (defendPt) {
          const holdRadius = isFrontline(u) ? DEFEND_FRONT_HOLD_RADIUS : DEFEND_HOLD_RADIUS;
          const holdMode = defendHoldMode(u.x, u.y, defendPt, dist, reach, holdRadius);
          if (holdMode === 'stay') continue;
          if (holdMode === 'go') {
            const hdx = defendPt.x - u.x;
            const hdy = defendPt.y - u.y;
            const hd = Math.hypot(hdx, hdy) || 0.0001;
            const hNav = this.terrainNav ? navSteer(this.terrainNav, u.id, u.x, u.y, defendPt.x, defendPt.y, this.tick) : null;
            const hStep = Math.min(u.stats.moveSpeed * speedMult * dt, hd);
            const hnx = clampX(u.x + (hNav ? hNav.x : hdx / hd) * hStep, u.size);
            const hny = clampY(u.y + (hNav ? hNav.y : hdy / hd) * hStep, u.size);
            if (!entersMeteorZone(hnx, hny, u.size, this.meteors, nowSec) && (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, hnx, hny, this.castEvents, nowSec))) {
              u.x = hnx;
              u.y = hny;
            }
            continue;
          }
        }
        // Ally Spacing (Flocking separation): giữ khoảng cách cá nhân với đồng đội, tản hai cánh bao vây địch
        let spX = 0;
        let spY = 0;
        const cx = cellX(u.x);
        const cy = cellY(u.y);
        const g = this.grids[u.team];
        // Số ô quét mỗi phía = khoảng giãn lớn nhất cần thấy (size_u + MAX_UNIT_SIZE)*1.5*spread chia CELL, làm tròn lên (trước đây cố định 1 ô -> mù đồng đội xa hơn ~48-96px, nhất là khi spread 1.6).
        const span = Math.ceil(((u.size + MAX_UNIT_SIZE) * 1.5 * spreadByTeam[u.team]) / CELL);
        for (let gy = Math.max(0, cy - span); gy <= Math.min(ROWS - 1, cy + span); gy++) {
          for (let gx = Math.max(0, cx - span); gx <= Math.min(COLS - 1, cx + span); gx++) {
            const cell = g[gy * COLS + gx];
            if (!cell) continue;
            for (const ally of cell) {
              if (ally.id === u.id || !ally.alive) continue;
              const adx = u.x - ally.x;
              let ady = u.y - ally.y;
              // Nếu hai đồng đội thẳng hàng ngang (|ady| < 8), thêm độ lệch dọc để tản cánh, không chen chúc cùng 1 làn
              if (Math.abs(ady) < 8) {
                ady = u.id > ally.id ? 10 : -10;
              }
              // Vùng giãn cách đội hình tự nhiên (personal space ~40px) giúp quân dàn rộng trên toàn bộ chiều cao sàn đấu
              const personalSpace = (u.size + ally.size) * 1.5 * spreadByTeam[u.team]; // > 1 khi thiên thạch sắp rơi hoặc chiêu AoE của địch đang cảnh báo -> giãn rộng hơn
              if (adx >= personalSpace || adx <= -personalSpace || ady >= personalSpace || ady <= -personalSpace) continue;
              const adist2 = adx * adx + ady * ady;
              if (adist2 > 0.000001 && adist2 < personalSpace * personalSpace) {
                const adist = Math.sqrt(adist2);
                const push = (personalSpace - adist) / personalSpace;
                spX += (adx / adist) * push;
                spY += (ady / adist) * push;
              }
            }
          }
        }

        // Flanking: Bọc sườn mở rộng tự nhiên (độ lệch đến 75px), giúp đội hình dàn trải đều, không co cụm ở giữa
        // Gọng kìm (kế hoạch đội 'pincer', tactics.ts): mọi quân đang tiến đều bọc sườn, chọn cánh (trên/dưới tâm địch) ÍT đồng đội hơn thay vì chẵn/lẻ id; cùng số hạng bọc sườn, trần PINCER_FLANK_MAX_MULT
        const pincerWing = this.pincerWingCounts[u.team];
        // B17: gọng kìm có TRUNG TÂM giữ chân (tiền tuyến đi thẳng giữ trục giữa, không bọc sườn); chỉ còn quân CÁNH bọc sườn. Đội không có quân cánh nào (toàn tiền tuyến) thì giữ luật cũ: mọi quân bọc sườn.
        const pincerCenter = pincerWing !== null && pincerWing.upper + pincerWing.lower > 0 && isPincerCenter(u);
        const shouldFlank = pincerWing !== null ? !pincerCenter : u.id % 2 === 1;
        let flX = 0;
        let flY = 0;
        if (shouldFlank) {
          let flankSide: number = pincerWing ? pincerFlankSide(u, pincerWing) : u.y < t.y ? -1 : 1; // gọng kìm: flankSide = chiều DỌC mong muốn (-1 lên, +1 xuống)
          if ((u.y <= ARENA_MIN_Y + 16 && flankSide < 0) || (u.y >= ARENA_MAX_Y - 16 && flankSide > 0)) {
            flankSide = -flankSide; // Tránh cọ vào mép map trên/dưới
          }
          const pdx = -dy / dist;
          const pdy = dx / dist;
          const orient = pincerWing && pdy < 0 ? -1 : 1; // gọng kìm: lật vector vuông góc để thành phần y cùng dấu với cánh đã chọn (luật cũ giữ nguyên)
          const currentOffset = Math.abs(u.y - (pincerWing ? pincerWing.pivotY : t.y));
          const flankSpreadFactor = Math.max(0, 1 - currentOffset / (pincerWing ? PINCER_FLANK_SPREAD : 75));
          const flankWeight = Math.min(pincerWing ? PINCER_FLANK_MAX_MULT : 0.45, (dist - reach) / (reach * 2)) * flankSpreadFactor;
          flX = pdx * flankSide * orient * flankWeight;
          flY = pdy * flankSide * orient * flankWeight;
        }

        const moveX0 = (dx / dist) * 0.75 + flX * 0.55 + spX * 0.55;
        const moveY0 = (dy / dist) * 0.75 + flY * 0.55 + spY * 0.55;
        // Sát thủ (Dio): đi vòng rìa cụm địch rồi mới lao vào (xem assassin.ts), thay vì đi thẳng vào trung tâm
        const asn = isAssassin(u) ? assassinApproachDir(this.units, u, t, dist, reach) : null;
        // Địa hình (terrain.ts): đường thẳng tới mục tiêu bị núi/sông chắn thì đi theo đường A* quanh vật cản; navSteer trả null khi không bị chắn -> giữ nguyên luật đi cũ
        const navDir = this.terrainNav ? navSteer(this.terrainNav, u.id, u.x, u.y, t.x, t.y, this.tick) : null;
        const moveX = navDir ? navDir.x : asn ? asn.x + spX * 0.3 : moveX0;
        const moveY = navDir ? navDir.y : asn ? asn.y + spY * 0.3 : moveY0;
        const mlen = Math.hypot(moveX, moveY) || 1;
        const ddSpeed = (u.dragonDanceUntil && nowSec < u.dragonDanceUntil) ? 1.25 : 1.0;
        const baseStep = Math.min(u.stats.moveSpeed * speedMult * ddSpeed * dt, dist - (isMelee ? contact : reach * RANGED_HOLD_FRAC));
        // Hậu tuyến (Pháp sư/Xạ thủ/Hỗ trợ) không tiến quá gần mục tiêu hơn tiền tuyến đồng đội + khoảng đệm (xem tactics.ts)
        const teamStrike = this.assassinStrike[u.team];
        const holdFree = teamStrike || blitzkriegReleasesHold(this.teamPlans[u.team], u); // B18: kế hoạch Blitzkrieg THẢ giữ hàng của mũi nhọn (sát thủ/đấu sĩ) để xông vào dải yếu; hậu tuyến thuần vẫn giữ hàng sau tiền tuyến
        const asnHold = isAssassin(u) && !holdFree ? assassinHoldDistance(u, t, this.units, false) : null;
        // B20.4: sát thủ chờ `assassinStrike` nép vào bụi gần nhất (nếu đã trong bụi thì đứng yên chờ)
        if (checkBush && asnHold !== null) {
          if (u.bushId !== undefined) continue;
          const hideBush = assassinWaitBush(u, t, asnHold, this.bushes, BACKLINE_RETREAT_SLACK);
          if (hideBush) {
            const bdx = hideBush.x - u.x;
            const bdy = hideBush.y - u.y;
            const bd = Math.hypot(bdx, bdy);
            if (bd > 1) {
              const bStep = Math.min(u.stats.moveSpeed * speedMult * ddSpeed * dt, bd);
              const bx = clampX(u.x + (bdx / bd) * bStep, u.size);
              const by = clampY(u.y + (bdy / bd) * bStep, u.size);
              if (!entersMeteorZone(bx, by, u.size, this.meteors, nowSec) && (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, bx, by, this.castEvents, nowSec))) {
                u.x = bx;
                u.y = by;
              }
            }
            continue;
          }
        }
        const backHold = backlineHoldDistance(u, t, this.units, holdFree);
        const hold = backHold ?? asnHold ?? pincerWingHoldDistance(u, t, this.units, teamStrike, pincerWing !== null && pincerWing.upper + pincerWing.lower > 0); // cánh gọng kìm tập kết ở sườn tới khi trung tâm giao chiến (B17)
        const step = hold === null ? baseStep : Math.max(0, Math.min(baseStep, dist - hold));
        // Hậu tuyến đứng lố phía trước tiền tuyến (ví dụ lúc đặt quân) thì tự lùi về đường giữ thay vì đứng yên (tactics.ts backlineRetreatDistance); lùi thẳng ra xa mục tiêu
        const backOver = backHold !== null ? Math.max(0, backHold - BACKLINE_RETREAT_SLACK - dist) : 0;
        const asnOver = asnHold !== null ? Math.max(0, asnHold - BACKLINE_RETREAT_SLACK - dist) : 0;
        const over = Math.max(backOver, asnOver);
        // Che chắn (peel) NGOÀI tầm: hậu tuyến bị áp sát thì rút về tiền tuyến dù mục tiêu chưa tới tầm đánh. Không được bước lọt vào vạch giữ (reach*RANGED_HOLD_FRAC) để hợp đồng hai pha khớp, và không bước vào vùng thiên thạch. Bỏ qua `hold` #3 (an toàn hơn giữ hàng).
        const flee = peelRetreatDir(u, this.units);
        if (flee) {
          const fs = u.stats.moveSpeed * speedMult * ddSpeed * dt;
          const fx = u.x + flee.x * fs;
          const fy = u.y + flee.y * fs;
          if (Math.hypot(t.x - fx, t.y - fy) >= (isMelee ? contact : reach * RANGED_HOLD_FRAC) && !entersMeteorZone(fx, fy, u.size, this.meteors, nowSec) && !(this.dangerActive && entersDangerZone(u, fx, fy, this.castEvents, nowSec))) {
            u.x = clampX(fx, u.size);
            u.y = clampY(fy, u.size);
            continue;
          }
        }
        if (over > 0) {
          const bs = Math.min(u.stats.moveSpeed * speedMult * ddSpeed * dt, over);
          const bd = backlineRetreatSteer(u, -dx / dist, -dy / dist, this.obstacles, nowSec, this.units); // lái quanh mép sân/đá/đồng đội thay vì lùi thẳng
          const bx = clampX(u.x + bd.x * bs, u.size);
          const by = clampY(u.y + bd.y * bs, u.size);
          // Không lùi vào vùng thiên thạch đang cảnh báo (cùng luật với peel); đứng yên tick này, luật né thiên thạch đầu tick lo phần thoát
          if (!entersMeteorZone(bx, by, u.size, this.meteors, nowSec) && !(this.dangerActive && entersDangerZone(u, bx, by, this.castEvents, nowSec))) {
            u.x = bx;
            u.y = by;
          }
        } else {
          // Không bước VÀO vùng danger (cùng luật với bước rút): nếu không, quân vừa chạy ra sẽ bị luật tiến quân kéo lại rồi lại chạy ra (rung ở biên vùng suốt Road Roller 4.6s). Quân miễn thương thì cứ đi.
          const apX = clampX(u.x + (moveX / mlen) * step, u.size);
          const apY = clampY(u.y + (moveY / mlen) * step, u.size);
          if (!this.dangerActive || isImmune(u, nowSec) || !entersDangerZone(u, apX, apY, this.castEvents, nowSec)) {
            u.x = apX;
            u.y = apY;
          }

        }
      }
    }

    flushStats(this.units, statActor, undefined, nowSec); // lượt của quân cuối
    if (statActor) tryVeteranLevelUp(statActor, false);
    this.currentActor = null;
    this.separate();
    this.collideObstacles(nowSec);
    this.units = this.units.filter((u) => u.alive);

    const a = this.count(0);
    const b = this.count(1);
    if (a === 0 || b === 0) {
      this.phase = 'ended';
      this.winner = a > 0 ? 0 : b > 0 ? 1 : null;
    }
  }

  /**
   * Lực đẩy (vector, mỗi địch đóng góp 0..1 tuyến tính theo độ gần) đẩy `u` ra khỏi các địch KHÁC `ignoreEnemyId` (mục tiêu đang đánh)
   * nằm trong `radius` px. Chỉ duyệt các ô lưới lân cận của đội địch nên rẻ. Trả về object dùng chung (đọc ngay, đừng giữ lại).
   */
  private enemyCrowdPush(u: Unit, ignoreEnemyId: number, radius: number): { x: number; y: number } {
    const out = this.crowdPushScratch;
    out.x = 0;
    out.y = 0;
    const grid = this.grids[1 - u.team];
    const cellSpan = Math.ceil(radius / CELL);
    const cx = cellX(u.x);
    const cy = cellY(u.y);
    const radius2 = radius * radius;
    for (let gy = Math.max(0, cy - cellSpan); gy <= Math.min(ROWS - 1, cy + cellSpan); gy++) {
      for (let gx = Math.max(0, cx - cellSpan); gx <= Math.min(COLS - 1, cx + cellSpan); gx++) {
        const cell = grid[gy * COLS + gx];
        if (cell.length === 0) continue;
        for (let i = 0; i < cell.length; i++) {
          const enemy = cell[i];
          if (!enemy.alive || enemy.id === ignoreEnemyId) continue;
          const ex = u.x - enemy.x;
          const ey = u.y - enemy.y;
          const d2 = ex * ex + ey * ey;
          if (d2 < 0.000001 || d2 >= radius2) continue;
          const d = Math.sqrt(d2);
          const push = 1 - d / radius;
          out.x += (ex / d) * push;
          out.y += (ey / d) * push;
        }
      }
    }
    return out;
  }

  /**
   * Chọn chiều quay Orbit (+1 / -1) có "trí nhớ" lưu trên unit.
   * Để quân tự do xoay tròn quanh mục tiêu ở mọi cao độ, chỉ can thiệp đảo chiều khi thực sự chạm sát biên mép (12px).
   */
  private pickOrbitDir(u: Unit, ty: number): 1 | -1 {
    if (u.orbitDir === undefined) u.orbitDir = u.id % 2 === 0 ? 1 : -1;
    // Chỉ đảo chiều khi thực sự chạm sát biên trên hoặc biên dưới
    if (u.y <= ARENA_MIN_Y + 12) {
      u.orbitDir = ty >= 0 ? 1 : -1;
      return u.orbitDir;
    }
    if (u.y >= ARENA_MAX_Y - 12) {
      u.orbitDir = ty >= 0 ? -1 : 1;
      return u.orbitDir;
    }
    return u.orbitDir;
  }

  /**
   * Chọn mục tiêu có "trí nhớ": giữ mục tiêu cũ đến khi nó chết hoặc hết RETARGET_INTERVAL (2.5s) hoặc vừa miễn thương,
   * rồi chấm điểm lại các địch KHÔNG miễn thương trong vùng gần (<= gần nhất không miễn*1.6+40px):
   * điểm = khoảng cách * (0.5 + 0.5*%máu) * (0.85..1.15 từ rng seed). Điểm càng thấp càng được nhắm
   * -> gần và máu thấp được ưu tiên, nhiễu nhỏ làm mỗi quân chọn khác nhau. Tất cả địch đều miễn thương thì đánh người gần nhất.
   * Chạy 1 lần/2.5s/quân nên rẻ.
   */
  private pickTarget(u: Unit, nowSec: number): Unit | null {
    const cur = u.targetId !== undefined ? this.byId.get(u.targetId) : undefined;
    // Che chắn (peel, tactics.ts): tanker gần nhất bỏ khóa cũ để lao vào địch đang áp sát hậu tuyến; chỉ đổi khi khác mục tiêu đang giữ và giữ mới PEEL_HOLD_SEC
    const peel = peelTargetCached(u, this.peelCache, cur, (e) => isImmune(e, nowSec));
    if (peel && canSee(u, peel, nowSec)) {
      if (peel.id !== u.targetId) u.retargetAt = nowSec + PEEL_HOLD_SEC;
      return peel;
    }
    // Đang giữ mục tiêu thì giữ tiếp (kể cả trong bụi nhưng đang lộ), TRỪ khi mục tiêu vừa miễn thương hoặc vừa ẩn vào bụi
    if (cur && cur.alive && !isImmune(cur, nowSec) && canSee(u, cur, nowSec) && u.retargetAt !== undefined && nowSec < u.retargetAt) return cur;
    const nearest = this.nearestVisibleEnemy(u, nowSec);
    if (!nearest) return null;
    // Mốc vùng gần = địch gần nhất nhìn thấy được KHÔNG miễn thương; nếu ai cũng miễn thương thì đành đánh người gần nhất
    let nearestOpenD2 = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const e = this.units[i];
      if (!e.alive || e.team === u.team || isImmune(e, nowSec) || !canSee(u, e, nowSec)) continue;
      const dx = e.x - u.x;
      const dy = e.y - u.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < nearestOpenD2) nearestOpenD2 = d2;
    }
    if (nearestOpenD2 === Infinity) return nearest;
    const nearestOpenD = Math.sqrt(nearestOpenD2);
    const fighterAssassin = isFighterAssassin(u); // Đấu sĩ+Sát thủ (Charizard): dùng tầm quét xa của sát thủ nhưng chấm điểm theo HÀNG địch, không theo "kẻ lẻ"
    const assassin = isAssassin(u);
    const dive = diveActive(u, this.units); // Tanker+Đấu sĩ (Regigigas) khi tuyến đầu địch yếu: ép hàng sau (tactics.ts diveActive)
    // Sát thủ quét xa hơn để thấy kẻ lẻ, và phạt địch đứng cùng đám (isolationFactor)
    const baseLimit = assassin ? Math.max(nearestOpenD * 1.6 + 40, ASSASSIN_SCAN_RANGE) : nearestOpenD * 1.6 + 40;
    const limit = dive ? Math.max(baseLimit, DIVE_SCAN_RANGE) : baseLimit; // ép hàng sau cần thấy hậu tuyến ở xa
    const limit2 = limit * limit;
    const faPlan = fighterAssassinPlan(u, this.units, limit, (e) => isImmune(e, nowSec)); // bảng hàng địch (null nếu không phải combo / đội hình phẳng)
    let best: Unit = nearest;
    let bestScore = Infinity;
    const lookup = (id: number) => this.byId.get(id);
    for (let i = 0; i < this.units.length; i++) {
      const e = this.units[i];
      if (!e.alive || e.team === u.team || isImmune(e, nowSec) || !canSee(u, e, nowSec)) continue; // bỏ qua người đang miễn 100% sát thương hoặc ẩn trong bụi
      const dx = e.x - u.x;
      const dy = e.y - u.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > limit2) continue;
      const d = Math.sqrt(d2);
      const hpFrac = e.maxHp > 0 ? Math.max(0, e.hp) / e.maxHp : 1;
      const score = d * (0.5 + 0.5 * hpFrac) * (assassin && !fighterAssassin ? isolationFactor(this.units, e) : 1) * targetClassFactor(u, e, this.units, lookup) * (faPlan ? fighterAssassinTargetFactor(faPlan, e) : 1) * (dive ? diveTargetFactor(e) : 1) * blitzkriegTargetFactor(u, e, this.teamPlans[u.team]) * antiFocusFactor((this.focusCount.get(e.id) ?? 0) - (u.targetId === e.id ? 1 : 0)) * (0.85 + this.rng() * 0.3);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    u.retargetAt = nowSec + RETARGET_INTERVAL + (u.id % 10) * 0.05; // lệch nhẹ để không cả đội chọn lại cùng một tick
    return best;
  }

  /**
   * Sinh 1 chướng ngại vật theo mixture sampling: với xác suất OBSTACLE_CROWD_BIAS chọn ngẫu nhiên 1 quân sống
   * rồi đặt đá trong bán kính 90px quanh nó (cụm càng đông càng có nhiều quân để được chọn -> mật độ sinh
   * tỷ lệ mật độ quân), còn lại rải đều toàn sân để chỗ vắng vẫn có xác suất nhỏ. Thử tối đa 14 lần tìm chỗ trống.
   */
  private spawnObstacle(nowSec: number) {
    if (this.obstacleCount() >= OBSTACLE_MAX) return;
    const alive = this.units.filter((u) => u.alive);
    if (alive.length === 0) return;
    const r = OBSTACLE_R_MIN + this.rng() * (OBSTACLE_R_MAX - OBSTACLE_R_MIN);
    const xMin = r + 4;
    const xMax = WORLD.w - r - 4;
    const yMin = ARENA_MIN_Y + r;
    const yMax = ARENA_MAX_Y - r;
    for (let attempt = 0; attempt < 14; attempt++) {
      let x: number;
      let y: number;
      if (this.rng() < OBSTACLE_CROWD_BIAS) {
        const a = alive[Math.floor(this.rng() * alive.length)];
        const ang = this.rng() * Math.PI * 2;
        const dist = 20 + this.rng() * (OBSTACLE_CROWD_RADIUS - 20);
        x = a.x + Math.cos(ang) * dist;
        y = a.y + Math.sin(ang) * dist;
      } else {
        x = xMin + this.rng() * (xMax - xMin);
        y = yMin + this.rng() * (yMax - yMin);
      }
      x = clamp(x, xMin, xMax);
      y = clamp(y, yMin, yMax);
      if (!this.spotFree(x, y, r)) continue;
      this.obstacles.push({
        id: this.nextObstacleId++,
        x,
        y,
        r,
        bornAt: nowSec,
        solidAt: nowSec + OBSTACLE_WARN,
        expireAt: nowSec + OBSTACLE_LIFE_MIN + this.rng() * OBSTACLE_LIFE_VAR,
      });
      return;
    }
  }

  /**
   * Sinh 1 sự kiện thiên thạch ngẫu nhiên rơi từ trên trời:
   * Vùng thiên thạch rơi bé hơn Time Stop của Dio 2 ô (METEOR_RADIUS = 64px).
   * Ưu tiên rơi gần khu vực có quân giao tranh (crowd bias 80%).
   */
  private spawnMeteor(nowSec: number) {
    const alive = this.units.filter((u) => u.alive);
    if (alive.length === 0) return;
    const r = METEOR_RADIUS;
    const xMin = r + 10;
    const xMax = WORLD.w - r - 10;
    const yMin = ARENA_MIN_Y + r;
    const yMax = ARENA_MAX_Y - r;

    let x: number;
    let y: number;
    if (this.rng() < 0.9 && alive.length > 0) { // Phiên 255: nhánh nhắm theo quân 80% -> 90% (10% còn lại rải đều cả sân)
      // Chọn quân làm tâm: đội đang dẫn (tổng máu cao hơn) được trọng số 1 + METEOR_LEAD_BIAS, đội còn lại 1; hoà thì đều nhau. Vẫn đúng 1 lần gọi rng như trước (replay tất định).
      let hp0 = 0;
      let hp1 = 0;
      for (const u of alive) {
        if (u.team === 0) hp0 += u.hp;
        else hp1 += u.hp;
      }
      const leadTeam: Team | -1 = hp0 > hp1 ? 0 : hp1 > hp0 ? 1 : -1;
      const baseW = (u: Unit) => (u.team === leadTeam ? 1 + METEOR_LEAD_BIAS : 1);
      // Bên ĐÔNG hơn (nhiều quân sống hơn) được cộng thêm METEOR_CROWD_SIDE_BONUS x độ chênh |n0-n1|/(n0+n1) điểm % xác suất bị chọn (chênh càng nhiều càng dễ rơi vào bên đông), trần METEOR_CROWD_SIDE_MAX_PROB. Làm bằng cách nhân trọng số cả hai bên với hệ số kBig/kSmall nên vẫn đúng 1 lần gọi rng.
      let w0 = 0;
      let w1 = 0;
      let n0 = 0;
      let n1 = 0;
      for (const u of alive) {
        if (u.team === 0) {
          w0 += baseW(u);
          n0++;
        } else {
          w1 += baseW(u);
          n1++;
        }
      }
      let bigTeam: Team | -1 = -1;
      let kBig = 1;
      let kSmall = 1;
      if (n0 !== n1 && n0 > 0 && n1 > 0) {
        bigTeam = n0 > n1 ? 0 : 1;
        const pBig = (bigTeam === 0 ? w0 : w1) / (w0 + w1);
        const lead = Math.abs(n0 - n1) / (n0 + n1); // độ chênh quân 0..1: càng chênh bonus càng lớn (10v9 ~0.05, 2:1 ~0.33, 10v1 ~0.82)
        const pNew = Math.max(pBig, Math.min(pBig + METEOR_CROWD_SIDE_BONUS * lead, METEOR_CROWD_SIDE_MAX_PROB));
        kBig = pNew / pBig;
        kSmall = (1 - pNew) / (1 - pBig);
      }
      const weightOf = (u: Unit) => baseW(u) * (u.team === bigTeam ? kBig : kSmall);
      let totalW = 0;
      for (const u of alive) totalW += weightOf(u);
      let pick = this.rng() * totalW;
      let a = alive[alive.length - 1];
      for (const u of alive) {
        pick -= weightOf(u);
        if (pick < 0) {
          a = u;
          break;
        }
      }
      const ang = this.rng() * Math.PI * 2;
      const dist = this.rng() * 45;
      x = clamp(a.x + Math.cos(ang) * dist, xMin, xMax);
      y = clamp(a.y + Math.sin(ang) * dist, yMin, yMax);
    } else {
      x = xMin + this.rng() * (xMax - xMin);
      y = yMin + this.rng() * (yMax - yMin);
    }

    // Viên thứ hai cùng tick (sau METEOR_DOUBLE_AFTER_SEC) mà trùng vùng với viên trước (tâm gần hơn 1.5 bán kính) thì rải lại đều cả sân, để nhìn ra đúng 2 viên. Vẫn dùng rng seed nên replay tất định.
    if (this.meteors.some((o) => o.bornAt === nowSec && Math.hypot(o.x - x, o.y - y) < r * 1.5)) {
      x = xMin + this.rng() * (xMax - xMin);
      y = yMin + this.rng() * (yMax - yMin);
    }

    const m: MeteorEvent = {
      id: this.nextMeteorId++,
      x,
      y,
      r: METEOR_RADIUS,
      bornAt: nowSec,
      landAt: nowSec + METEOR_WARN_DURATION,
      expireAt: nowSec + METEOR_WARN_DURATION + METEOR_EXPLODE_DURATION,
    };
    this.meteors.push(m);
  }

  /**
   * Xử lý vụ nổ va chạm khi thiên thạch chạm đất:
   * - Gây sát thương diện rộng và hất tung, choáng ngắn các đơn vị trúng đòn.
   * - Kích hoạt cờ hiệu ứng rung chuyển và âm thanh va chạm.
   * - Tạo một tảng đá mảnh thiên thạch tại tâm hố va chạm.
   */
  private resolveMeteorImpact(m: MeteorEvent, nowSec: number) {
    this.hitOccurred = true;
    this.shootOccurred = true;

    // Độ chênh quân tại thời điểm chạm đất (đếm 1 lần trước vòng lặp để quân chết trong chính vụ nổ không làm đổi số): bên đông hơn chịu dame cộng thêm theo `crowdLead`
    this.destroyBushesIn(m.x, m.y, m.r); // địa hình biến đổi: vụ nổ phá bụi trong vùng (đá vỡ của tâm hố nằm ở cuối hàm)
    if (ENABLE_SLOW_ZONE) {
      this.slowZones.push({ id: this.nextSlowZoneId++, x: m.x, y: m.y, r: m.r * SLOW_ZONE_RADIUS_FRAC, bornAt: nowSec, expireAt: nowSec + SLOW_ZONE_LIFE });
      if (this.slowZones.length > SLOW_ZONE_MAX) this.slowZones.shift(); // quá trần: bỏ vùng cũ nhất
    }
    const crowdN0 = this.count(0);
    const crowdN1 = this.count(1);
    const crowdTeam: Team | -1 = crowdN0 > crowdN1 ? 0 : crowdN1 > crowdN0 ? 1 : -1;
    // Phiên 258: chỉ scale dame khi chênh quân > METEOR_SCALE_MIN_GAP (9); chênh <= 9 thì crowdLead = 0 nên crowdExtra = 0
    const crowdLead = crowdN0 + crowdN1 > 0 && Math.abs(crowdN0 - crowdN1) > METEOR_SCALE_MIN_GAP ? Math.abs(crowdN0 - crowdN1) / (crowdN0 + crowdN1) : 0;

    this.castEvents.push({
      casterId: -1,
      skillId: 'meteor_impact',
      skillName: 'Meteor Impact!',
      x1: m.x,
      y1: m.y,
      x2: m.x,
      y2: m.y,
      radius: m.r,
      time: nowSec,
      chargeDuration: 0.8,
    });

    if (this.obstacleCount() < OBSTACLE_MAX) {
      this.addObstacle({
        x: m.x,
        y: m.y,
        r: 14 * OBSTACLE_SIZE_MULT,
        bornAt: nowSec,
        solidAt: nowSec + 0.1,
        expireAt: nowSec + METEOR_ROCK_LIFE,
        isMeteor: true,
      });
    }

    for (const u of this.units) {
      if (!u.alive) continue;
      const dx = u.x - m.x;
      const dy = u.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= m.r + u.size / 2) {
        if (u.protectUntil && nowSec < u.protectUntil && (u.protectCharges ?? 0) > 0) {
          u.protectCharges = Math.max(0, (u.protectCharges ?? 0) - 3);
          if (u.protectCharges <= 0) u.protectUntil = 0;
          continue;
        }
        if (isImmune(u, nowSec)) continue;

        const dirX = dist > 0.001 ? dx / dist : 1;
        const dirY = dist > 0.001 ? dy / dist : 0;
        this.knockback(u, dirX, dirY, 35, nowSec, true);
        if (!u.alive) continue; // va đá khi bị hất văng đã giết
        applyDebuff(u, 'stun', METEOR_STUN_DURATION, undefined, true);
        u.hurtUntil = nowSec + 0.35;

        const raw = Math.max(1, Math.min(METEOR_DAMAGE, Math.round(u.maxHp * meteorDamageFrac(nowSec)))); // 20% maxHp đầu trận -> 40% sau 60s, trần cố định 200
        // Luôn qua mitigate (Mega miễn, Multiscale, Road Roller...). Thiên thạch KẾT LIỄU được mọi quân: hết máu thì chết qua killUnit (Resurrect của Ho-oh vẫn kích hoạt).
        // Dame cộng thêm theo chênh quân: chỉ bên đông hơn, tính SAU trần METEOR_DAMAGE (raw đã bị trần) nên không bị trần chặn; vẫn qua mitigate (Mega/Multiscale/Road Roller)
        const crowdExtra = u.team === crowdTeam ? Math.round(u.maxHp * METEOR_CROWD_DAMAGE_BONUS * crowdLead) : 0;
        u.hp -= mitigate(u, raw + crowdExtra, true);
        if (u.hp <= 0) this.killUnit(u, nowSec);
      }
    }
  }

  /** Chỗ (x,y) bán kính r có trống không: không đè lên quân nào (+8px đệm) và không sát đá khác (+10px). */
  private spotFree(x: number, y: number, r: number): boolean {
    for (const u of this.units) {
      if (u.alive && Math.hypot(u.x - x, u.y - y) < r + u.size / 2 + 8) return false;
    }
    for (const o of this.obstacles) {
      if (Math.hypot(o.x - x, o.y - y) < r + o.r + 10) return false;
    }
    return true;
  }

  /**
   * Hất văng `tgt` theo hướng đơn vị (ux,uy) một quãng `dist`, có kiểm tra va đá: quét đoạn thẳng đường đẩy
   * với từng đá đã cứng (vòng tròn bán kính o.r + 0.4*size, cùng bán kính với collideObstacles). Nếu đường đẩy
   * cắt đá, mục tiêu dừng ở mép đá đầu tiên (không xuyên/không bị đùn ra sau), nhận sát thương va chạm
   * (OBSTACLE_CRASH_HP_FRAC * maxHp * (0.5 + 0.5 * quãng còn lại / tổng quãng)), bị choáng ngắn. Không dùng rng. Gọi qua mitigate nên Mega gồng miễn.
   */
  knockback(tgt: Unit, ux: number, uy: number, dist: number, nowSec: number, ignoreSafeguard = false) {
    const sx = tgt.x;
    const sy = tgt.y;
    const ex = clampX(sx + ux * dist, tgt.size);
    const ey = clampY(sy + uy * dist, tgt.size);
    const len = Math.hypot(ex - sx, ey - sy);
    let entry = Infinity; // quãng đường đi được tới mép đá gần nhất
    if (len > 0.001) {
      const vx = (ex - sx) / len;
      const vy = (ey - sy) / len;
      for (const o of this.obstacles) {
        if (nowSec < o.solidAt) continue;
        const reach = o.r + tgt.size * 0.4;
        const proj = (o.x - sx) * vx + (o.y - sy) * vy; // hình chiếu tâm đá lên hướng đẩy
        const perp = Math.abs((o.x - sx) * vy - (o.y - sy) * vx); // khoảng cách tâm đá tới đường thẳng
        if (perp >= reach) continue;
        const half = Math.sqrt(reach * reach - perp * perp);
        if (proj <= 0 || proj - half > len) continue; // tâm đá nằm sau lưng (kể cả đang chồng nhẹ mà bị đẩy ra xa) hoặc xa hơn điểm đáp
        entry = Math.min(entry, Math.max(0, proj - half - 0.5));
      }
    }
    if (entry === Infinity) {
      tgt.x = ex;
      tgt.y = ey;
      return;
    }
    tgt.x = clampX(sx + ((ex - sx) / len) * entry, tgt.size);
    tgt.y = clampY(sy + ((ey - sy) / len) * entry, tgt.size);
    const force = 0.5 + 0.5 * ((len - entry) / len);
    const dmg = mitigate(tgt, Math.max(1, Math.round(tgt.maxHp * OBSTACLE_CRASH_HP_FRAC * force)), ignoreSafeguard);
    if (dmg > 0) {
      tgt.hp -= dmg;
      tgt.hurtUntil = nowSec + 0.35;
      applyDebuff(tgt, 'stun', OBSTACLE_CRASH_STUN, undefined, ignoreSafeguard);
      this.hitOccurred = true;
      if (tgt.hp <= 0) this.killUnit(tgt, nowSec);
    }
  }

  /**
   * Đẩy quan đang chồng lên đá (đã cứng) ra mép đá, cộng thêm lực trượt tiếp tuyến về phía mục tiêu
   * (không có mục tiêu thì theo chẵn lẻ id) để quân đi thẳng vào đá sẽ vòng qua thay vì đứng kẹt.
   */
  private collideObstacles(nowSec: number) {
    if (this.obstacles.length === 0) return;
    for (let oi = 0; oi < this.obstacles.length; oi++) {
      const o = this.obstacles[oi];
      if (nowSec < o.solidAt) continue;
      for (let ui = 0; ui < this.units.length; ui++) {
        const u = this.units[ui];
        if (!u.alive || u.isTimeFrozen) continue;
        const dx = u.x - o.x;
        const dy = u.y - o.y;
        const min = o.r + u.size * 0.4;
        if (dx >= min || dx <= -min || dy >= min || dy <= -min) continue; // loại nhanh (địa hình có hàng trăm hình tròn)
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.0001;
        const nx = dx / d;
        const ny = dy / d;
        const pen = min - d;
        let tx = -ny;
        let ty = nx;
        const tgt = u.targetId !== undefined ? this.byId.get(u.targetId) : undefined;
        if (tgt) {
          if (tx * (tgt.x - u.x) + ty * (tgt.y - u.y) < 0) {
            tx = -tx;
            ty = -ty;
          }
        } else if (u.id % 2 === 1) {
          tx = -tx;
          ty = -ty;
        }
        u.x = clampX(u.x + nx * pen + tx * pen * 0.8, u.size);
        u.y = clampY(u.y + ny * pen + ty * pen * 0.8, u.size);
      }
    }
  }

  private rebuildGrids() {
    for (const t of [0, 1]) {
      const g = this.grids[t];
      const dirty = this.dirtyCells[t];
      for (let i = 0; i < dirty.length; i++) {
        g[dirty[i]].length = 0;
      }
      dirty.length = 0;
    }
    for (let ui = 0; ui < this.units.length; ui++) {
      const u = this.units[ui];
      if (!u.alive) continue;
      const t = u.team;
      const g = this.grids[t];
      const i = cellY(u.y) * COLS + cellX(u.x);
      const cell = g[i];
      if (cell.length === 0) this.dirtyCells[t].push(i);
      cell.push(u);
    }
  }

  /** Danh sách địch còn sống mà `u` nhìn thấy được (tính bụi cỏ `canSee`). */
  visibleEnemies(u: Unit, nowSec: number): Unit[] {
    return this.units.filter((e) => e.alive && e.team !== u.team && canSee(u, e, nowSec));
  }

  /** Tìm địch gần nhất mà `u` nhìn thấy được (tính bụi cỏ `canSee`). */
  private nearestVisibleEnemy(u: Unit, nowSec: number): Unit | null {
    const g = this.grids[1 - u.team];
    const cx = cellX(u.x);
    const cy = cellY(u.y);
    let best: Unit | null = null;
    let bd = Infinity;
    for (let r = 0; r <= MAX_RING; r++) {
      if (best && (r - 1) * CELL > bd) break;
      for (let gy = cy - r; gy <= cy + r; gy++) {
        if (gy < 0 || gy >= ROWS) continue;
        const edgeRow = gy === cy - r || gy === cy + r;
        for (let gx = cx - r; gx <= cx + r; gx++) {
          if (gx < 0 || gx >= COLS) continue;
          if (!edgeRow && gx !== cx - r && gx !== cx + r) continue;
          const cell = g[gy * COLS + gx];
          if (!cell) continue;
          for (const e of cell) {
            if (!e.alive || !canSee(u, e, nowSec)) continue;
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d < bd) {
              bd = d;
              best = e;
            }
          }
        }
      }
    }
    return best;
  }

  /**
   * Quét các "vòng" ô quanh unit, mở rộng dần. Dừng khi ứng viên tốt nhất
   * gần hơn khoảng cách tối thiểu tới vòng kế tiếp -> không cần duyệt toàn bộ.
   */
  nearestEnemy(u: Unit): Unit | null {
    const g = this.grids[1 - u.team];
    const cx = cellX(u.x);
    const cy = cellY(u.y);
    let best: Unit | null = null;
    let bd = Infinity;
    for (let r = 0; r <= MAX_RING; r++) {
      if (best && (r - 1) * CELL > bd) break;
      for (let gy = cy - r; gy <= cy + r; gy++) {
        if (gy < 0 || gy >= ROWS) continue;
        const edgeRow = gy === cy - r || gy === cy + r;
        for (let gx = cx - r; gx <= cx + r; gx++) {
          if (gx < 0 || gx >= COLS) continue;
          if (!edgeRow && gx !== cx - r && gx !== cx + r) continue; // chỉ lấy viền vòng r
          const cell = g[gy * COLS + gx];
          if (!cell) continue;
          for (const e of cell) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d < bd) {
              bd = d;
              best = e;
            }
          }
        }
      }
    }
    return best;
  }

  /** Đẩy các unit chồng lên nhau ra xa (chỉ xét 3x3 ô lân cận của cả 2 team). */
  private separate() {
    for (let ui = 0; ui < this.units.length; ui++) {
      const u = this.units[ui];
      if (!u.alive) continue;
      const cx = cellX(u.x);
      const cy = cellY(u.y);
      const gyMin = Math.max(0, cy - 1);
      const gyMax = Math.min(ROWS - 1, cy + 1);
      const gxMin = Math.max(0, cx - 1);
      const gxMax = Math.min(COLS - 1, cx + 1);
      for (const t of [0, 1]) {
        const g = this.grids[t];
        for (let gy = gyMin; gy <= gyMax; gy++) {
          const rowOff = gy * COLS;
          for (let gx = gxMin; gx <= gxMax; gx++) {
            const cell = g[rowOff + gx];
            if (cell.length === 0) continue;
            for (let vi = 0; vi < cell.length; vi++) {
              const v = cell[vi];
              if (v === u || !v.alive) continue;
              const dx = u.x - v.x;
              let dy = u.y - v.y;
              // Nếu hai quân đối đầu quá thẳng hàng ngang (|dy| < 4), thêm độ lệch đẩy dọc nhẹ để chúng trượt qua nhau
              if (Math.abs(dy) < 4) {
                dy = u.id > v.id ? 6 : -6;
              }
              const min = ((u.size + v.size) / 2) * 0.95;
              if (dx >= min || dx <= -min || dy >= min || dy <= -min) continue;
              const d2 = dx * dx + dy * dy;
              if (d2 < min * min) {
                // Quân đang bị đóng băng thời gian đứng yên tuyệt đối: chỉ bên kia bị đẩy ra
                if (!u.isTimeFrozen) {
                  const d = Math.sqrt(d2) || 0.0001;
                  const push = (min - d) / 2;
                  u.x += (dx / d) * push;
                  u.y += (dy / d) * push;
                }
              }
            }
          }
        }
      }
      u.x = clampX(u.x, u.size);
      u.y = clampY(u.y, u.size);
    }
  }
}
