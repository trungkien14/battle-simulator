import React, { useEffect, useRef, useState } from 'react';
import { Image as RNImage, GestureResponderEvent, LayoutChangeEvent, PanResponder, PanResponderGestureState, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { sound } from './src/audio/sound';
import { BattleCanvas } from './src/render/BattleCanvas';
import { notifyRedraw, useRedraw } from './src/render/redraw';
import { PLAN_LABEL, planOverlay } from './src/render/planOverlay';
import { BattleStatsPanel } from './src/render/BattleStatsPanel';
import { hasSprite, prewarmSprites } from './src/render/sprites';
import { Sim, sideOf } from './src/sim/sim';
import { paceAt } from './src/sim/pacing';
import { resetTension, tension, updateTension } from './src/sim/tension';
import type { TeamPlanKind } from './src/sim/tactics';
import { makeStats, STAT_INFO, StatKey } from './src/sim/stats';
import { SkillCastEvent, Team, Unit, UnitClass, UnitDef, WORLD } from './src/sim/types';
import unitDefs from './src/data/units.json';

// JSON chỉ khai báo chỉ số khác mặc định -> makeStats điền đủ 19 chỉ số
const INITIAL_DEFS: UnitDef[] = unitDefs.map((d) => ({ ...d, classes: d.classes as UnitClass[], stats: makeStats(d.stats) }));
const PORTRAITS: Record<string, any> = {
  lugia: require('./assets/units/lugia/portrait.png'),
  hooh: require('./assets/units/hooh/portrait.png'),
  charizard: require('./assets/units/charizard/portrait.png'),
  rayquaza: require('./assets/units/rayquaza/portrait.png'),
  regigigas: require('./assets/units/regigigas/portrait.png'),
  dio: require('./assets/units/dio/portrait.png'),
  black_kyurem: require('./assets/units/black_kyurem/portrait.png'),
  cresselia: require('./assets/units/cresselia/portrait.png'),
  keldeo: require('./assets/units/keldeo/portrait.png'),
};
/**
 * Căn khung riêng cho chân dung có mặt lệch tâm (ảnh gốc 64x64, không sửa được file): phóng `zoom` lần quanh tâm rồi dời để
 * điểm (cx, cy) (toạ độ pixel ảnh gốc) nằm giữa khung. Dio: khuôn mặt nằm lệch phải-dưới, cắt sát mép phải/dưới nên chọn
 * cửa sổ [13..63] để không lộ vùng trong suốt.
 */
const PORTRAIT_FRAMING: Record<string, { zoom: number; cx: number; cy: number }> = {
  dio: { zoom: 1.3, cx: 38, cy: 38 },
};
function Portrait({ id, size, radius = 4 }: { id: string; size: number; radius?: number }) {
  const src = PORTRAITS[id];
  if (!src) {
    const def = INITIAL_DEFS.find((d) => d.id === id);
    return <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: def?.color ?? '#38bdf8' }} />;
  }
  const f = PORTRAIT_FRAMING[id];
  const tx = f ? -((f.cx - 32) / 64) * size * f.zoom : 0;
  const ty = f ? -((f.cy - 32) / 64) * size * f.zoom : 0;
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}>
      <RNImage
        source={src}
        style={{ width: size, height: size, transform: f ? [{ translateX: tx }, { translateY: ty }, { scale: f.zoom }] : undefined }}
      />
    </View>
  );
}
const DT = 1 / 30; // fixed timestep: 30 tick/giây
const SPEED_OPTIONS = [0.5, 1, 2, 4] as const;
type BattleSpeed = (typeof SPEED_OPTIONS)[number];
const TEAM_COLOR = ['#3b82f6', '#ef4444'];
const EDGE = 90; // vùng sát mép màn hình (px) tự cuộn map khi đang kéo quân
const EDGE_SPEED = 600; // px/giây
const EDGE_Y = 56; // vùng sát mép trên/dưới (px) tự cuộn dọc khi đang kéo quân (hẹp hơn EDGE vì khay thẻ nằm sát đáy)
const TAP_SLOP = 10; // ngón tay dịch < 10px thì coi là chạm (tap), không phải kéo
const ZOOM_MAX = 2.5; // zoom 2 ngón tối đa (nhìn chi tiết)
/** Zoom nhỏ nhất = map vuông vừa KHÍT khung nhìn (fit 100%, thấy trọn map, hai bên có dải đen nếu màn rộng hơn map); tối đa 1 = mức mặc định thì không bắt buộc zoom ra hơn. */
function minZoomFor(w: number, h: number): number {
  if (w <= 0 || h <= 0) return 1;
  const base = h / WORLD.viewH;
  return Math.min(1, Math.min(w / WORLD.w, h / WORLD.h) / base);
}
/** Kẹp camera 1 trục: map lớn hơn khung nhìn thì giữ trong [0, world-view]; nhỏ hơn (zoom fit) thì CĂN GIỮA (cam âm). */
function clampAxis(c: number, world: number, view: number): number {
  const max = world - view;
  return max <= 0 ? max / 2 : Math.min(max, Math.max(0, c));
}
const FLOAT_TEXT_MAX = 6; // tối đa số chữ tên chiêu (mỗi chữ = 1 View native) hiện cùng lúc
const FLOAT_TEXT_LIFE = 0.8; // giây

/**
 * Key React cho chữ nổi: mỗi sự kiện (object) nhận 1 số thứ tự duy nhất, gán 1 lần rồi giữ nguyên.
 * Không ghép từ casterId/skillId/time vì nhiều sự kiện có thể trùng cả 3 (vd 2 thiên thạch cùng chạm đất 1 tick: casterId -1, 'meteor_impact').
 * WeakMap nên sự kiện bị sim dọn đi thì entry cũng tự được thu hồi.
 */
const castTextIds = new WeakMap<SkillCastEvent, number>();
let castTextSeq = 0;
function castTextKey(ev: SkillCastEvent): string {
  let id = castTextIds.get(ev);
  if (id === undefined) {
    id = ++castTextSeq;
    castTextIds.set(ev, id);
  }
  return `cast-txt-${id}`;
}

/**
 * Chọn sự kiện chiêu cần hiện chữ nổi: còn sống, nằm trong màn hình, tối đa FLOAT_TEXT_MAX cái MỚI nhất.
 * Mỗi chữ là 1 View native + textShadow (đắt hơn node Skia nhiều), nên khi 30 quân cùng tung chiêu phải chặn số lượng.
 */
function visibleCastTexts(sim: Sim, camX: number, camY: number, scale: number, viewW: number, viewH: number) {
  const nowSec = sim.tick / 30;
  const out: typeof sim.castEvents = [];
  for (let i = sim.castEvents.length - 1; i >= 0 && out.length < FLOAT_TEXT_MAX; i--) {
    const ev = sim.castEvents[i];
    if (!ev.skillName) continue;
    const age = nowSec - ev.time;
    if (age < 0 || age > FLOAT_TEXT_LIFE) continue;
    const sx = (ev.x1 - camX) * scale;
    if (sx < -80 || sx > viewW + 80) continue; // ngoài màn hình: khỏi dựng View
    const sy = (ev.y1 - camY) * scale;
    if (sy < -80 || sy > viewH + 80) continue;
    out.push(ev);
  }
  return out;
}

/**
 * Lấy các sự kiện chiêu MỚI mà chưa phát âm thanh, theo thứ tự thời gian, tối đa `maxCount` cái mới nhất.
 * Cách hoạt động: mỗi sự kiện là một object riêng, nên ghi nhớ bằng `handled` (WeakSet) để mỗi sự kiện chỉ được xử lý đúng 1 lần.
 * Không dựa vào vị trí/độ dài mảng nữa vì `sim.step` dọn sự kiện cũ ở đầu mảng (làm lệch chỉ số và bỏ sót tiếng chiêu mới),
 * và vì sự kiện có vùng `danger` (Road Roller) nằm lại mảng lâu hơn. Sự kiện bị cắt bởi `maxCount` vẫn được đánh dấu đã xử lý (không phát bù ở frame sau).
 */
