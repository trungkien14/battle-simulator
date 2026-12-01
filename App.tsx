import React, { useEffect, useRef, useState } from 'react';
import { Image as RNImage, LayoutChangeEvent, PanResponder, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { sound } from './src/audio/sound';
import { BattleCanvas } from './src/render/BattleCanvas';
import { notifyRedraw, useRedraw } from './src/render/redraw';
import { hasSprite, prewarmSprites } from './src/render/sprites';
import { Sim, sideOf } from './src/sim/sim';
import { resetTension, tension, updateTension } from './src/sim/tension';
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
  const f = PORTRAIT_FRAMING[id];
  const tx = f ? -((f.cx - 32) / 64) * size * f.zoom : 0;
  const ty = f ? -((f.cy - 32) / 64) * size * f.zoom : 0;
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}>
      <RNImage
        source={PORTRAITS[id]}
        style={{ width: size, height: size, transform: f ? [{ translateX: tx }, { translateY: ty }, { scale: f.zoom }] : undefined }}
      />
    </View>
  );
}
const DT = 1 / 30; // fixed timestep: 30 tick/giây
const TEAM_COLOR = ['#3b82f6', '#ef4444'];
const EDGE = 90; // vùng sát mép màn hình (px) tự cuộn map khi đang kéo quân
const EDGE_SPEED = 600; // px/giây
const TAP_SLOP = 10; // ngón tay dịch < 10px thì coi là chạm (tap), không phải kéo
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
function visibleCastTexts(sim: Sim, camX: number, scale: number, viewW: number) {
  const nowSec = sim.tick / 30;
  const out: typeof sim.castEvents = [];
  for (let i = sim.castEvents.length - 1; i >= 0 && out.length < FLOAT_TEXT_MAX; i--) {
    const ev = sim.castEvents[i];
    if (!ev.skillName) continue;
    const age = nowSec - ev.time;
    if (age < 0 || age > FLOAT_TEXT_LIFE) continue;
    const sx = (ev.x1 - camX) * scale;
    if (sx < -80 || sx > viewW + 80) continue; // ngoài màn hình: khỏi dựng View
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

interface Drag {
  def: UnitDef;
  x: number; // toạ độ page của ngón tay
  y: number;
}

export default function App() {
  const simRef = useRef<Sim>(new Sim(1));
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

  const rootRef = useRef<any>(null);
  const origin = useRef({ x: 0, y: 0 }); // góc trên-trái của root trên màn hình
  const camRef = useRef(0); // mép trái khung nhìn (toạ độ thế giới)
  const camInit = useRef(false);
  const lastPanAt = useRef(0); // lần vuốt camera gần nhất (ms); vừa vuốt thì camera tự bám cặp cuối tạm nhường tay người chơi
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouch = useRef({ x: 0, y: 0 });
  const startTouch = useRef({ x: 0, y: 0 }); // điểm chạm đầu, để phân biệt chạm nhanh (tap) với kéo
  const pickedRef = useRef<Unit | null>(null); // quân đã đặt đang được kéo để đổi vị trí
  const grabOffset = useRef({ dx: 0, dy: 0 }); // lệch giữa tâm quân và ngón tay lúc bắt (để quân không bị nhảy)

  // Sân luôn vừa khít CHIỀU CAO màn hình; chiều rộng map lớn hơn nên cuộn ngang bằng camera
  const scale = area.h > 0 ? area.h / WORLD.h : 0;
  const scaleRef = useRef(0);
  const areaRef = useRef(area);
  scaleRef.current = scale;
  areaRef.current = area;

  const clampCam = (c: number) => {
    const sc = scaleRef.current;
    if (sc === 0) return 0;
    return Math.min(Math.max(0, WORLD.w - areaRef.current.w / sc), Math.max(0, c));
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
        if (v !== 0) {
          camRef.current = clampCam(camRef.current + (v * EDGE_SPEED * dt) / scaleRef.current);
          dragPicked(); // camera đổi thì quân đang kéo phải theo ngón tay
          dirty = true;
        }
      }

      // Trình diễn căng thẳng (chỉ trình diễn, không đổi kết quả): slow-mo = co dt đưa vào accumulator, số tick/kết quả giữ nguyên
      updateTension(sim, dt);
      if (tension.focus && scaleRef.current > 0 && !dragRef.current && performance.now() - lastPanAt.current > 2000) {
        const target = clampCam(tension.focus.x - areaRef.current.w / scaleRef.current / 2);
        camRef.current += (target - camRef.current) * Math.min(1, dt * 3);
        dirty = true;
      }
      sound.setBgmIntensity(tension.level);

      if (sim.phase === 'fighting') {
        acc += dt * tension.timeScale;
        while (acc >= DT) {
          sim.step(DT);
          acc -= DT;
        }
        dirty = true;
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
      if (sim.phase !== lastPhase || (sim.phase === 'fighting' && ++uiTick % 6 === 0)) {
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
    const sc = h / WORLD.h;
    const max = Math.max(0, WORLD.w - w / sc);
    // lần đầu: căn giữa vào dải đường (nơi hai bên sẽ gặp nhau)
    camRef.current = camInit.current
      ? Math.min(max, camRef.current)
      : Math.min(max, Math.max(0, WORLD.wallX - w / sc / 2));
    camInit.current = true;
    rootRef.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number, pageY: number) => (origin.current = { x: pageX, y: pageY }));
    setArea({ w, h });
  };

  // ---- Vuốt để di chuyển tầm nhìn: vuốt phải = nhìn sang trái ----
  const panStart = useRef(0);

  // page -> thế giới, chỉ đọc ref nên an toàn khi gọi từ PanResponder/vòng lặp (tạo 1 lần)
  const toWorldRef = (px: number, py: number) => ({
    wx: camRef.current + (px - origin.current.x) / scaleRef.current,
    wy: (py - origin.current.y) / scaleRef.current,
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
  const pan = useRef(
    PanResponder.create({
      // Chạm trúng quân (lúc đặt quân) -> nhận cử chỉ ngay để kéo quân; chạm chỗ trống -> để vuốt camera
      onStartShouldSetPanResponder: (e) => {
        if (sim.phase !== 'placing' || scaleRef.current === 0) return false;
        const { wx, wy } = toWorldRef(e.nativeEvent.pageX, e.nativeEvent.pageY);
        pickedRef.current = sim.unitAt(wx, wy, 12 / scaleRef.current); // dư 12px cho ngón tay
        return pickedRef.current !== null;
      },
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
      onPanResponderGrant: (e) => {
        panStart.current = camRef.current;
        const u = pickedRef.current;
        if (u) {
          const { wx, wy } = toWorldRef(e.nativeEvent.pageX, e.nativeEvent.pageY);
          grabOffset.current = { dx: u.x - wx, dy: u.y - wy };
          dragRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          notifyRedraw();
        }
      },
      onPanResponderMove: (e, g) => {
        if (pickedRef.current) {
          dragRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          dragPicked();
        } else {
          camRef.current = clampCam(panStart.current - g.dx / scaleRef.current);
          lastPanAt.current = performance.now();
        }
        notifyRedraw();
      },
      onPanResponderRelease: () => endPick(),
      onPanResponderTerminate: () => endPick(),
    })
  ).current;

  const toWorld = (px: number, py: number) => ({
    wx: camRef.current + (px - origin.current.x) / scale,
    wy: (py - origin.current.y) / scale,
  });

  // ---- Kéo thẻ nhân vật lên sân ----
  const onDragStart = (def: UnitDef, px: number, py: number) => {
    rootRef.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number, pageY: number) => (origin.current = { x: pageX, y: pageY }));
    lastTouch.current = { x: px, y: py };
    startTouch.current = { x: px, y: py };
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
      placed = sim.spawnNear(def, camRef.current + area.w / 2 / scale, WORLD.h / 2);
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
  const status = placing ? 'Đặt quân' : sim.phase === 'fighting' ? 'Đang đánh' : 'Kết thúc';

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
              scale={scale}
              camRef={camRef}
              pickedRef={pickedRef}
            />
          </View>
        </View>
      )}

      {/* Lớp UI nằm đè lên sân; box-none để vùng trống vẫn cho vuốt xuống sân */}
      {scale > 0 && (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <View pointerEvents="none" style={s.topLeft}>
            <View style={s.pill}>
              <View
                style={[
                  s.phaseDot,
                  {
                    backgroundColor:
                      sim.phase === 'fighting' ? '#22c55e' : sim.phase === 'ended' ? '#f59e0b' : '#38bdf8',
                  },
                ]}
              />
              <Text style={s.pillText}>{status}</Text>
              <View style={s.pillDivider} />
              <Text style={[s.teamCount, { color: '#60a5fa' }]}>Xanh {sim.count(0)}</Text>
              <Text style={s.teamSep}>·</Text>
              <Text style={[s.teamCount, { color: '#f87171' }]}>Đỏ {sim.count(1)}</Text>
            </View>
          </View>

          <View pointerEvents="box-none" style={s.topRight}>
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
            <Pressable
              onPress={() => setIsMuted(sound.toggleMute())}
              style={({ pressed }) => [
                s.hudBtn,
                isMuted ? s.hudBtnMuted : s.hudBtnGreen,
                { transform: [{ translateY: pressed ? 1 : 0 }] },
              ]}
            >
              <Text style={s.hudBtnText}>{isMuted ? '🔇 Tắt tiếng' : '🔊 Âm thanh'}</Text>
            </Pressable>
          </View>

          {/* Hàng 2 góc phải: công tắc sự kiện ngẫu nhiên. Đặt riêng một hàng (không chung hàng với nút trên) để không đè minimap giữa trên khi màn hình hẹp */}
          <View pointerEvents="box-none" style={s.topRightRow2}>
            <Pressable
              onPress={() => {
                const next = !sim.randomEventsEnabled;
                sim.setRandomEvents(next);
                setRandomEvents(next);
                redraw();
              }}
              style={({ pressed }) => [
                s.hudBtn,
                randomEvents ? s.hudBtnAmber : s.hudBtnMuted,
                { transform: [{ translateY: pressed ? 1 : 0 }] },
              ]}
            >
              <Text style={s.hudBtnText}>{randomEvents ? '☄ Sự kiện: Bật' : '☄ Sự kiện: Tắt'}</Text>
            </Pressable>
          </View>

          <Minimap camRef={camRef} viewW={area.w / scale} />

          {/* Dòng chữ tên chiêu thức nổi bay lên (Floating Combat Skill Text) */}
          {visibleCastTexts(sim, camRef.current, scale, area.w).map((ev) => {
            const age = (sim.tick / 30) - ev.time;
            const sx = (ev.x1 - camRef.current) * scale;
            const sy = (ev.y1 - 36) * scale - age * 35;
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

          <View pointerEvents="box-none" style={s.bottomLeft}>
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

          <View pointerEvents="box-none" style={s.bottomRight}>
            <PixelBtn
              icon="▶"
              label="Bắt đầu"
              color="#16a34a"
              dark="#14532d"
              accent="#86efac"
              disabled={!placing}
              onPress={() => {
                sim.start();
                resetTension();
                sound.play('start');
                sound.startBgm();
                redraw();
              }}
            />
            <PixelBtn
              icon="↺"
              label="Chơi lại"
              color="#1e293b"
              dark="#0f172a"
              accent="#fbbf24"
              onPress={() => {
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

/** Dải thu nhỏ cả map: xanh | đường | đỏ, khung trắng = phần đang nhìn thấy. */
function Minimap({ camRef, viewW }: { camRef: React.MutableRefObject<number>; viewW: number }) {
  useRedraw();
  const cam = camRef.current;
  const W = 200;
  const k = W / WORLD.w;
  const roadL = (WORLD.wallX - WORLD.wallW / 2) * k;
  return (
    <View pointerEvents="none" style={s.miniWrap}>
      <View style={[s.mini, { width: W }]}>
        <View style={[s.miniSeg, { left: 0, width: roadL, backgroundColor: '#3b82f6' }]} />
        <View style={[s.miniSeg, { left: roadL, width: WORLD.wallW * k, backgroundColor: '#a98255' }]} />
        <View style={[s.miniSeg, { left: roadL + WORLD.wallW * k, right: 0, backgroundColor: '#ef4444' }]} />
        <View style={[s.miniView, { left: cam * k, width: viewW * k }]} />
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

  topLeft: { position: 'absolute', top: 10, left: 16 },
  topRight: { position: 'absolute', top: 10, right: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  topRightRow2: { position: 'absolute', top: 48, right: 16, flexDirection: 'row', alignItems: 'center' },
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

  banner: { position: 'absolute', top: '36%', left: 0, right: 0, alignItems: 'center' },
  bannerBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 2,
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 10,
  },
  bannerText: {
    fontSize: 38,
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
