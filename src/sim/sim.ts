import { ARENA_MAX_Y, ARENA_MIN_Y, clamp, clampX, clampY, edgeInward } from './arena';
import { ASSASSIN_SCAN_RANGE, assassinApproachDir, isAssassin, isolationFactor } from './assassin';
import { applyClassBuffs } from './classBuffs';
import { allySpreadPush, assassinHoldDistance, assassinRetreatDistance, dangerAvoidDir, dangerSpreadFactor, entersDangerZone, entersMeteorZone, assassinStrikeSignal, backlineHoldDistance, backlineRetreatDistance, backlineRetreatSteer, blitzkriegTargetFactor, DIVE_SCAN_RANGE, diveActive, diveTargetFactor, fighterAssassinPlan, fighterAssassinTargetFactor, isFighterAssassin, isPillarCaster, meteorSpreadFactor, NO_PLAN, PEEL_HOLD_SEC, peelRetreatDir, peelTarget, PINCER_FLANK_MAX_MULT, pincerFlankSide, pincerWings, RETREAT_CHASE_MAX_SEC, RETREAT_LOCKOUT_SEC, RETREAT_MAX_SEC, RETREAT_REST_SEC, retreatChased, retreatDir, retreatSettled, retreatShouldContinue, retreatShouldStart, selectTeamPlan, SPREAD_STEP_FRAC, targetClassFactor } from './tactics';
import { performBasicAttack } from './basicAttack';
import type { TeamPlan, WingCount } from './tactics';
import { applyDebuff, isImmune, mitigate } from './combat';
import { endDioMuda, updateDioMuda } from './dioMuda';
import {
  METEOR_DAMAGE,
  METEOR_DAMAGE_FRAC,
  METEOR_DAMAGE_FRAC_MAX,
  METEOR_DOUBLE_AFTER_SEC,
  METEOR_EXPLODE_DURATION,
  METEOR_INTERVAL_MIN,
  METEOR_INTERVAL_MIN_SCALE,
  METEOR_INTERVAL_VAR,
  METEOR_RAMP_SECONDS,
  METEOR_CROWD_SIDE_BONUS,
  METEOR_CROWD_SIDE_MAX_PROB,
  METEOR_LEAD_BIAS,
  METEOR_RADIUS,
  METEOR_START_SEC,
  METEOR_STUN_DURATION,
  METEOR_WARN_DURATION,
  OBSTACLE_MAX,
  OBSTACLE_SIZE_MULT,
} from './constants';
import { mulberry32 } from './rng';
import { computeAuraSlow, tryRebirth, updatePassive } from './passives';
import { CROWD_RADIUS, OUTER_GUARD_FRAC, pillarShouldKite, RANGED_HOLD_FRAC, rangedMove } from './rangedOrbit';
import { castReadySkills, resolveChargedSkill, updateDash, updateMegaEvolution, updateRoadRollerCharge } from './skills';
import type { SkillHost } from './skills';
import { DeathEvent, MeteorEvent, Obstacle, Phase, SkillCastEvent, Team, TimeStopState, Unit, UnitDef, WORLD } from './types';
import { getMeteorAvoidanceVector, tryMeteorSkillEvasion } from './meteorEvasion';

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
  meteors: MeteorEvent[] = [];
  /** Công tắc của người chơi: false = KHÔNG sinh thêm sự kiện ngẫu nhiên của môi trường (thiên thạch + đá tự sinh). Là cài đặt, không phải trạng thái trận nên start()/restartBattle()/clearAll() KHÔNG reset. Đổi qua `setRandomEvents`. */
  randomEventsEnabled = true;
  private nextObstacleAt = 2;
  private nextObstacleId = 1;
  private nextMeteorAt = METEOR_START_SEC; // viên đầu tiên rơi từ giây METEOR_START_SEC (23)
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
  /** Kế hoạch tấn công theo ĐỘI (bộ chọn một kế hoạch/đội, xem tactics.ts `selectTeamPlan`). Tính lại đầu `step()` mỗi PLAN_EVAL_INTERVAL, khóa PLAN_LOCK_DURATION; reset ở `start()`. */
  private teamPlans: [TeamPlan, TeamPlan] = [NO_PLAN, NO_PLAN];
  /** Số đồng đội mỗi cánh trên/dưới của đội, chỉ có khi kế hoạch đội là 'pincer' (tính lại đầu mỗi `step()`, xem tactics.ts `pincerWings`); null = bọc sườn theo luật chẵn/lẻ id cũ. */
  private pincerWingCounts: [WingCount | null, WingCount | null] = [null, null];
  private byId = new Map<number, Unit>(); // tra nhanh unit theo id (dùng giữ mục tiêu)
  private roadToggle: Team = 0; // luân phiên đội khi tâm màn hình nằm trên dải đường giữa
  private rng: () => number;
  /** Luồng rng riêng cho né đòn: không ăn vào rng chính nên thứ tự số ngẫu nhiên của phần còn lại (chọn mục tiêu, đá, crit...) không đổi. */
  private dodgeRng: () => number;
  // Spatial hash: grids[team][cellIndex] = danh sách unit trong ô
  private grids: Unit[][][] = [[], []];
  /** Vector dùng chung cho enemyCrowdPush (tránh cấp object mỗi tick mỗi quân). */
  private crowdPushScratch = { x: 0, y: 0 };

  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.dodgeRng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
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

  /** Số chướng ngại vật hiện có (chiêu tạo đá kiểm tra trần OBSTACLE_MAX). */
  obstacleCount(): number {
    return this.obstacles.length;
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
    u.x = clamp(x, minX, maxX);
    u.y = clampY(y, u.size);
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
        // Hết giờ chạy hoặc đã nép xong mà máu còn thấp: đứng NGHỈ tối đa RETREAT_REST_SEC thay vì ra đánh lại ngay (vector 0 = đứng yên, vẫn đánh thường nếu mục tiêu trong tầm). Địch áp sát thì `d` khác null -> rút tiếp.
        if (u.retreatRestUntil === undefined && retreatSettled(u, this.units)) u.retreatRestUntil = nowSec + RETREAT_REST_SEC;
        if (u.retreatRestUntil !== undefined && nowSec < u.retreatRestUntil) return d ?? { x: 0, y: 0 };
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
      // Đã nép sẵn từ đầu (d null vì không còn lực kéo/đẩy): vào thẳng trạng thái NGHỈ (retreatUntil = giờ hiện tại nên nhánh "đang rút" ở tick sau chỉ còn xét nghỉ).
      if (retreatSettled(u, this.units)) {
        u.retreatUntil = nowSec;
        u.retreatStartAt = nowSec;
        u.retreatRestUntil = nowSec + RETREAT_REST_SEC;
        return { x: 0, y: 0 };
      }
    }
    return null;
  }

  start() {
    if (this.phase !== 'placing') return;
    if (this.count(0) === 0 || this.count(1) === 0) return;
    this.phase = 'fighting';
    this.assassinStrike = [false, false];
    this.teamPlans = [NO_PLAN, NO_PLAN];
    this.pincerWingCounts = [null, null];
    this.obstacles = [];
    this.meteors = [];
    this.nextObstacleAt = 2;
    this.nextMeteorAt = METEOR_START_SEC;
    this.wallActive = false;
  }

  /**
   * Reset về trạng thái sau khi đã đặt xong quân: giữ nguyên quân và vị trí ban đầu (spawnX, spawnY),
   * hồi phục toàn bộ máu, năng lượng, hiệu ứng và đưa về phase placing có tường.
   */
  restartBattle() {
    this.obstacles = [];
    this.meteors = [];
    this.nextMeteorAt = METEOR_START_SEC;
    this.units = [...this.roster]; // đưa quân đã chết trong trận trở lại sân (step() đã lọc chúng khỏi units)
    for (const u of this.units) {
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
      u.kyuremDrRemaining = undefined;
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
  }

  /** Xoá sạch toàn bộ quân trên sân và đặt lại trạng thái placing trống. */
  clearAll() {
    this.timeStop = undefined;
    this.obstacles = [];
    this.meteors = [];
    this.units = [];
    this.roster = [];
    this.castEvents = [];
    this.deathEvents = [];
    this.phase = 'placing';
    this.wallActive = true;
    this.winner = null;
    this.tick = 0;
  }

  reset() {
    this.clearAll();
  }

  /** Đánh dấu `target` đã chết và ghi sự kiện tử trận (cho VFX). Gọi nhiều lần vẫn chỉ ghi một lần. */
  killUnit(target: Unit, time: number) {
    if (!target.alive) return;
    if (tryRebirth(target)) {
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
    for (const e of this.units) this.byId.set(e.id, e);

    // Sát thủ chờ đúng lúc (tactics.ts): khi đủ tín hiệu thì cả đội lao vào, chốt một lần (không quay lại chờ)
    for (const tm of [0, 1] as const) {
      if (!this.assassinStrike[tm] && assassinStrikeSignal(tm, this.units, this.castEvents, nowSec, (id) => this.byId.get(id))) {
        this.assassinStrike[tm] = true;
      }
      this.teamPlans[tm] = selectTeamPlan(tm, this.units, this.teamPlans[tm], nowSec); // kế hoạch đội (BLITZKRIEG hoặc PINCER, chỉ một): chỉ tính lại mỗi PLAN_EVAL_INTERVAL và khóa PLAN_LOCK_DURATION, chưa tới nhịp thì trả lại đối tượng cũ
      this.pincerWingCounts[tm] = this.teamPlans[tm].kind === 'pincer' ? pincerWings(tm, this.units) : null; // gọng kìm: đếm đồng đội mỗi cánh MỖI tick (trạng thái hiện tại, không rng)
    }

    // Chướng ngại vật: dọn cái hết hạn, đến hẹn thì sinh thêm (ưu tiên nơi đông quân)
    this.obstacles = this.obstacles.filter((o) => nowSec < o.expireAt);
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
    } else if (nowSec >= this.nextMeteorAt) {
      this.spawnMeteor(nowSec);
      if (nowSec >= METEOR_DOUBLE_AFTER_SEC) this.spawnMeteor(nowSec); // sau 2 phút: 2 viên cùng một tick (spawnMeteor tự tránh đẻ trùng viên vừa sinh)
      this.nextMeteorAt = nowSec + (METEOR_INTERVAL_MIN + this.rng() * METEOR_INTERVAL_VAR) * meteorIntervalScale(nowSec);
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
      u.timeFrozenUntil = undefined;

      updatePassive(u, nowSec); // passive theo thời gian (Slow Start của Regigigas)

      // Liên hoàn đấm Muda Muda của Dio:
      updateDioMuda(this, u, nowSec);
      if (u.mudaBarrageUntil && nowSec < u.mudaBarrageUntil) {
        // Bị choáng thì ngắt Muda ngay (hiệu ứng choáng được xử lý ở luồng thường bên dưới)
        if (u.effects?.some((ef) => ef.type === 'stun')) {
          endDioMuda(this, u, nowSec);
        } else {
          // Đang đứng đấm: hồi chiêu, hồi máu, hồi mana vẫn chạy (trước đây `continue` làm Muda liên tục đóng băng mọi hồi chiêu và không bao giờ tung được chiêu)
          u.cd = Math.max(0, u.cd - dt);
          if (u.skillCds) {
            for (const k in u.skillCds) u.skillCds[k] = Math.max(0, u.skillCds[k] - dt);
          }
          if (u.stats.hpRegen > 0 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + (u.stats.hpRegen / 5) * dt);
          if (u.maxMana > 0 && u.stats.manaRegen > 0 && u.mana < u.maxMana) {
            u.mana = Math.min(u.maxMana, u.mana + (u.stats.manaRegen / 5) * dt);
          }
          // Chiêu đủ mana + hết hồi (Time Stop, Road Roller) được phép ngắt Muda; chiêu tụ lực thì kết thúc Muda để vào luồng tụ lực
          castReadySkills(this, u, nowSec);
          if (u.chargingSkill) endDioMuda(this, u, nowSec);
          else continue; // Đang đứng thi triển liên hoàn đấm
        }
      }
      u.cd = Math.max(0, u.cd - dt);
      if (u.kyuremDrRemaining !== undefined) {
        u.kyuremDrRemaining = u.kyuremDrRemaining > dt ? u.kyuremDrRemaining - dt : undefined;
      }
      if (u.skillCds) {
        for (const k in u.skillCds) {
          u.skillCds[k] = Math.max(0, u.skillCds[k] - dt);
        }
      }

      // Cập nhật hiệu ứng trạng thái (choáng / làm chậm) + aura làm chậm (Black Kyurem)
      let isStunned = false;
      u.auraSlow = computeAuraSlow(u, this.units);
      let speedMult = 1.0 - u.auraSlow;
      if (u.effects && u.effects.length > 0) {
        for (const ef of u.effects) {
          ef.duration -= dt;
          if (ef.type === 'stun') isStunned = true;
          if (ef.type === 'slow' && ef.value) speedMult *= (1 - ef.value);
        }
        u.effects = u.effects.filter((ef) => ef.duration > 0);
      }

      // Hồi máu & hồi mana mỗi 5 giây
      if (u.stats.hpRegen > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + (u.stats.hpRegen / 5) * dt);
      }
      if (u.maxMana > 0 && u.stats.manaRegen > 0 && u.mana < u.maxMana) {
        u.mana = Math.min(u.maxMana, u.mana + (u.stats.manaRegen / 5) * dt);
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
      if (this.castEvents.length > 0 && !u.chargingSkill && !isImmune(u, nowSec)) {
        const dangerAvoid = dangerAvoidDir(u, this.castEvents, nowSec);
        if (dangerAvoid) {
          const dangerStep = u.stats.moveSpeed * speedMult * dt;
          u.x = clampX(u.x + dangerAvoid.x * dangerStep, u.size);
          u.y = clampY(u.y + dangerAvoid.y * dangerStep, u.size);
          continue;
        }
      }

      const t = this.pickTarget(u, nowSec);
      u.targetId = t ? t.id : undefined;
      if (!t) continue;
      const dx = t.x - u.x;
      const dy = t.y - u.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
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
        if (!entersDangerZone(u, rtX, rtY, this.castEvents, nowSec)) {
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
            const mStep = Math.min(u.stats.moveSpeed * speedMult * meleeSpeed * dt, dist - contact);
            const mvx = clampX(u.x + (dx / dist) * mStep, u.size);
            const mvy = clampY(u.y + (dy / dist) * mStep, u.size);
            if (isImmune(u, nowSec) || !entersDangerZone(u, mvx, mvy, this.castEvents, nowSec)) {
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
            if (Math.hypot(t.x - fx, t.y - fy) <= reach * OUTER_GUARD_FRAC && !entersMeteorZone(fx, fy, u.size, this.meteors, nowSec) && !entersDangerZone(u, fx, fy, this.castEvents, nowSec)) {
              mvX = flee.x * fs;
              mvY = flee.y * fs;
            }
          }
          // Tầm xa trong tầm đánh: orbit/kiting/giãn không được bước vào vùng danger (cùng lý do với nhánh tiến quân); bị chặn thì đứng yên tick này và vẫn đánh thường
          const rgX = clampX(u.x + mvX, u.size);
          const rgY = clampY(u.y + mvY, u.size);
          if (isImmune(u, nowSec) || !entersDangerZone(u, rgX, rgY, this.castEvents, nowSec)) {
            u.x = rgX;
            u.y = rgY;
          }

        }

        // Đòn đánh thường: xem basicAttack.ts
        if (u.cd <= 0) performBasicAttack(this, u, t, nowSec);
      } else {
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
              const adist = Math.hypot(adx, ady);
              // Vùng giãn cách đội hình tự nhiên (personal space ~40px) giúp quân dàn rộng trên toàn bộ chiều cao sàn đấu
              const personalSpace = (u.size + ally.size) * 1.5 * spreadByTeam[u.team]; // > 1 khi thiên thạch sắp rơi hoặc chiêu AoE của địch đang cảnh báo -> giãn rộng hơn
              if (adist > 0.001 && adist < personalSpace) {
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
        const shouldFlank = pincerWing !== null || u.id % 2 === 1;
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
          const currentOffset = Math.abs(u.y - t.y);
          const flankSpreadFactor = Math.max(0, 1 - currentOffset / 75);
          const flankWeight = Math.min(pincerWing ? PINCER_FLANK_MAX_MULT : 0.45, (dist - reach) / (reach * 2)) * flankSpreadFactor;
          flX = pdx * flankSide * orient * flankWeight;
          flY = pdy * flankSide * orient * flankWeight;
        }

        const moveX0 = (dx / dist) * 0.75 + flX * 0.55 + spX * 0.55;
        const moveY0 = (dy / dist) * 0.75 + flY * 0.55 + spY * 0.55;
        // Sát thủ (Dio): đi vòng rìa cụm địch rồi mới lao vào (xem assassin.ts), thay vì đi thẳng vào trung tâm
        const asn = isAssassin(u) ? assassinApproachDir(this.units, u, t, dist, reach) : null;
        const moveX = asn ? asn.x + spX * 0.3 : moveX0;
        const moveY = asn ? asn.y + spY * 0.3 : moveY0;
        const mlen = Math.hypot(moveX, moveY) || 1;
        const ddSpeed = (u.dragonDanceUntil && nowSec < u.dragonDanceUntil) ? 1.25 : 1.0;
        const baseStep = Math.min(u.stats.moveSpeed * speedMult * ddSpeed * dt, dist - (isMelee ? contact : reach * RANGED_HOLD_FRAC));
        // Hậu tuyến (Pháp sư/Xạ thủ/Hỗ trợ) không tiến quá gần mục tiêu hơn tiền tuyến đồng đội + khoảng đệm (xem tactics.ts)
        const hold = backlineHoldDistance(u, t, this.units, this.assassinStrike[u.team]) ?? assassinHoldDistance(u, t, this.units, this.assassinStrike[u.team]);
        const step = hold === null ? baseStep : Math.max(0, Math.min(baseStep, dist - hold));
        // Hậu tuyến đứng lố phía trước tiền tuyến (ví dụ lúc đặt quân) thì tự lùi về đường giữ thay vì đứng yên (tactics.ts backlineRetreatDistance); lùi thẳng ra xa mục tiêu
        const over = Math.max(
          backlineRetreatDistance(u, t, this.units, dist, this.assassinStrike[u.team]),
          assassinRetreatDistance(u, t, this.units, dist, this.assassinStrike[u.team]), // sát thủ xếp đầu hàng cũng lùi về tập hợp sau tiền tuyến đến khi có tín hiệu lao vào
        );
        // Che chắn (peel) NGOÀI tầm: hậu tuyến bị áp sát thì rút về tiền tuyến dù mục tiêu chưa tới tầm đánh. Không được bước lọt vào vạch giữ (reach*RANGED_HOLD_FRAC) để hợp đồng hai pha khớp, và không bước vào vùng thiên thạch. Bỏ qua `hold` #3 (an toàn hơn giữ hàng).
        const flee = peelRetreatDir(u, this.units);
        if (flee) {
          const fs = u.stats.moveSpeed * speedMult * ddSpeed * dt;
          const fx = u.x + flee.x * fs;
          const fy = u.y + flee.y * fs;
          if (Math.hypot(t.x - fx, t.y - fy) >= (isMelee ? contact : reach * RANGED_HOLD_FRAC) && !entersMeteorZone(fx, fy, u.size, this.meteors, nowSec) && !entersDangerZone(u, fx, fy, this.castEvents, nowSec)) {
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
          if (!entersMeteorZone(bx, by, u.size, this.meteors, nowSec) && !entersDangerZone(u, bx, by, this.castEvents, nowSec)) {
            u.x = bx;
            u.y = by;
          }
        } else {
          // Không bước VÀO vùng danger (cùng luật với bước rút): nếu không, quân vừa chạy ra sẽ bị luật tiến quân kéo lại rồi lại chạy ra (rung ở biên vùng suốt Road Roller 4.6s). Quân miễn thương thì cứ đi.
          const apX = clampX(u.x + (moveX / mlen) * step, u.size);
          const apY = clampY(u.y + (moveY / mlen) * step, u.size);
          if (isImmune(u, nowSec) || !entersDangerZone(u, apX, apY, this.castEvents, nowSec)) {
            u.x = apX;
            u.y = apY;
          }

        }
      }
    }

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
    for (let gy = Math.max(0, cy - cellSpan); gy <= Math.min(ROWS - 1, cy + cellSpan); gy++) {
      for (let gx = Math.max(0, cx - cellSpan); gx <= Math.min(COLS - 1, cx + cellSpan); gx++) {
        const cell = grid[gy * COLS + gx];
        if (!cell) continue;
        for (const enemy of cell) {
          if (!enemy.alive || enemy.id === ignoreEnemyId) continue;
          const ex = u.x - enemy.x;
          const ey = u.y - enemy.y;
          const d = Math.hypot(ex, ey);
          if (d < 0.001 || d >= radius) continue;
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
    const peel = peelTarget(u, this.units, cur, (e) => isImmune(e, nowSec));
    if (peel) {
      if (peel.id !== u.targetId) u.retargetAt = nowSec + PEEL_HOLD_SEC;
      return peel;
    }
    // Đang giữ mục tiêu thì giữ tiếp, TRỪ khi mục tiêu vừa miễn thương (mất khóa 2.5s để đổi sang người đánh được)
    if (cur && cur.alive && !isImmune(cur, nowSec) && u.retargetAt !== undefined && nowSec < u.retargetAt) return cur;
    const nearest = this.nearestEnemy(u);
    if (!nearest) return null;
    // Mốc vùng gần = địch gần nhất KHÔNG miễn thương; nếu ai cũng miễn thương thì đành đánh người gần nhất
    let nearestOpenD = Infinity;
    for (const e of this.units) {
      if (!e.alive || e.team === u.team || isImmune(e, nowSec)) continue;
      nearestOpenD = Math.min(nearestOpenD, Math.hypot(e.x - u.x, e.y - u.y));
    }
    if (nearestOpenD === Infinity) return nearest;
    const fighterAssassin = isFighterAssassin(u); // Đấu sĩ+Sát thủ (Charizard): dùng tầm quét xa của sát thủ nhưng chấm điểm theo HÀNG địch, không theo "kẻ lẻ"
    const assassin = isAssassin(u);
    const dive = diveActive(u, this.units); // Tanker+Đấu sĩ (Regigigas) khi tuyến đầu địch yếu: ép hàng sau (tactics.ts diveActive)
    // Sát thủ quét xa hơn để thấy kẻ lẻ, và phạt địch đứng cùng đám (isolationFactor)
    const baseLimit = assassin ? Math.max(nearestOpenD * 1.6 + 40, ASSASSIN_SCAN_RANGE) : nearestOpenD * 1.6 + 40;
    const limit = dive ? Math.max(baseLimit, DIVE_SCAN_RANGE) : baseLimit; // ép hàng sau cần thấy hậu tuyến ở xa
    const faPlan = fighterAssassinPlan(u, this.units, limit, (e) => isImmune(e, nowSec)); // bảng hàng địch (null nếu không phải combo / đội hình phẳng)
    let best: Unit = nearest;
    let bestScore = Infinity;
    const lookup = (id: number) => this.byId.get(id);
    for (const e of this.units) {
      if (!e.alive || e.team === u.team || isImmune(e, nowSec)) continue; // bỏ qua người đang miễn 100% sát thương
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d > limit) continue;
      const hpFrac = e.maxHp > 0 ? Math.max(0, e.hp) / e.maxHp : 1;
      const score = d * (0.5 + 0.5 * hpFrac) * (assassin && !fighterAssassin ? isolationFactor(this.units, e) : 1) * targetClassFactor(u, e, this.units, lookup) * (faPlan ? fighterAssassinTargetFactor(faPlan, e) : 1) * (dive ? diveTargetFactor(e) : 1) * blitzkriegTargetFactor(u, e, this.teamPlans[u.team]) * (0.85 + this.rng() * 0.3);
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
    if (this.obstacles.length >= OBSTACLE_MAX) return;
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
    if (this.rng() < 0.8 && alive.length > 0) {
      // Chọn quân làm tâm: đội đang dẫn (tổng máu cao hơn) được trọng số 1 + METEOR_LEAD_BIAS, đội còn lại 1; hoà thì đều nhau. Vẫn đúng 1 lần gọi rng như trước (replay tất định).
      let hp0 = 0;
      let hp1 = 0;
      for (const u of alive) {
        if (u.team === 0) hp0 += u.hp;
        else hp1 += u.hp;
      }
      const leadTeam: Team | -1 = hp0 > hp1 ? 0 : hp1 > hp0 ? 1 : -1;
      const baseW = (u: Unit) => (u.team === leadTeam ? 1 + METEOR_LEAD_BIAS : 1);
      // Bên ĐÔNG hơn (nhiều quân sống hơn) được cộng thêm METEOR_CROWD_SIDE_BONUS (7 điểm %) xác suất bị chọn, trần METEOR_CROWD_SIDE_MAX_PROB. Làm bằng cách nhân trọng số cả hai bên với hệ số kBig/kSmall nên vẫn đúng 1 lần gọi rng.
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
        const pNew = Math.max(pBig, Math.min(pBig + METEOR_CROWD_SIDE_BONUS, METEOR_CROWD_SIDE_MAX_PROB));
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

    if (this.obstacles.length < OBSTACLE_MAX) {
      this.addObstacle({
        x: m.x,
        y: m.y,
        r: 14 * OBSTACLE_SIZE_MULT,
        bornAt: nowSec,
        solidAt: nowSec + 0.1,
        expireAt: nowSec + 7.0,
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
        this.knockback(u, dirX, dirY, 35, nowSec);
        if (!u.alive) continue; // va đá khi bị hất văng đã giết
        applyDebuff(u, 'stun', METEOR_STUN_DURATION);
        u.hurtUntil = nowSec + 0.35;

        const raw = Math.max(1, Math.min(METEOR_DAMAGE, Math.round(u.maxHp * meteorDamageFrac(nowSec)))); // 20% maxHp đầu trận -> 40% sau 60s, trần cố định 200
        // Luôn qua mitigate (Mega miễn, Multiscale, Road Roller...). Thiên thạch KẾT LIỄU được mọi quân: hết máu thì chết qua killUnit (Resurrect của Ho-oh vẫn kích hoạt).
        u.hp -= mitigate(u, raw);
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
  knockback(tgt: Unit, ux: number, uy: number, dist: number, nowSec: number) {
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
    const dmg = mitigate(tgt, Math.max(1, Math.round(tgt.maxHp * OBSTACLE_CRASH_HP_FRAC * force)));
    if (dmg > 0) {
      tgt.hp -= dmg;
      tgt.hurtUntil = nowSec + 0.35;
      applyDebuff(tgt, 'stun', OBSTACLE_CRASH_STUN);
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
    for (const o of this.obstacles) {
      if (nowSec < o.solidAt) continue;
      for (const u of this.units) {
        if (!u.alive || u.isTimeFrozen) continue;
        const dx = u.x - o.x;
        const dy = u.y - o.y;
        const min = o.r + u.size * 0.4;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (d >= min) continue;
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
      const g: Unit[][] = new Array(COLS * ROWS);
      this.grids[t] = g;
    }
    for (const u of this.units) {
      if (!u.alive) continue;
      const g = this.grids[u.team];
      const i = cellY(u.y) * COLS + cellX(u.x);
      (g[i] ||= []).push(u);
    }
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
    for (const u of this.units) {
      if (!u.alive) continue;
      const cx = cellX(u.x);
      const cy = cellY(u.y);
      for (const t of [0, 1]) {
        const g = this.grids[t];
        for (let gy = Math.max(0, cy - 1); gy <= Math.min(ROWS - 1, cy + 1); gy++) {
          for (let gx = Math.max(0, cx - 1); gx <= Math.min(COLS - 1, cx + 1); gx++) {
            const cell = g[gy * COLS + gx];
            if (!cell) continue;
            for (const v of cell) {
              if (v === u || !v.alive) continue;
              const dx = u.x - v.x;
              let dy = u.y - v.y;
              // Nếu hai quân đối đầu quá thẳng hàng ngang (|dy| < 4), thêm độ lệch đẩy dọc nhẹ để chúng trượt qua nhau
              if (Math.abs(dy) < 4) {
                dy = u.id > v.id ? 6 : -6;
              }
              const d = Math.hypot(dx, dy) || 0.0001;
              const min = ((u.size + v.size) / 2) * 0.95;
              if (d < min) {
                // Quân đang bị đóng băng thời gian đứng yên tuyệt đối: chỉ bên kia bị đẩy ra
                if (!u.isTimeFrozen) {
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