function takeNewCastEvents(sim: Sim, handled: WeakSet<SkillCastEvent>, maxCount: number): SkillCastEvent[] {
  const fresh: SkillCastEvent[] = [];
  for (const ev of sim.castEvents) {
    if (handled.has(ev)) continue;
    handled.add(ev);
    fresh.push(ev);
  }
  return fresh.length > maxCount ? fresh.slice(fresh.length - maxCount) : fresh;
}

function getStatStep(key: StatKey): number {
  if (
    key === 'critRate' ||
    key === 'cooldownReduction' ||
    key === 'armorPierce' ||
    key === 'magicPierce' ||
    key === 'lifeSteal' ||
    key === 'magicLifeSteal' ||
    key === 'tenacity' ||
    key === 'dodge'
  ) {
    return 0.05;
  }
  if (key === 'maxHp') return 20;
  if (key === 'maxMana') return 10;
  if (key === 'moveSpeed' || key === 'attackRange') return 5;
  if (key === 'attackSpeed' || key === 'critDamage') return 0.1;
  return 1;
}

function formatStatVal(key: StatKey, val: number): string {
  if (
    key === 'critRate' ||
    key === 'cooldownReduction' ||
    key === 'armorPierce' ||
    key === 'magicPierce' ||
    key === 'lifeSteal' ||
    key === 'magicLifeSteal' ||
    key === 'tenacity' ||
    key === 'dodge'
  ) {
    return `${Math.round(val * 100)}% (${val.toFixed(2)})`;
  }
  if (key === 'critDamage') {
    return `x${val.toFixed(1)}`;
  }
  if (key === 'attackSpeed') {
    return `${val.toFixed(2)}/s`;
  }
  return `${val}`;
}

const PLAN_TOAST_SEC = 1.8; // chữ nổi "đội X đổi kế hoạch" hiện bao lâu (giây, đồng hồ thật)

/** Chữ nổi báo một đội vừa chuyển sang kế hoạch mới (B16). `until` = mốc performance.now() (ms) hết hiển thị. */
interface PlanToast {
  team: Team;
  text: string;
  until: number;
}

interface Drag {
  def: UnitDef;
  x: number; // toạ độ page của ngón tay
  y: number;
}

