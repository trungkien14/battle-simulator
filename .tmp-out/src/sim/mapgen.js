"use strict";
// mapgen.ts — sinh chiến trường (thuần TypeScript, deterministic theo seed)
// Đơn vị: px thế giới. Không phụ thuộc UI/engine, chạy được cả trên server để xác minh replay.
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROCK = exports.METEOR = exports.LAYOUTS = exports.PASS_CLEARANCE = exports.MAX_BLOCKED = exports.STRIP_X1 = exports.STRIP_X0 = exports.CY = exports.CX = exports.Y_MAX = exports.Y_MIN = exports.H = exports.W = void 0;
exports.makeRng = makeRng;
exports.analyze = analyze;
exports.generateMap = generateMap;
exports.planRocks = planRocks;
exports.meteorTimes = meteorTimes;
exports.pickMeteorTarget = pickMeteorTarget;
exports.W = 1600, exports.H = 720; // PHẢI khớp WORLD.w/WORLD.h (types.ts); file này cố ý không import để chạy được trên server
exports.Y_MIN = 46, exports.Y_MAX = exports.H - 32; // = ARENA_MIN_Y / ARENA_MAX_Y (arena.ts)
exports.CX = 800, exports.CY = (exports.Y_MIN + exports.Y_MAX) / 2; // 277: tâm dải đi được
exports.STRIP_X0 = 772, exports.STRIP_X1 = 828; // dải đường đất (cấm đặt quân)
exports.MAX_BLOCKED = 0.4;
exports.PASS_CLEARANCE = 14; // bán kính "thân quân" khi kiểm tra thông đường
exports.LAYOUTS = [
    { id: 'river_center', name: 'Sông Giữa', weight: 1 },
    { id: 'twin_rivers', name: 'Song Hà', weight: 1 },
    { id: 'gorge', name: 'Hẻm Núi', weight: 1 },
    { id: 'plateau', name: 'Cao Nguyên', weight: 1.3 },
    { id: 'diag_river', name: 'Sông Chéo', weight: 1 },
    { id: 'central_lake', name: 'Hồ Trung Tâm', weight: 1 },
    { id: 'plain', name: 'Đồng Bằng', weight: 0.4 },
    { id: 'ridges', name: 'Núi Chặn', weight: 1.2 },
];
// ───────────────────────── RNG ─────────────────────────
function makeRng(seed) {
    let a = seed >>> 0;
    const f = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
        f,
        range: (lo, hi) => lo + (hi - lo) * f(),
        int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * f()),
        chance: (p) => f() < p,
        pick: (arr) => arr[Math.floor(f() * arr.length)],
    };
}
// ───────────────────────── Hình học ─────────────────────────
const tf = (sym, p) => sym === 'mirror' ? { x: exports.W - p.x, y: p.y } : { x: exports.W - p.x, y: 2 * exports.CY - p.y };
const tfc = (sym, c) => ({ ...c, ...tf(sym, c) });
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
const minGap = (A, B) => {
    let m = Infinity;
    for (const a of A)
        for (const b of B)
            m = Math.min(m, gap(a, b));
    return m;
};
function symmetrize(sym, cs) {
    const out = [...cs];
    for (const c of cs) {
        const d = tfc(sym, c);
        if (Math.hypot(d.x - c.x, d.y - c.y) < 1)
            continue; // tự đối xứng, không nhân đôi
        out.push(d);
    }
    return out;
}
// Trần bề rộng bến: n bến không được ăn quá ~62% chiều dài sông, sàn 90 (nới sàn 120 của spec chỉ khi sông ngắn).
const fordCap = (n, L) => Math.max(90, Math.min(160, (1.24 * L) / n));
const fordW = (rng, n, L) => { const c = fordCap(n, L); return rng.range(Math.min(120, c), c); };
// Bến cạn đối xứng quanh t=0 (dùng cho sông đi qua tâm). w = bề rộng mép-mép, đo theo chiều dài cung.
function pickFords(rng, L) {
    if (L >= 290 && rng.chance(0.5)) { // 3 bến chỉ khi sông đủ dài để mỗi bến vẫn rộng >= 120
        const w = fordW(rng, 3, L);
        const lo = w + 14, hi = L - w / 2 - 12;
        const u = rng.range(lo, Math.max(lo, hi));
        return [{ t: -u, w }, { t: 0, w }, { t: u, w }];
    }
    const w = fordW(rng, 2, L);
    const lo = w / 2 + 12, hi = L - w / 2 - 12;
    const u = rng.range(lo, Math.max(lo, hi));
    return [{ t: -u, w }, { t: u, w }];
}
// Tham số hoá đường cong theo chiều dài cung (s=0 tại y=0) để bề rộng bến không bị "co" khi sông uốn.
function arcParam(f, y0, y1, odd = false) {
    const pts = [], cum = [];
    let acc = 0;
    for (let y = y0; y <= y1; y++) {
        const p = f(y);
        if (pts.length)
            acc += Math.hypot(p.x - pts[pts.length - 1].x, p.y - pts[pts.length - 1].y);
        pts.push(p);
        cum.push(acc);
    }
    const base = cum[-y0], rel = cum.map(c => c - base);
    const at = (s) => {
        if (odd && s < 0)
            return tf('rot180', at(-s));
        let lo = 0, hi = rel.length - 1;
        while (hi - lo > 1) {
            const m = (lo + hi) >> 1;
            if (rel[m] <= s)
                lo = m;
            else
                hi = m;
        }
        const u = Math.min(1, Math.max(0, (s - rel[lo]) / (rel[hi] - rel[lo] || 1)));
        return { x: pts[lo].x + (pts[hi].x - pts[lo].x) * u, y: pts[lo].y + (pts[hi].y - pts[lo].y) * u };
    };
    return { path: at, sMin: rel[0], sMax: rel[rel.length - 1] };
}
function lineCircles(path, from, to, fords, kind, rMin, rMax, rng) {
    const rEnd = (rMin + rMax) / 2, step = rMin * 1.5; // step < 2*rMin => luôn chồng nhau, không lọt khe
    const cuts = [...fords].sort((a, b) => a.t - b.t);
    const segs = [];
    let cur = from;
    for (const f of cuts) {
        const a = f.t - f.w / 2 - rEnd, b = f.t + f.w / 2 + rEnd; // chừa rEnd để mép tròn cuối = mép bến
        if (b <= from || a >= to)
            continue;
        if (a > cur)
            segs.push([cur, a]);
        cur = Math.max(cur, b);
    }
    if (cur < to)
        segs.push([cur, to]);
    const out = [];
    for (const [a, b] of segs) {
        const n = Math.max(2, Math.ceil((b - a) / 2));
        const pts = [], cum = [0];
        for (let i = 0; i <= n; i++) {
            const p = path(a + ((b - a) * i) / n);
            pts.push(p);
            if (i > 0)
                cum.push(cum[i - 1] + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y));
        }
        const total = cum[n], k = Math.max(1, Math.ceil(total / step));
        let idx = 0;
        for (let j = 0; j <= k; j++) {
            const s = (total * j) / k;
            while (idx < n - 1 && cum[idx + 1] < s)
                idx++;
            const u = (s - cum[idx]) / (cum[idx + 1] - cum[idx] || 1);
            out.push({
                x: pts[idx].x + (pts[idx + 1].x - pts[idx].x) * u,
                y: pts[idx].y + (pts[idx + 1].y - pts[idx].y) * u,
                r: j === 0 || j === k ? rEnd : rng.range(rMin, rMax),
                kind,
            });
        }
    }
    return out;
}
// ───────────────────────── Đồi/núi lẻ + ao ─────────────────────────
function cluster(rng, x, y, pond) {
    if (pond)
        return [{ x, y, r: rng.range(20, 30), kind: 'water' }];
    const r = rng.range(24, 42);
    const out = [{ x, y, r, kind: 'mountain' }];
    const ns = rng.chance(0.5) ? rng.int(1, 2) : 0;
    let ang = rng.range(0, Math.PI * 2);
    for (let i = 0; i < ns; i++) {
        const rs = rng.range(18, 30), d = r + rs - rng.range(6, 12);
        out.push({ x: x + Math.cos(ang) * d, y: y + Math.sin(ang) * d, r: rs, kind: 'mountain' });
        ang += rng.range(1.8, 3.6);
    }
    return out;
}
function pondFlags(rng, n, ratio) {
    const flags = Array.from({ length: n }, (_, i) => i < Math.round(n * ratio));
    for (let i = n - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [flags[i], flags[j]] = [flags[j], flags[i]];
    }
    return flags;
}
// Rải cụm ở nửa trái rồi nhân bản sang nửa phải. Cụm cách mọi thứ (kể cả bản sao của chính nó) >= 70.
function scatter(rng, sym, existing, flags, keep = []) {
    const out = [];
    for (const pond of flags) {
        for (let tries = 0; tries < 150; tries++) {
            const c = cluster(rng, rng.range(50, exports.CX), rng.range(exports.Y_MIN + 30, exports.Y_MAX - 30), pond);
            if (c.some(k => k.y - k.r < exports.Y_MIN + 14 || k.y + k.r > exports.Y_MAX - 14 || k.x - k.r < 14))
                continue;
            const cc = c.map(k => tfc(sym, k));
            const all = existing.concat(out);
            if (minGap(c, all) < 70 || minGap(cc, all) < 70 || minGap(c, cc) < 70)
                continue;
            if (keep.length && (minGap(c, keep) < 0 || minGap(cc, keep) < 0))
                continue;
            out.push(...c, ...cc);
            break;
        }
    }
    return out;
}
const HALF = (exports.Y_MAX - exports.Y_MIN) / 2 + 6; // đầu mút sông/tường vượt 6px ra ngoài mép trên/dưới vùng đi được: phủ kín, không chừa khe lách (sân 540 cao cũ: 237)
/** Hệ số co giãn so với sân 540 gốc: SC theo chiều dài (sông, hồ), K theo diện tích (số cụm đồi/ao, số cửa ải) để mật độ địa hình không loãng khi sân cao. */
const SC = HALF / 237;
const K = Math.max(1, Math.round(SC));
function build(layout, rng) {
    const rndSym = () => (rng.chance(0.5) ? 'mirror' : 'rot180');
    const chokesOf = (path, fords) => fords.map(f => ({ ...path(f.t), w: f.w }));
    switch (layout) {
        case 'river_center': {
            const A = rng.range(40, 110), lam = rng.range(380, 600);
            const { path, sMax } = arcParam(y => ({ x: exports.CX + A * Math.sin((2 * Math.PI * y) / lam), y: exports.CY + y }), 0, HALF, true);
            const fords = pickFords(rng, sMax);
            const river = symmetrize('rot180', lineCircles(path, 0, sMax, fords, 'water', 14, 18, rng));
            const hills = scatter(rng, 'rot180', river, pondFlags(rng, rng.int(2, 4) * K, 0.15));
            return { terrain: [...river, ...hills], chokes: chokesOf(path, fords), sym: 'rot180' };
        }
        case 'twin_rivers': {
            const sym = rndSym();
            const d = rng.range(200, 330), A = rng.range(15, 50), lam = rng.range(380, 560), ph = rng.range(0, 6.28);
            const { path, sMin, sMax } = arcParam(y => ({ x: exports.CX - d + A * Math.sin((2 * Math.PI * y) / lam + ph), y: exports.CY + y }), -HALF, HALF);
            const w1 = fordW(rng, 2, sMax), w2 = fordW(rng, 2, sMax);
            const lo1 = sMin + w1 / 2 + 36, hi2 = sMax - w2 / 2 - 36, need = (w1 + w2) / 2 + 70;
            const t1 = rng.range(lo1, Math.max(lo1, hi2 - need));
            const t2 = rng.range(t1 + need, Math.max(t1 + need, hi2));
            const fords = [{ t: t1, w: w1 }, { t: t2, w: w2 }];
            const rivers = symmetrize(sym, lineCircles(path, sMin, sMax, fords, 'water', 14, 18, rng));
            const hills = scatter(rng, sym, rivers, pondFlags(rng, rng.int(2, 3) * K, 0.2));
            const c = chokesOf(path, fords);
            return { terrain: [...rivers, ...hills], chokes: [...c, ...c.map(k => ({ ...tf(sym, k), w: k.w }))], sym };
        }
        case 'gorge': {
            const off = rng.range(-90, 90), g = rng.range(200, 250);
            const path = (t) => ({ x: exports.CX, y: exports.CY + t });
            const gates = Array.from({ length: K }, (_, i) => ({ t: off + (i - (K - 1) / 2) * (HALF * 0.62), w: g })); // sân cao: K cửa ải rải đều dọc tường (sân 540: 1 cửa)
            const wall = lineCircles(path, -HALF, HALF, gates, 'mountain', 32, 40, rng);
            const keep = gates.map(gt => ({ x: exports.CX, y: exports.CY + gt.t, r: g / 2 + 60, kind: 'water' })); // không chắn cửa ải
            const hills = scatter(rng, 'mirror', wall, pondFlags(rng, rng.int(1, 3) * K, 0.2), keep);
            return { terrain: [...wall, ...hills], chokes: chokesOf(path, gates), sym: 'mirror' };
        }
        case 'plateau': {
            const sym = rndSym();
            const n = rng.int(5, 8) * K;
            return { terrain: scatter(rng, sym, [], pondFlags(rng, n, 0.25)), chokes: [], sym };
        }
        case 'diag_river': {
            const a = rng.range(20, 70) * (Math.PI / 180) * (rng.chance(0.5) ? 1 : -1);
            const Lh = Math.min(rng.range(170, 300) * SC, HALF / Math.abs(Math.sin(a)), (exports.CX - 60) / Math.abs(Math.cos(a))); // không vượt quá chiều ngang nửa sân
            const path = (t) => ({ x: exports.CX + t * Math.cos(a), y: exports.CY + t * Math.sin(a) });
            const fords = pickFords(rng, Lh);
            const river = symmetrize('rot180', lineCircles(path, 0, Lh, fords, 'water', 14, 18, rng));
            const hills = scatter(rng, 'rot180', river, pondFlags(rng, rng.int(1, 3) * K, 0.2));
            return { terrain: [...river, ...hills], chokes: chokesOf(path, fords), sym: 'rot180' };
        }
        case 'central_lake': {
            const sym = rndSym();
            const R = rng.range(55, 80) * Math.sqrt(SC), s = 28, rowH = (s * Math.sqrt(3)) / 2, M = Math.ceil(R / s) + 2;
            const lake = [];
            for (let k = -M; k <= M; k++) {
                const off = (Math.abs(k) % 2) * (s / 2);
                for (let j = -M; j <= M; j++) {
                    const x = exports.CX + off + j * s, y = exports.CY + k * rowH;
                    if (Math.hypot(x - exports.CX, y - exports.CY) <= R - 21 + 4)
                        lake.push({ x, y, r: 21, kind: 'water' });
                }
            }
            const hills = scatter(rng, sym, lake, pondFlags(rng, rng.int(2, 4) * K, 0.25));
            const top = (exports.Y_MIN + exports.CY - R) / 2, w = exports.CY - R - exports.Y_MIN;
            return {
                terrain: [...lake, ...hills], sym,
                chokes: [{ x: exports.CX, y: top, w }, { x: exports.CX, y: 2 * exports.CY - top, w }],
            };
        }
        case 'ridges': {
            // Núi Chặn: mỗi bên sân có 2 dãy tường núi dọc, mỗi dãy chỉ chừa 1 cửa ải; hai cửa SO LE (một trên, một dưới) nên quân phải đi zig-zag.
            // Tầm xa bắn xuyên tường được (chỉ chặn di chuyển) => bên yếu giữ cửa ải kéo dài thế trận, bên mạnh phải chia quân vòng qua cửa.
            const d1 = rng.range(150, 230), d2 = d1 + rng.range(190, 250); // khoảng cách dãy trong/ngoài tới tâm; cách nhau >= 190 để hành lang giữa 2 dãy còn lọt lưới A*
            const g = rng.range(170, 230), side = rng.chance(0.5) ? 1 : -1;
            const t1 = side * HALF * rng.range(0.35, 0.55), t2 = -side * HALF * rng.range(0.35, 0.55); // vị trí cửa ải dọc tường, ngược phía nhau
            const makeRidge = (d, t) => {
                const path = (u) => ({ x: exports.CX - d, y: exports.CY + u });
                const walls = lineCircles(path, -HALF, HALF, [{ t, w: g }], 'mountain', 30, 38, rng);
                const gate = { ...path(t), w: g };
                const keep = { x: gate.x, y: gate.y, r: g / 2 + 60, kind: 'water' }; // vùng cấm rải đồi để không bít cửa ải
                return { walls, gate, keep };
            };
            const inner = makeRidge(d1, t1), outer = makeRidge(d2, t2);
            const walls = symmetrize('mirror', [...inner.walls, ...outer.walls]);
            const keep = symmetrize('mirror', [inner.keep, outer.keep]);
            const hills = scatter(rng, 'mirror', walls, pondFlags(rng, rng.int(1, 2) * K, 0.3), keep);
            const gates = [inner.gate, outer.gate];
            return {
                terrain: [...walls, ...hills], sym: 'mirror',
                chokes: [...gates, ...gates.map(k => ({ ...tf('mirror', k), w: k.w }))],
            };
        }
        default:
            return { terrain: [], chokes: [], sym: rndSym() };
    }
}
// ───────────────────────── Kiểm tra: <=40% bị chặn, hai nửa thông nhau ─────────────────────────
const CELL = 10, GW = exports.W / CELL, GH = Math.ceil(exports.H / CELL);
const walkRow = (j) => { const y = (j + 0.5) * CELL; return y >= exports.Y_MIN && y <= exports.Y_MAX; };
function rasterize(terrain, inflate) {
    const m = new Uint8Array(GW * GH);
    for (const c of terrain) {
        const R = c.r + inflate;
        const j0 = Math.max(0, Math.floor((c.y - R) / CELL)), j1 = Math.min(GH - 1, Math.ceil((c.y + R) / CELL));
        const i0 = Math.max(0, Math.floor((c.x - R) / CELL)), i1 = Math.min(GW - 1, Math.ceil((c.x + R) / CELL));
        for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++)
                if (Math.hypot((i + 0.5) * CELL - c.x, (j + 0.5) * CELL - c.y) <= R)
                    m[j * GW + i] = 1;
    }
    return m;
}
function analyze(terrain) {
    const raw = rasterize(terrain, 0), inf = rasterize(terrain, exports.PASS_CLEARANCE);
    let total = 0, blocked = 0, free = 0, start = -1;
    for (let j = 0; j < GH; j++) {
        if (!walkRow(j))
            continue;
        for (let i = 0; i < GW; i++) {
            total++;
            if (raw[j * GW + i])
                blocked++;
            if (!inf[j * GW + i]) {
                free++;
                if (start < 0)
                    start = j * GW + i;
            }
        }
    }
    const ratio = blocked / total;
    if (start < 0)
        return { ok: false, ratio, reason: 'no free cell' };
    const seen = new Uint8Array(GW * GH), stack = [start];
    seen[start] = 1;
    let visited = 0, left = 0, right = 0;
    while (stack.length) {
        const p = stack.pop(), i = p % GW, j = (p / GW) | 0;
        visited++;
        const x = (i + 0.5) * CELL;
        if (x < exports.STRIP_X0)
            left++;
        else if (x > exports.STRIP_X1)
            right++;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ni = i + di, nj = j + dj;
            if (ni < 0 || nj < 0 || ni >= GW || nj >= GH || !walkRow(nj))
                continue;
            const q = nj * GW + ni;
            if (seen[q] || inf[q])
                continue;
            seen[q] = 1;
            stack.push(q);
        }
    }
    const pockets = free - visited;
    if (ratio > exports.MAX_BLOCKED)
        return { ok: false, ratio, reason: 'blocked > 40%' };
    if (left < 50 || right < 50)
        return { ok: false, ratio, reason: 'halves not connected' };
    if (pockets > 60)
        return { ok: false, ratio, reason: 'enclosed pocket' };
    return { ok: true, ratio, reason: '' };
}
// ───────────────────────── Bụi cỏ (độc lập hai bên, thiên về chỗ phục kích) ─────────────────────────
function makeBushes(rng, terrain, chokes, team) {
    const target = rng.int(6, 9), out = [];
    for (let tries = 0; tries < 1500 && out.length < target; tries++) {
        const r = rng.range(40, 56);
        const xlo = team === 0 ? 18 + r : exports.STRIP_X1 + 12 + r;
        const xhi = team === 0 ? exports.STRIP_X0 - 12 - r : exports.W - 18 - r;
        let x, y;
        if (chokes.length && rng.chance(0.4)) { // 40% cụm nằm cạnh bến cạn/cửa ải: chỗ phục kích
            const c = rng.pick(chokes), a = rng.range(0, Math.PI * 2), d = rng.range(80, 170);
            x = c.x + Math.cos(a) * d;
            y = c.y + Math.sin(a) * d;
        }
        else {
            x = rng.range(xlo, xhi);
            y = rng.range(18 + r, exports.H - 18 - r);
        }
        if (x < xlo || x > xhi || y < 18 + r || y > exports.H - 18 - r)
            continue;
        if (terrain.some(t => Math.hypot(t.x - x, t.y - y) < t.r + r + 2))
            continue;
        if (out.some(b => Math.hypot(b.x - x, b.y - y) < b.r + r + 14))
            continue;
        out.push({ x, y, r, team });
    }
    return out;
}
// ───────────────────────── API chính ─────────────────────────
/**
 * Phức tạp hóa địa hình: áp cho MỌI bố cục (trừ 'ridges' vốn đã dày). Thêm (1) vài tường núi chắn ngắn có hướng ngẫu nhiên tạo ngõ cụt/điểm nghẽn,
 * (2) thêm cụm đồi và ao. Mọi thứ đối xứng theo `b.sym` (công bằng), cách địa hình cũ >= 70px và KHÔNG chắn bến cạn/cửa ải (`b.chokes`).
 * Kết quả vẫn phải qua `analyze` + kiểm bến trong `generateMap` nên bố cục làm kẹt đường sẽ bị loại và sinh lại.
 */
function complicate(rng, b) {
    const keep = b.chokes.map(k => ({ x: k.x, y: k.y, r: k.w / 2 + 50, kind: 'water' }));
    const walls = [];
    const wallCount = rng.int(1, 2) * K;
    for (let i = 0; i < wallCount; i++) {
        for (let tries = 0; tries < 60; tries++) {
            const x0 = rng.range(80, exports.CX - 60), y0 = rng.range(exports.Y_MIN + 60, exports.Y_MAX - 60);
            const ang = rng.range(0, Math.PI), len = rng.range(110, 190);
            const path = (t) => ({ x: x0 + t * Math.cos(ang), y: y0 + t * Math.sin(ang) });
            const c = lineCircles(path, 0, len, [], 'mountain', 20, 26, rng);
            if (c.some(k => k.y - k.r < exports.Y_MIN + 14 || k.y + k.r > exports.Y_MAX - 14 || k.x - k.r < 14 || k.x + k.r > exports.CX - 60))
                continue;
            const cc = c.map(k => tfc(b.sym, k));
            const all = b.terrain.concat(walls);
            if (minGap(c, all) < 70 || minGap(cc, all) < 70 || minGap(c, cc) < 70)
                continue;
            if (keep.length && (minGap(c, keep) < 0 || minGap(cc, keep) < 0))
                continue;
            walls.push(...c, ...cc);
            break;
        }
    }
    const hills = scatter(rng, b.sym, b.terrain.concat(walls), pondFlags(rng, rng.int(2, 3) * K, 0.3), keep);
    return [...walls, ...hills];
}
function generateMap(seed, force, chaos = false) {
    for (let attempt = 0; attempt < 40; attempt++) {
        const rng = makeRng((Math.imul(seed, 2654435761) + Math.imul(attempt, 40503)) >>> 0);
        let layout = force;
        if (!layout) {
            let roll = rng.f() * exports.LAYOUTS.reduce((s, l) => s + l.weight, 0);
            layout = exports.LAYOUTS.find(l => (roll -= l.weight) < 0).id;
        }
        const b = build(layout, rng);
        if (layout !== 'ridges')
            b.terrain = [...b.terrain, ...complicate(rng, b)];
        // chế độ hỗn loạn: rải thêm 1-3 cụm đồi/ao đối xứng lên khung sườn bất kỳ
        if (chaos)
            b.terrain = [...b.terrain, ...scatter(rng, b.sym, b.terrain, pondFlags(rng, rng.int(1, 3), 0.3))];
        const an = analyze(b.terrain);
        if (!an.ok)
            continue;
        // sông uốn gắt làm bến bị "thắt": loại nếu bề rộng thực < 90% (tối đa 120) bề rộng danh nghĩa
        const opening = (k) => 2 * Math.min(...b.terrain.map(c => Math.hypot(c.x - k.x, c.y - k.y) - c.r));
        if (b.chokes.some(k => opening(k) < Math.min(k.w, 120) * 0.9))
            continue;
        const bushes = [...makeBushes(rng, b.terrain, b.chokes, 0), ...makeBushes(rng, b.terrain, b.chokes, 1)];
        if (bushes.filter(x => x.team === 0).length < 6 || bushes.filter(x => x.team === 1).length < 6)
            continue;
        return { seed, layout, sym: b.sym, terrain: b.terrain, bushes, chokes: b.chokes, blockedRatio: an.ratio };
    }
    throw new Error(`generateMap failed seed=${seed} layout=${force}`);
}
// ───────────────────────── Sự kiện: đá tự sinh + thiên thạch ─────────────────────────
exports.METEOR = { startT: 23, radius: 88, warn: 1.4 };
exports.ROCK = { max: 10, radiusMul: 1.3, warn: 1.2 };
// Đá rơi theo CẶP đối xứng (công bằng cho hai đội), mỗi lần rơi đều được kiểm tra lại thông đường.
function planRocks(map) {
    const rng = makeRng(map.seed ^ 0xa5a5a5);
    const rocks = [];
    let terrain = [...map.terrain];
    let t = rng.range(4, 7);
    for (let pair = 0; pair < exports.ROCK.max / 2; pair++) {
        for (let tries = 0; tries < 80; tries++) {
            const r = rng.range(24, 42) * exports.ROCK.radiusMul;
            const a = { x: rng.range(60, exports.CX), y: rng.range(exports.Y_MIN + r + 14, exports.Y_MAX - r - 14), r, kind: 'mountain' };
            const b = tfc(map.sym, a);
            if (minGap([a, b], terrain) < 24 || gap(a, b) < 24)
                continue;
            if (!analyze([...terrain, a, b]).ok)
                continue;
            terrain = [...terrain, a, b];
            rocks.push({ t, x: a.x, y: a.y, r }, { t, x: b.x, y: b.y, r });
            break;
        }
        t += rng.range(4, 7);
    }
    return rocks;
}
// Thiên thạch: dày dần theo thời gian; luân phiên nửa trái/phải; nhắm cụm đông nhất hoặc ngẫu nhiên.
function meteorTimes(seed, endT = 300) {
    const rng = makeRng(seed ^ 0x5a5a5a), out = [];
    for (let t = exports.METEOR.startT, k = 0; t < endT; k++) {
        out.push(t);
        t += Math.max(2.5, rng.range(5, 8) - k * 0.35);
    }
    return out;
}
function pickMeteorTarget(units, side, rng) {
    const inHalf = (x) => (side === 0 ? x < exports.CX : x >= exports.CX);
    const cand = units.filter(u => inHalf(u.x));
    const clamp = (p) => ({
        x: Math.min(side === 0 ? exports.CX - 1 : exports.W - 40, Math.max(side === 0 ? 40 : exports.CX, p.x)),
        y: Math.min(exports.Y_MAX, Math.max(exports.Y_MIN, p.y)),
    });
    if (!cand.length || rng.chance(0.3)) // 30% ngẫu nhiên để không dự đoán được
        return clamp({ x: rng.range(side === 0 ? 60 : exports.CX, side === 0 ? exports.CX : exports.W - 60), y: rng.range(exports.Y_MIN, exports.Y_MAX) });
    let best = cand[0], bestN = -1;
    for (let i = 0; i < Math.min(12, cand.length); i++) {
        const u = rng.pick(cand);
        const n = cand.filter(v => Math.hypot(v.x - u.x, v.y - u.y) <= exports.METEOR.radius).length;
        if (n > bestN) {
            bestN = n;
            best = u;
        }
    }
    return clamp({ x: best.x + rng.range(-26, 26), y: best.y + rng.range(-26, 26) });
}