export default function App() {
  const simRef = useRef<Sim>(new Sim(1, (Math.random() * 4294967296) >>> 0)); // seed trận cố định, seed địa hình/cỏ ngẫu nhiên mỗi lần mở app
  const sim = simRef.current;
  const [defs, setDefs] = useState<UnitDef[]>(INITIAL_DEFS);
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedDefId, setSelectedDefId] = useState<string>('lugia');
  const [, setFrame] = useState(0);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<Drag | null>(null);
  const [trayOpen, setTrayOpen] = useState(true);
  const [shuffleOpen, setShuffleOpen] = useState(false); // menu chọn bên để xáo trộn
  const [isMuted, setIsMuted] = useState(sound.isMuted);
  const [randomEvents, setRandomEvents] = useState(sim.randomEventsEnabled); // công tắc sự kiện ngẫu nhiên (thiên thạch, đá tự sinh); giữ nguyên qua Chơi lại/Xóa quân
  const [planOn, setPlanOn] = useState(planOverlay.enabled); // công tắc lớp hiển thị kế hoạch đội (B16, chỉ trình diễn)
  const [hudHidden, setHudHidden] = useState(false); // ẩn toàn bộ nút/HUD để quan sát trận; chỉ còn nút 👁 nhỏ để hiện lại
  const [togglesOpen, setTogglesOpen] = useState(false); // menu gộp: Âm thanh / Sự kiện / Kế hoạch (công tắc) + Địa hình & cỏ (nút random)
  const [planToasts, setPlanToasts] = useState<(PlanToast | null)[]>([null, null]); // chữ nổi đổi kế hoạch theo đội (0 = Xanh, 1 = Đỏ)
  const [battleSpeed, setBattleSpeed] = useState<BattleSpeed>(1);
  const [paused, setPaused] = useState(false);
  const speedRef = useRef<BattleSpeed>(1);
  const pausedRef = useRef(false);
  speedRef.current = battleSpeed;
  pausedRef.current = paused;

  const rootRef = useRef<any>(null);
  const origin = useRef({ x: 0, y: 0 }); // góc trên-trái của root trên màn hình
  const camRef = useRef(0); // mép trái khung nhìn (toạ độ thế giới)
  const camInit = useRef(false);
  const zoomRef = useRef(1); // hệ số zoom 2 ngón: 1 = vừa chiều cao khung nhìn; <1 xem toàn cảnh; >1 xem chi tiết
  const pinch = useRef<{ dist: number; zoom: number; wx: number; wy: number } | null>(null); // pinch đang chạy: khoảng cách 2 ngón + zoom lúc bắt đầu + điểm thế giới dưới tâm 2 ngón
  const panOff = useRef({ x: 0, y: 0 }); // g.dx/dy lúc pinch kết thúc, trừ đi để camera không nhảy khi còn 1 ngón
  const camYRef = useRef(0); // mép trên khung nhìn (toạ độ thế giới); sân cao hơn khung nhìn nên cuộn dọc được
  const edgeArmedY = useRef(false); // tự cuộn dọc chỉ bật sau khi ngón tay đã RỜI vùng mép dọc (kéo thẻ từ khay sát đáy không bị cuộn ngay)
  const lastPanAt = useRef(0); // lần vuốt camera gần nhất (ms); vừa vuốt thì camera tự bám cặp cuối tạm nhường tay người chơi
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouch = useRef({ x: 0, y: 0 });
  const startTouch = useRef({ x: 0, y: 0 }); // điểm chạm đầu, để phân biệt chạm nhanh (tap) với kéo
  const pickedRef = useRef<Unit | null>(null); // quân đã đặt đang được kéo để đổi vị trí
  const grabOffset = useRef({ dx: 0, dy: 0 }); // lệch giữa tâm quân và ngón tay lúc bắt (để quân không bị nhảy)

  // Sân luôn vừa khít `viewH` (360) theo CHIỀU CAO màn hình; map lớn hơn cả hai chiều nên cuộn ngang (camX) và dọc (camY)
  const scale = area.h > 0 ? (area.h / WORLD.viewH) * zoomRef.current : 0;
  const scaleRef = useRef(0);
  const areaRef = useRef(area);
  scaleRef.current = scale;
  areaRef.current = area;

  const clampCam = (c: number) => {
    const sc = scaleRef.current;
    if (sc === 0) return 0;
    return clampAxis(c, WORLD.w, areaRef.current.w / sc);
  };
  const clampCamY = (c: number) => {
    const sc = scaleRef.current;
    if (sc === 0) return 0;
    return clampAxis(c, WORLD.h, areaRef.current.h / sc);
  };

  // Vòng lặp: accumulator -> số tick cố định; thêm tự cuộn camera khi kéo quân sát mép
  useEffect(() => {
    let last = performance.now();
    let acc = 0;
    let raf = 0;
    let lastPhase = sim.phase;
    let uiTick = 0;
    const handledCasts = new WeakSet<SkillCastEvent>(); // sự kiện chiêu đã xử lý âm thanh (xem takeNewCastEvents)
    let lastDraw = 0; // mốc thời gian lần vẽ gần nhất (để giới hạn ~30fps khi đông quân)
    const lastPlan: TeamPlanKind[] = ['none', 'none']; // kế hoạch mỗi đội ở khung trước, để phát hiện lúc đổi (chữ nổi)
    const loop = (t: number) => {
      const dt = Math.min(t - last, 100) / 1000; // chặn khi app bị treo/nền
      last = t;
      let dirty = false;

      const d = dragRef.current;
      if (d && scaleRef.current > 0) {
        const lx = d.x - origin.current.x;
        const w = areaRef.current.w;
        let v = 0;
        if (lx < EDGE) v = -(EDGE - lx) / EDGE;
        else if (lx > w - EDGE) v = (lx - (w - EDGE)) / EDGE;
        const ly = d.y - origin.current.y;
        const hh = areaRef.current.h;
        let vy = 0;
        if (ly < EDGE_Y) vy = -(EDGE_Y - ly) / EDGE_Y;
        else if (ly > hh - EDGE_Y) vy = (ly - (hh - EDGE_Y)) / EDGE_Y;
        if (vy === 0) edgeArmedY.current = true;
        else if (!edgeArmedY.current) vy = 0;
        if (v !== 0 || vy !== 0) {
          if (v !== 0) camRef.current = clampCam(camRef.current + (v * EDGE_SPEED * dt) / scaleRef.current);
          if (vy !== 0) camYRef.current = clampCamY(camYRef.current + (vy * EDGE_SPEED * dt) / scaleRef.current);
          dragPicked(); // camera đổi thì quân đang kéo phải theo ngón tay
          dirty = true;
        }
      }

      // Trình diễn căng thẳng (chỉ trình diễn, không đổi kết quả): camera bám cặp cuối + nhạc dồn. Không còn slow-mo.
      if (!pausedRef.current) {
        updateTension(sim, dt * speedRef.current);
        if (tension.focus && scaleRef.current > 0 && !dragRef.current && performance.now() - lastPanAt.current > 2000) {
          const target = clampCam(tension.focus.x - areaRef.current.w / scaleRef.current / 2);
          camRef.current += (target - camRef.current) * Math.min(1, dt * 3);
          const targetY = clampCamY(tension.focus.y - areaRef.current.h / scaleRef.current / 2);
          camYRef.current += (targetY - camYRef.current) * Math.min(1, dt * 3);
          dirty = true;
        }
      }
      sound.setBgmIntensity(tension.level);

      if (sim.phase === 'fighting' && !pausedRef.current) {
        acc += dt * speedRef.current;
        const maxSteps = Math.max(2, Math.ceil(2 * speedRef.current));
        let steps = 0;
        while (acc >= DT && steps < maxSteps) {
          sim.step(DT);
          acc -= DT;
          steps++;
        }
        if (acc >= DT) acc = 0; // chặn vòng xoáy tụt FPS khi khung hình bị trễ trên thiết bị yếu
        dirty = true;
        // Chữ nổi khi một đội chuyển sang kế hoạch mới (chỉ đọc sim; chuyển về 'none' thì không báo)
        for (const team of [0, 1] as Team[]) {
          const kind = sim.planOf(team).kind;
          if (kind !== lastPlan[team] && kind !== 'none' && planOverlay.enabled) {
            const toast: PlanToast = { team, text: `${team === 0 ? 'Xanh' : 'Đỏ'}: ${PLAN_LABEL[kind]}!`, until: performance.now() + PLAN_TOAST_SEC * 1000 };
            setPlanToasts((prev) => {
              const next = [...prev];
              next[team] = toast;
              return next;
            });
          }
          lastPlan[team] = kind;
        }
        if (sim.hitOccurred) {
          sound.play('hit', 0.65);
          sim.hitOccurred = false;
        }
        if (sim.shootOccurred) {
          sound.play('shoot', 0.7);
          sim.shootOccurred = false;
        }
        if (sim.castEvents.length > 0) {
          // Khi giao tranh đông quân, chỉ phát tối đa 3 kỹ năng mới nhất mỗi frame để bảo vệ luồng âm thanh
          for (const ev of takeNewCastEvents(sim, handledCasts, 3)) {
            if (ev.skillId === 'aeroblast') sound.play('aeroblast');
            else if (ev.skillId === 'sacred_fire') sound.play('sacred_fire');
            else if (ev.skillId === 'brave_bird') sound.play('brave_bird');
            else if (ev.skillId === 'recover') sound.play('recover');
            else if (ev.skillId === 'whirlwind') sound.play('whirlwind');
            else if (ev.skillId === 'dragon_claw') sound.play('dragon_claw');
            else if (ev.skillId === 'flare_blitz') sound.play('sacred_fire');
            else if (ev.skillId === 'mega_charging') sound.play('mega_evolution');
            else if (ev.skillId === 'mega_evolution') sound.play('sacred_fire');
            else if (ev.skillId === 'dragon_ascent') sound.play('dragon_ascent');
            else if (ev.skillId === 'earthquake') sound.play('earthquake');
            else if (ev.skillId === 'rock_slide') sound.play('rock_slide');
            else if (ev.skillId === 'muda_hit') sound.play('muda', 0.75);
            else if (ev.skillId === 'time_stop') sound.play('time_stop', 1.0);
            else if (ev.skillId === 'road_roller') sound.play('road_roller', 0.469805625); // 0.52200625 * 0.9: giảm thêm 10% (gốc 1.0 -> 0.85 -> 0.7225 -> 0.614125 -> 0.52200625 -> 0.469805625)
            else if (ev.skillId === 'meteor_impact') sound.play('earthquake', 1.0);
            // road_roller_muda: KHÔNG phát muda riêng để tránh chồng âm với road_roller.mp3
            // wryyy_impact: không phát âm thanh riêng (road_roller.mp3 đã bao trọn âm thanh xe lu + đấm + phát nổ, không có WRYYY)
          }
        }
      } else {
        acc = 0;
        if (sim.phase !== 'fighting') {
          lastPlan[0] = 'none'; // hết trận/đặt quân lại: trận sau báo lại từ đầu
          lastPlan[1] = 'none';
        }
      }
      if (sim.phase === 'ended' && lastPhase === 'fighting') {
        sound.play('victory');
        sound.stopBgm();
      }
      if (!dirty && sim.units.some((u) => hasSprite(u.defId))) dirty = true; // có nhân vật animation -> vẽ liên tục kể cả lúc đặt quân
      if (dirty) {
        // Sim chỉ chạy 30 tick/s nên vẽ >30fps khi đông quân chỉ tốn công dựng lại cây Skia trên JS thread mà không thêm thông tin.
        // Từ 12 quân trở lên: vẽ tối đa ~30fps (ngưỡng 30ms < 33.3ms để không lệch nhịp 60Hz). Dưới 12 quân vẫn vẽ mọi khung.
        if (sim.units.length < 12 || t - lastDraw >= 30) {
          lastDraw = t;
          notifyRedraw(); // canvas + minimap vẽ lại, App thì không
        }
      }
      // App (đếm quân, trạng thái) chỉ cần cập nhật thưa hoặc khi đổi phase
      if (sim.phase !== lastPhase || (sim.phase === 'fighting' && !pausedRef.current && ++uiTick % 6 === 0)) {
        lastPhase = sim.phase;
        setFrame((f) => f + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sim]);

  const redraw = () => {
    setFrame((f) => f + 1);
    notifyRedraw();
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    zoomRef.current = Math.min(ZOOM_MAX, Math.max(minZoomFor(w, h), zoomRef.current));
    const sc = (h / WORLD.viewH) * zoomRef.current;
    // lần đầu: căn giữa vào dải đường (nơi hai bên sẽ gặp nhau)
    camRef.current = clampAxis(camInit.current ? camRef.current : WORLD.wallX - w / sc / 2, WORLD.w, w / sc);
    camYRef.current = clampAxis(camInit.current ? camYRef.current : (WORLD.h - h / sc) / 2, WORLD.h, h / sc); // lần đầu: căn giữa theo chiều dọc
    camInit.current = true;
    rootRef.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number, pageY: number) => (origin.current = { x: pageX, y: pageY }));
    setArea({ w, h });
  };

  // ---- Vuốt để di chuyển tầm nhìn: vuốt phải = nhìn sang trái ----
  const panStart = useRef(0);
  const panStartY = useRef(0);

  // page -> thế giới, chỉ đọc ref nên an toàn khi gọi từ PanResponder/vòng lặp (tạo 1 lần)
  const toWorldRef = (px: number, py: number) => ({
    wx: camRef.current + (px - origin.current.x) / scaleRef.current,
    wy: camYRef.current + (py - origin.current.y) / scaleRef.current,
  });
  const dragPicked = () => {
    const u = pickedRef.current;
    const f = dragRef.current;
    if (!u || !f) return;
    const { wx, wy } = toWorldRef(f.x, f.y);
    sim.moveUnit(u, wx + grabOffset.current.dx, wy + grabOffset.current.dy);
  };
  const endPick = () => {
    pickedRef.current = null;
    dragRef.current = null;
    notifyRedraw();
  };
  // Pinch 2 ngón: zoom quanh tâm 2 ngón (điểm thế giới dưới tay giữ nguyên), kéo 2 ngón cũng dịch camera. Trả true = sự kiện đã xử lý như pinch.
  const handlePinch = (e: GestureResponderEvent, g: PanResponderGestureState): boolean => {
    const t = e.nativeEvent.touches;
    if (t.length < 2) {
      if (pinch.current) {
        pinch.current = null; // còn 1 ngón: đặt lại mốc vuốt để camera không nhảy
        panStart.current = camRef.current;
        panStartY.current = camYRef.current;
        panOff.current = { x: g.dx, y: g.dy };
      }
      return false;
    }
    const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
    const mx = (t[0].pageX + t[1].pageX) / 2;
    const my = (t[0].pageY + t[1].pageY) / 2;
    if (!pinch.current) {
      if (dist < 1) return true;
      const { wx, wy } = toWorldRef(mx, my);
      pinch.current = { dist, zoom: zoomRef.current, wx, wy };
      return true;
    }
    const p = pinch.current;
    const a = areaRef.current;
    zoomRef.current = Math.min(ZOOM_MAX, Math.max(minZoomFor(a.w, a.h), (p.zoom * dist) / p.dist));
    scaleRef.current = (a.h / WORLD.viewH) * zoomRef.current;
    camRef.current = clampCam(p.wx - (mx - origin.current.x) / scaleRef.current);
    camYRef.current = clampCamY(p.wy - (my - origin.current.y) / scaleRef.current);
    lastPanAt.current = performance.now();
    return true;
  };
  const pan = useRef(
    PanResponder.create({
      // Chạm trúng quân (lúc đặt quân) -> nhận cử chỉ ngay để kéo quân; chạm chỗ trống -> để vuốt camera
      onStartShouldSetPanResponder: (e) => {
        if (sim.phase !== 'placing' || scaleRef.current === 0) return false;
        const { wx, wy } = toWorldRef(e.nativeEvent.pageX, e.nativeEvent.pageY);
        pickedRef.current = sim.unitAt(wx, wy, 12 / scaleRef.current); // dư 12px cho ngón tay
        return pickedRef.current !== null;
      },
      onMoveShouldSetPanResponder: (e, g) => e.nativeEvent.touches.length >= 2 || Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
      onPanResponderGrant: (e) => {
        pinch.current = null;
        panOff.current = { x: 0, y: 0 }; // gesture mới: bỏ mốc lệch của pinch lần trước
        panStart.current = camRef.current;
        panStartY.current = camYRef.current;
        edgeArmedY.current = false;
        const u = pickedRef.current;
        if (u) {
          const { wx, wy } = toWorldRef(e.nativeEvent.pageX, e.nativeEvent.pageY);
          grabOffset.current = { dx: u.x - wx, dy: u.y - wy };
          dragRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          notifyRedraw();
        }
      },
      onPanResponderMove: (e, g) => {
        if (!pickedRef.current && handlePinch(e, g)) {
          notifyRedraw();
          return;
        }
        if (pickedRef.current) {
          dragRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          dragPicked();
        } else {
          camRef.current = clampCam(panStart.current - (g.dx - panOff.current.x) / scaleRef.current);
          camYRef.current = clampCamY(panStartY.current - (g.dy - panOff.current.y) / scaleRef.current);
          lastPanAt.current = performance.now();
        }
        notifyRedraw();
      },
      onPanResponderRelease: () => {
        pinch.current = null;
        endPick();
        redraw(); // App render lại để scale/chữ nổi/ghost khớp zoom mới
      },
      onPanResponderTerminate: () => {
        pinch.current = null;
        endPick();
        redraw();
      },
    })
  ).current;

  const toWorld = (px: number, py: number) => ({
    wx: camRef.current + (px - origin.current.x) / scale,
    wy: camYRef.current + (py - origin.current.y) / scale,
  });

  // ---- Kéo thẻ nhân vật lên sân ----
  const onDragStart = (def: UnitDef, px: number, py: number) => {
    rootRef.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number, pageY: number) => (origin.current = { x: pageX, y: pageY }));
    lastTouch.current = { x: px, y: py };
    startTouch.current = { x: px, y: py };
    edgeArmedY.current = false;
    dragRef.current = { x: px, y: py };
    setDrag({ def, x: px, y: py });
  };
  const onDragMove = (px: number, py: number) => {
    lastTouch.current = { x: px, y: py };
    dragRef.current = { x: px, y: py };
    setDrag((d) => (d ? { ...d, x: px, y: py } : d));
  };
  const onDragEnd = (def: UnitDef, px: number, py: number) => {
    const p = Number.isFinite(px) ? { x: px, y: py } : lastTouch.current;
    const moved = Math.hypot(p.x - startTouch.current.x, p.y - startTouch.current.y);
    let placed: Unit | null = null;
    if (moved < TAP_SLOP) {
      // Chạm nhanh vào thẻ: sinh quân quanh GIỮA MÀN HÌNH, tự né vị trí quân đã có
      placed = sim.spawnNear(def, camRef.current + area.w / 2 / scale, camYRef.current + area.h / 2 / scale);
    } else {
      const { wx, wy } = toWorld(p.x, p.y);
      placed = sim.place(def, sideOf(wx), wx, wy); // bên nào của sân -> đội đó; sai vùng thì place trả null
    }
    if (placed) {
      prewarmSprites(placed.defId); // giải mã sheet ngay lúc đặt, không để khựng giữa trận
      sound.play('place');
    }
    dragRef.current = null;
    setDrag(null);
    redraw();
  };
  const onDragCancel = () => {
    dragRef.current = null;
    setDrag(null);
  };

  const doShuffle = (teams: Team[]) => {
    if (sim.shuffleTeams(teams) > 0) sound.play('place');
    setShuffleOpen(false);
    redraw();
  };

  const placing = sim.phase === 'placing';
  const fighting = sim.phase === 'fighting';
  const status = placing ? 'Đặt quân' : fighting ? (paused ? 'Tạm dừng' : 'Đang đánh') : 'Kết thúc';
  const togglePause = () => {
    if (!fighting) return;
    setPaused((p) => {
      const next = !p;
      pausedRef.current = next;
      sound.setBgmPaused(next);
      return next;
    });
    notifyRedraw();
  };
  const selectSpeed = (sp: BattleSpeed) => {
    speedRef.current = sp;
    setBattleSpeed(sp);
  };

  const updateStat = (defId: string, key: StatKey, delta: number) => {
    setDefs((prev) =>
      prev.map((d) => {
        if (d.id !== defId) return d;
        const curVal = d.stats[key];
        let newVal = Math.round((curVal + delta) * 100) / 100;

        if (
          key === 'critRate' ||
          key === 'cooldownReduction' ||
          key === 'armorPierce' ||
          key === 'magicPierce' ||
          key === 'lifeSteal' ||
          key === 'magicLifeSteal' ||
          key === 'tenacity' ||
          key === 'dodge'
        ) {
          newVal = Math.max(0, Math.min(1, newVal));
        } else if (key === 'maxHp') {
          newVal = Math.max(10, newVal);
        } else if (key === 'attackSpeed') {
          newVal = Math.max(0.1, newVal);
        } else if (key === 'attackRange') {
          newVal = Math.max(2, newVal);
        } else if (key === 'moveSpeed') {
          newVal = Math.max(5, newVal);
        } else {
          newVal = Math.max(0, newVal);
        }

        const nextStats = { ...d.stats, [key]: newVal };
        for (const u of sim.units) {
          if (u.defId === defId) {
            u.stats = { ...nextStats };
            u.maxHp = nextStats.maxHp;
            u.maxMana = nextStats.maxMana;
            u.hp = Math.min(u.hp, u.maxHp);
          }
        }
        return { ...d, stats: nextStats };
      })
    );
    redraw();
  };

  const resetDefToDefault = (defId: string) => {
    const rawDef = unitDefs.find((u) => u.id === defId);
    if (!rawDef) return;
    const defaultStats = makeStats(rawDef.stats);
    setDefs((prev) =>
      prev.map((d) => {
        if (d.id !== defId) return d;
        for (const u of sim.units) {
          if (u.defId === defId) {
            u.stats = { ...defaultStats };
            u.maxHp = defaultStats.maxHp;
            u.maxMana = defaultStats.maxMana;
            u.hp = Math.min(u.hp, u.maxHp);
          }
        }
        return { ...d, stats: defaultStats };
      })
    );
    redraw();
  };

  const selectedDef = defs.find((d) => d.id === selectedDefId) || defs[0];

  let ghost: React.ReactElement | null = null;
  if (drag && scale > 0) {
    const { wx, wy } = toWorld(drag.x, drag.y);
    const team = sideOf(wx);
    const ok = sim.canPlace(team, wx, wy, drag.def.size);
    const gs = Math.max(18, drag.def.size * scale);
    ghost = (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: drag.x - origin.current.x - gs / 2,
          top: drag.y - origin.current.y - gs / 2,
          width: gs,
          height: gs,
          backgroundColor: drag.def.color,
          borderWidth: 2,
          borderColor: ok ? TEAM_COLOR[team] : '#ef4444',
          opacity: ok ? 0.95 : 0.45,
          overflow: 'hidden',
          borderRadius: 4,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {PORTRAITS[drag.def.id] && (
          <Portrait id={drag.def.id} size={gs} radius={0} />
        )}
      </View>
    );
  }

  return (
    <View ref={rootRef} collapsable={false} style={s.root} onLayout={onLayout}>
      <StatusBar hidden />

      {/* Sân full màn hình, vuốt ngang để dịch camera */}
      {scale > 0 && (
        <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <BattleCanvas
              sim={sim}
              width={area.w}
              height={area.h}
              scaleRef={scaleRef}
              camRef={camRef}
              camYRef={camYRef}
              pickedRef={pickedRef}
            />
          </View>
        </View>
      )}

      {/* Lớp UI nằm đè lên sân; box-none để vùng trống vẫn cho vuốt xuống sân */}
      {scale > 0 && (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <View pointerEvents="box-none" style={s.topLeft}>
            <View pointerEvents="none" style={s.pill}>
              <View
                style={[
                  s.phaseDot,
                  {
                    backgroundColor:
                      fighting ? (paused ? '#fbbf24' : '#22c55e') : sim.phase === 'ended' ? '#f59e0b' : '#38bdf8',
                  },
                ]}
              />
              <Text style={s.pillText}>{fighting ? `${status} · Hồi ${paceAt(sim.tick / 30).phase}` : status}</Text>
              <View style={s.pillDivider} />
              <Text style={[s.teamCount, { color: '#60a5fa' }]}>Xanh {sim.count(0)}</Text>
              <Text style={s.teamSep}>·</Text>
              <Text style={[s.teamCount, { color: '#f87171' }]}>Đỏ {sim.count(1)}</Text>
              {fighting && (hudHidden || (planOn && (sim.planOf(0).kind !== 'none' || sim.planOf(1).kind !== 'none'))) && (
                <>
                  <View style={s.pillDivider} />
                  <Text style={[s.teamCount, { color: '#60a5fa' }]}>{PLAN_LABEL[sim.planOf(0).kind] || '—'}</Text>
                  <Text style={s.teamSep}>/</Text>
                  <Text style={[s.teamCount, { color: '#f87171' }]}>{PLAN_LABEL[sim.planOf(1).kind] || '—'}</Text>
                </>
              )}
            </View>
            {!hudHidden && sim.phase !== 'ended' && (
              <View style={s.speedBar}>
                {SPEED_OPTIONS.map((sp) => {
                  const active = battleSpeed === sp;
                  return (
                    <Pressable
                      key={sp}
                      onPress={() => selectSpeed(sp)}
                      style={({ pressed }) => [
                        s.speedBtn,
                        active && s.speedBtnActive,
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <Text style={[s.speedBtnText, active && s.speedBtnTextActive]}>{`${sp}x`}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <Pressable
            onPress={() => setHudHidden((v) => !v)}
            style={({ pressed }) => [
              s.hudBtn,
              s.hudBtnMuted,
              s.hideBtn,
              { opacity: hudHidden ? 0.35 : 1, transform: [{ translateY: pressed ? 1 : 0 }] },
            ]}
          >
            <Text style={s.hudBtnText}>{hudHidden ? '👁' : '🙈 Ẩn'}</Text>
          </Pressable>

          <View pointerEvents="box-none" style={[s.topRight, { right: 76 }, hudHidden && s.hudGone]}>
            {/* Hàng ngang: nút Chỉ số + nút Tùy chọn cùng một hàng; menu combo xổ xuống bên dưới, căn phải */}
            <View pointerEvents="box-none" style={s.topRightBtns}>
            <Pressable
              onPress={() => setEditorOpen(true)}
              style={({ pressed }) => [
                s.hudBtn,
                s.hudBtnBlue,
                { transform: [{ translateY: pressed ? 1 : 0 }] },
              ]}
            >
              <Text style={s.hudBtnText}>⚙ Chỉ số</Text>
            </Pressable>
            {(() => {
              const total = 3; // 3 công tắc (Âm thanh / Sự kiện / Kế hoạch); Địa hình & cỏ là nút random nên không tính
              const active = (!isMuted ? 1 : 0) + (randomEvents ? 1 : 0) + (planOn ? 1 : 0);
              return (
                <Pressable
                  onPress={() => setTogglesOpen((v) => !v)}
                  style={({ pressed }) => [
                    s.hudBtn,
                    active > 0 ? s.hudBtnBlue : s.hudBtnMuted,
                    { transform: [{ translateY: pressed ? 1 : 0 }] },
                  ]}
                >
                  <Text style={s.hudBtnText}>{`🎛 Tùy chọn (${active}/${total}) ${togglesOpen ? '▴' : '▾'}`}</Text>
                </Pressable>
              );
            })()}
            </View>
            {togglesOpen && (
              <View style={s.comboMenu}>
                {[
                  {
                    key: 'sound',
                    label: isMuted ? '🔇 Âm thanh' : '🔊 Âm thanh',
                    on: !isMuted,
                    onPress: () => setIsMuted(sound.toggleMute()),
                  },
                  {
                    key: 'events',
                    label: '☄ Sự kiện',
                    on: randomEvents,
                    onPress: () => {
                      const next = !sim.randomEventsEnabled;
                      sim.setRandomEvents(next);
                      setRandomEvents(next);
                      redraw();
                    },
                  },
                  {
                    key: 'plan',
                    label: '🧭 Kế hoạch',
                    on: planOn,
                    onPress: () => {
                      const next = !planOverlay.enabled;
                      planOverlay.enabled = next;
                      setPlanOn(next);
                      redraw();
                    },
                  },
                  {
                    key: 'terrain',
                    label: '🏔 Địa hình & cỏ',
                    on: sim.terrainVersion > 0,
                    badge: sim.terrainVersion > 0 ? sim.terrain.name : 'Random',
                    disabled: !placing,
                    // Random địa hình núi/sông/hồ (không thể đi qua) VÀ sinh lại bụi cỏ trong cùng một lần bấm; chỉ lúc đặt quân
                    onPress: () => {
                      sim.randomizeTerrain();
                      sound.play('place');
                      redraw();
                    },
                  },
                ].map((item) => (
                  <Pressable
                    key={item.key}
                    onPress={item.onPress}
                    disabled={item.disabled}
                    style={({ pressed }) => [s.comboItem, pressed && s.comboItemPressed, item.disabled && s.comboItemDisabled]}
                  >
                    <Text style={s.comboItemText}>{item.label}</Text>
                    <View style={[s.comboBadge, item.on ? s.comboBadgeOn : s.comboBadgeOff]}>
                      <Text style={s.comboBadgeText}>{item.badge ?? (item.on ? 'Bật' : 'Tắt')}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {!hudHidden && <Minimap sim={sim} camRef={camRef} camYRef={camYRef} scaleRef={scaleRef} areaW={area.w} areaH={area.h} />}

          {/* Chữ nổi khi một đội đổi kế hoạch (B16); hết hạn theo đồng hồ thật, ẩn ngoài lúc đang đánh hoặc khi tắt công tắc */}
          {planOn && sim.phase === 'fighting' && (
            <View pointerEvents="none" style={s.planToastWrap}>
              {planToasts.map((tt) =>
                tt && performance.now() < tt.until ? (
                  <View key={`plan-toast-${tt.team}`} style={[s.planToast, { borderColor: TEAM_COLOR[tt.team] }]}>
                    <Text style={[s.planToastText, { color: tt.team === 0 ? '#60a5fa' : '#f87171' }]}>{tt.text}</Text>
                  </View>
                ) : null
              )}
            </View>
          )}

          {/* Dòng chữ tên chiêu thức nổi bay lên (Floating Combat Skill Text) */}
          {visibleCastTexts(sim, camRef.current, camYRef.current, scale, area.w, area.h).map((ev) => {
            const age = (sim.tick / 30) - ev.time;
            const sx = (ev.x1 - camRef.current) * scale;
            const sy = (ev.y1 - 36 - camYRef.current) * scale - age * 35;
            const fade = Math.sin((age / 0.8) * Math.PI);
            const color =
              ev.skillId === 'aeroblast'
                ? '#38bdf8'
                : ev.skillId === 'recover'
                ? '#4ade80'
                : ev.skillId === 'dodge'
                ? '#fde047'
                : '#f1f5f9';
            return (
              <View
                key={castTextKey(ev)}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: sx - 80,
                  top: sy,
                  width: 160,
                  alignItems: 'center',
                  opacity: fade,
                }}
              >
                <Text
                  style={{
                    color,
                    fontSize: 14,
                    fontWeight: '900',
                    letterSpacing: 1.5,
                    textShadowColor: '#000',
                    textShadowOffset: { width: 0, height: 2 },
                    textShadowRadius: 3,
                  }}
                >
                  {ev.skillName}!
                </Text>
              </View>
            );
          })}

          {sim.phase === 'ended' && (
            <View pointerEvents="none" style={s.banner}>
              <View
                style={[
                  s.bannerBox,
                  {
                    borderColor:
                      sim.winner === 0 ? '#3b82f6' : sim.winner === 1 ? '#ef4444' : '#94a3b8',
                  },
                ]}
              >
                <Text
                  style={[
                    s.bannerText,
                    { color: sim.winner === 0 ? '#60a5fa' : sim.winner === 1 ? '#f87171' : '#f8fafc' },
                  ]}
                >
                  {sim.winner === 0 ? 'XANH THẮNG' : sim.winner === 1 ? 'ĐỎ THẮNG' : 'HÒA'}
                </Text>
              </View>
            </View>
          )}

          {/* Luôn mount lúc ended, ẩn bằng display:none khi hudHidden: mount bảng nặng ngay lúc bấm 👁 làm nút hiện trễ ~1s. Vẽ sau banner để đè lên chữ thắng và phần lớn map */}
          {sim.phase === 'ended' && (
            <View pointerEvents={hudHidden ? 'none' : 'box-none'} style={[StyleSheet.absoluteFill, { zIndex: 30, elevation: 12 }, hudHidden && s.hudGone]}>
              <BattleStatsPanel
                roster={sim.allUnits}
                winner={sim.winner}
                top={52}
                maxHeight={Math.max(200, area.h - 52 - 48)}
                maxWidth={Math.min(area.w - 20, 880)}
                nameOf={(id) => defs.find((d) => d.id === id)?.name ?? id}
                renderPortrait={(id, size) =>
                  PORTRAITS[id] ? <Portrait id={id} size={size} radius={3} /> : <View style={{ width: size, height: size, borderRadius: 3, backgroundColor: '#475569' }} />
                }
              />
            </View>
          )}

          <View pointerEvents="box-none" style={[s.bottomLeft, hudHidden && s.hudGone]}>
            {placing && trayOpen && (
              <View pointerEvents="box-none" style={[s.tray, { maxWidth: Math.max(320, area.w - 40) }]}>
                {defs.map((d) => (
                  <UnitCard
                    key={d.id}
                    def={d}
                    dragging={drag?.def.id === d.id}
                    onStart={onDragStart}
                    onMove={onDragMove}
                    onEnd={onDragEnd}
                    onCancel={onDragCancel}
                  />
                ))}
              </View>
            )}
            {placing && shuffleOpen && (
              <View pointerEvents="box-none" style={s.shufflePopover}>
                <PixelBtn icon="🔀" label="Xanh" color="#1e3a8a" dark="#172554" accent="#60a5fa" compact onPress={() => doShuffle([0])} />
                <PixelBtn icon="🔀" label="Đỏ" color="#7f1d1d" dark="#450a0a" accent="#f87171" compact onPress={() => doShuffle([1])} />
                <PixelBtn icon="🔀" label="Cả hai" color="#4c1d95" dark="#2e1065" accent="#c084fc" compact onPress={() => doShuffle([0, 1])} />
              </View>
            )}
            <View pointerEvents="box-none" style={{ flexDirection: 'row', gap: 8 }}>
              <PixelBtn
                icon="⚔"
                label="Đặt quân"
                color={trayOpen ? '#1d4ed8' : '#1e293b'}
                dark={trayOpen ? '#1e3a8a' : '#0f172a'}
                accent={trayOpen ? '#93c5fd' : '#60a5fa'}
                disabled={!placing}
                onPress={() => setTrayOpen((o) => !o)}
              />
              <PixelBtn
                icon="🔀"
                label="Xáo trộn"
                color={shuffleOpen ? '#6d28d9' : '#1e293b'}
                dark={shuffleOpen ? '#4c1d95' : '#0f172a'}
                accent={shuffleOpen ? '#ddd6fe' : '#a78bfa'}
                disabled={!placing}
                onPress={() => setShuffleOpen((o) => !o)}
              />
            </View>
          </View>

          <View pointerEvents="box-none" style={[s.bottomRight, hudHidden && s.hudGone]}>
            {fighting ? (
              <PixelBtn
                icon={paused ? '▶' : '⏸'}
                label={paused ? 'Tiếp tục' : 'Tạm dừng'}
                color={paused ? '#16a34a' : '#d97706'}
                dark={paused ? '#14532d' : '#78350f'}
                accent={paused ? '#86efac' : '#fde68a'}
                onPress={togglePause}
              />
            ) : (
              <PixelBtn
                icon="▶"
                label="Bắt đầu"
                color="#16a34a"
                dark="#14532d"
                accent="#86efac"
                disabled={!placing}
                onPress={() => {
                  pausedRef.current = false;
                  setPaused(false);
                  sim.start();
                  resetTension();
                  sound.play('start');
                  sound.startBgm();
                  redraw();
                }}
              />
            )}
            <PixelBtn
              icon="↺"
              label="Chơi lại"
              color="#1e293b"
              dark="#0f172a"
              accent="#fbbf24"
              onPress={() => {
                pausedRef.current = false;
                setPaused(false);
                sim.restartBattle();
                resetTension();
                sound.stopBgm();
                redraw();
              }}
            />
            <PixelBtn
              icon="🗑"
              label="Xóa quân"
              color="#1e293b"
              dark="#0f172a"
              accent="#f87171"
              onPress={() => {
                pausedRef.current = false;
                setPaused(false);
                sim.clearAll();
                resetTension();
                sound.stopBgm();
                redraw();
              }}
            />
          </View>
        </View>
      )}

      {/* Modal Editor Chỉnh Chỉ Số Nhân Vật (Mốc 5) */}
      {editorOpen && (
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            {/* Modal Header */}
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={s.modalTitleIcon}>⚙️</Text>
                <Text style={s.modalTitleText}>EDITOR CHỈ SỐ NHÂN VẬT</Text>
              </View>
              <Pressable
                onPress={() => setEditorOpen(false)}
                style={({ pressed }) => [
                  s.modalCloseBtn,
                  { transform: [{ translateY: pressed ? 2 : 0 }] },
                ]}
              >
                <Text style={s.modalCloseBtnText}>✕ Đóng</Text>
              </Pressable>
            </View>

            {/* Tab chọn nhân vật (cuộn ngang để không tràn khi thêm tướng) */}
            <View style={s.tabBarWrap}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabRow}>
                {defs.map((d) => {
                  const active = d.id === selectedDefId;
                  return (
                    <Pressable
                      key={d.id}
                      onPress={() => setSelectedDefId(d.id)}
                      style={[
                        s.tabBtn,
                        active ? s.tabBtnActive : s.tabBtnInactive,
                      ]}
                    >
                      {PORTRAITS[d.id] && (
                        <Portrait id={d.id} size={26} />
                      )}
                      <View>
                        <Text style={[s.tabName, active && { color: '#60a5fa' }]}>{d.name}</Text>
                        <Text style={s.tabSub}>
                          HP {d.stats.maxHp} · ATK {d.stats.physicalAttack}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Pressable
                onPress={() => resetDefToDefault(selectedDefId)}
                style={({ pressed }) => [
                  s.resetDefBtn,
                  { transform: [{ translateY: pressed ? 1 : 0 }] },
                ]}
              >
                <Text style={s.resetDefBtnText}>↺ Đặt lại gốc</Text>
              </Pressable>
            </View>

            {/* Danh sách 19 chỉ số hiển thị dạng grid 2 cột cuộn mượt mà */}
            {selectedDef && (
              <ScrollView style={s.statScroll} contentContainerStyle={s.statGrid}>
                {STAT_INFO.map((item) => {
                  const val = selectedDef.stats[item.key];
                  const step = getStatStep(item.key);
                  return (
                    <View key={item.key} style={s.statCard}>
                      <View style={{ flex: 1, marginRight: 6 }}>
                        <Text style={s.statVi} numberOfLines={1}>
                          {item.vi}
                        </Text>
                        <Text style={s.statEn} numberOfLines={1}>
                          {item.en}
                        </Text>
                      </View>

                      <Text style={s.statVal}>{formatStatVal(item.key, val)}</Text>

                      <View style={s.statActionRow}>
                        <Pressable
                          onPress={() => updateStat(selectedDef.id, item.key, -step)}
                          style={({ pressed }) => [
                            s.stepperBtn,
                            s.stepperDec,
                            { transform: [{ translateY: pressed ? 2 : 0 }] },
                          ]}
                        >
                          <Text style={s.stepperBtnText}>-</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => updateStat(selectedDef.id, item.key, step)}
                          style={({ pressed }) => [
                            s.stepperBtn,
                            s.stepperInc,
                            { transform: [{ translateY: pressed ? 2 : 0 }] },
                          ]}
                        >
                          <Text style={s.stepperBtnText}>+</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      )}

      {ghost}
    </View>
  );
}

/** Minimap 2D cả map: xanh | đường | đỏ, khung trắng = phần đang nhìn thấy (vị trí camX/camY), chấm tím = vùng làm chậm của hố thiên thạch (B27, chỉ đọc `sim.slowZones`). */
function Minimap({ sim, camRef, camYRef, scaleRef, areaW, areaH }: { sim: Sim; camRef: React.MutableRefObject<number>; camYRef: React.MutableRefObject<number>; scaleRef: React.MutableRefObject<number>; areaW: number; areaH: number }) {
  useRedraw();
  const cam = camRef.current;
  const camY = camYRef.current;
  const viewW = areaW / scaleRef.current; // đọc ref mỗi lần vẽ: zoom 2 ngón đổi mà App chưa render lại
  const viewH = areaH / scaleRef.current;
  const W = 110; // minimap vuông (sân 1600x1600) nên thu nhỏ để không che quá nhiều màn hình
  const k = W / WORLD.w;
  const H = WORLD.h * k;
  const roadL = (WORLD.wallX - WORLD.wallW / 2) * k;
  return (
    <View pointerEvents="none" style={[s.miniWrap, { marginLeft: -(W / 2 + 6) }]}>
      <View style={[s.mini, { width: W, height: H }]}>
        <View style={[s.miniSeg, { left: 0, width: roadL, backgroundColor: '#3b82f6' }]} />
        <View style={[s.miniSeg, { left: roadL, width: WORLD.wallW * k, backgroundColor: '#a98255' }]} />
        <View style={[s.miniSeg, { left: roadL + WORLD.wallW * k, right: 0, backgroundColor: '#ef4444' }]} />
        {sim.slowZones.map((z) => (
          <View key={`mini-sz-${z.id}`} style={{ position: 'absolute', left: (z.x - z.r) * k, top: (z.y - z.r) * k, width: z.r * 2 * k, height: z.r * 2 * k, borderRadius: z.r * k, backgroundColor: 'rgba(167, 139, 250, 0.7)' }} />
        ))}
        <View style={[s.miniView, { left: cam * k, width: viewW * k, top: camY * k, height: viewH * k, bottom: undefined }]} />
      </View>
    </View>
  );
}

/** Nút điều khiển chiến thuật: nền slate hoặc màu CTA, viền dưới mảnh tạo cảm giác nhấn. */
function PixelBtn(p: {
  icon: string;
  label: string;
  color: string;
  dark: string;
  accent?: string;
  compact?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={p.disabled}
      onPress={p.onPress}
      style={({ pressed }) => [
        s.pxBtn,
        p.compact && s.pxBtnCompact,
        {
          backgroundColor: p.color,
          borderColor: p.accent ? `${p.accent}55` : p.dark,
          borderBottomColor: p.dark,
          opacity: p.disabled ? 0.4 : 1,
          transform: [{ translateY: pressed ? 2 : 0 }],
        },
      ]}
    >
      <Text style={[s.pxIcon, p.compact && { fontSize: 13 }, p.accent ? { color: p.accent } : null]}>{p.icon}</Text>
      <Text style={[s.pxText, p.compact && { fontSize: 12 }]}>{p.label}</Text>
    </Pressable>
  );
}

/** Thẻ nhân vật: giữ + kéo lên sân để đặt. */
function UnitCard(p: {
  def: UnitDef;
  dragging: boolean;
  onStart: (d: UnitDef, x: number, y: number) => void;
  onMove: (x: number, y: number) => void;
  onEnd: (d: UnitDef, x: number, y: number) => void;
  onCancel: () => void;
}) {
  // PanResponder tạo 1 lần, nên đọc callback mới nhất qua ref (tránh closure cũ)
  const cb = useRef(p);
  cb.current = p;
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => cb.current.onStart(cb.current.def, e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderMove: (e) => cb.current.onMove(e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderRelease: (e) => cb.current.onEnd(cb.current.def, e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderTerminate: () => cb.current.onCancel(),
    })
  ).current;

  const box = Math.min(30, p.def.size * 2);
  return (
    <View {...pan.panHandlers} style={[s.card, p.dragging && { transform: [{ scale: 0.94 }], opacity: 0.7 }]}>
      <View style={[s.cardAccentBar, { backgroundColor: p.def.color }]} />
      <View style={s.cardPreview}>
        {PORTRAITS[p.def.id] ? (
          <Portrait id={p.def.id} size={34} radius={5} />
        ) : (
          <View style={{ width: box, height: box, backgroundColor: p.def.color, borderWidth: 2, borderColor: '#0f172a' }} />
        )}
      </View>
      <Text style={s.cardName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {p.def.name}
      </Text>
      <Text style={s.cardStat} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {p.def.stats.maxHp} HP · {p.def.stats.physicalAttack} ATK
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1120' },

  topLeft: { position: 'absolute', top: 10, left: 16, alignItems: 'flex-start', gap: 6 },
  speedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
    borderRadius: 8,
    padding: 2,
    gap: 2,
  },
  speedBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  speedBtnActive: {
    backgroundColor: '#2563eb',
  },
  speedBtnText: {
    color: '#94a3b8',
    fontWeight: '800',
    fontSize: 11,
  },
  speedBtnTextActive: {
    color: '#f8fafc',
  },
  hudGone: { display: 'none' },
  hideBtn: { position: 'absolute', top: 10, right: 16, zIndex: 30 },
  topRight: { position: 'absolute', top: 10, right: 16, flexDirection: 'column', alignItems: 'flex-end', gap: 6, zIndex: 20 },
  topRightBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  comboMenu: {
    minWidth: 168,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    borderRadius: 10,
    padding: 5,
    gap: 4,
  },
  comboItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 7,
    gap: 12,
  },
  comboItemPressed: { backgroundColor: 'rgba(148, 163, 184, 0.16)' },
  comboItemDisabled: { opacity: 0.4 },
  comboItemText: { color: '#f1f5f9', fontWeight: '700', fontSize: 12 },
  comboBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  comboBadgeOn: { backgroundColor: 'rgba(34, 197, 94, 0.25)', borderWidth: 1, borderColor: 'rgba(74, 222, 128, 0.5)' },
  comboBadgeOff: { backgroundColor: 'rgba(100, 116, 139, 0.25)', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.35)' },
  comboBadgeText: { color: '#f8fafc', fontWeight: '800', fontSize: 10 },
  planToastWrap: { position: 'absolute', top: 44, left: 0, right: 0, alignItems: 'center', gap: 4 },
  planToast: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  planToastText: { fontWeight: '900', fontSize: 13, letterSpacing: 1 },
  hudBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hudBtnBlue: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderColor: 'rgba(96, 165, 250, 0.45)',
  },
  hudBtnGreen: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  hudBtnMuted: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderColor: 'rgba(148, 163, 184, 0.3)',
  },
  hudBtnAmber: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderColor: 'rgba(251, 191, 36, 0.5)',
  },
  hudBtnText: { color: '#f1f5f9', fontWeight: '700', fontSize: 12 },

  pill: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
    borderRadius: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  phaseDot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { color: '#e2e8f0', fontWeight: '700', fontSize: 12 },
  pillDivider: { width: 1, height: 12, backgroundColor: 'rgba(148, 163, 184, 0.28)', marginHorizontal: 2 },
  teamCount: { fontWeight: '800', fontSize: 12 },
  teamSep: { color: '#64748b', fontWeight: '700', fontSize: 12 },

  miniWrap: {
    position: 'absolute',
    top: 10,
    left: '50%',
    marginLeft: -106,
    padding: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
  },
  mini: {
    height: 8,
    backgroundColor: '#020617',
    borderRadius: 3,
    overflow: 'visible',
  },
  miniSeg: { position: 'absolute', top: 0, bottom: 0, opacity: 0.9 },
  miniView: { position: 'absolute', top: -2, bottom: -2, borderWidth: 1.5, borderColor: '#f8fafc', borderRadius: 2 },

  banner: { position: 'absolute', top: 72, left: 0, right: 0, alignItems: 'center' },
  bannerBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 2,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  bannerText: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 3,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 4,
  },

  // Khay thẻ nằm trên thanh nút; maxWidth tính động theo area.w để 7+ tướng nằm gọn 1 hàng
  bottomLeft: { position: 'absolute', left: 16, bottom: 12, flexDirection: 'column', alignItems: 'flex-start', gap: 8 },
  tray: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 6 },
  shufflePopover: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
    borderRadius: 10,
    padding: 5,
  },
  bottomRight: { position: 'absolute', right: 16, bottom: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },

  pxBtn: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderBottomWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  pxBtnCompact: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  pxIcon: { color: '#f8fafc', fontSize: 15, fontWeight: '800' },
  pxText: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '800',
  },

  card: {
    width: 76,
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1,
    borderBottomWidth: 3,
    borderColor: 'rgba(148, 163, 184, 0.3)',
    borderBottomColor: '#020617',
    borderRadius: 8,
    paddingTop: 6,
    paddingBottom: 5,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  cardAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  cardPreview: {
    width: 42,
    height: 40,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cardName: { color: '#f8fafc', fontWeight: '800', fontSize: 11.5, marginTop: 4 },
  cardStat: { color: '#94a3b8', fontSize: 9, fontWeight: '600', marginTop: 1 },
  costTag: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#f59e0b',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    zIndex: 2,
  },
  costText: {
    color: '#000',
    fontSize: 9,
    fontWeight: '900',
  },

  // Modal Editor Styles (Mốc 5)
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  modalBox: {
    width: '94%',
    height: '92%',
    backgroundColor: '#0f172a',
    borderColor: '#3b82f6',
    borderWidth: 2,
    borderRadius: 12,
    padding: 10,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    paddingBottom: 8,
  },
  modalTitleIcon: { fontSize: 16 },
  modalTitleText: {
    color: '#facc15',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  modalCloseBtn: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#991b1b',
  },
  modalCloseBtnText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 12,
  },
  tabBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 8,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 2,
  },
  tabBtnActive: {
    backgroundColor: 'rgba(30, 58, 138, 0.7)',
    borderColor: '#3b82f6',
  },
  tabBtnInactive: {
    backgroundColor: 'rgba(30, 41, 59, 0.5)',
    borderColor: '#475569',
  },
  tabPortrait: {
    width: 28,
    height: 28,
    borderRadius: 4,
  },
  tabName: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  tabSub: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  resetDefBtn: {
    marginLeft: 'auto',
    backgroundColor: '#475569',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#64748b',
  },
  resetDefBtnText: {
    color: '#f1f5f9',
    fontSize: 11,
    fontWeight: '800',
  },
  statScroll: {
    flex: 1,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 16,
  },
  statCard: {
    width: '49%',
    backgroundColor: '#1e293b',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statVi: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '800',
  },
  statEn: {
    color: '#94a3b8',
    fontSize: 9,
    fontStyle: 'italic',
  },
  statVal: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '900',
    marginRight: 8,
  },
  statActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepperBtn: {
    width: 28,
    height: 24,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDec: {
    backgroundColor: '#ef4444',
  },
  stepperInc: {
    backgroundColor: '#22c55e',
  },
  stepperBtnText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 14,
    lineHeight: 16,
  },
});
