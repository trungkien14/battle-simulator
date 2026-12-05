# Learning (DevOps / MLOps)

## (1) Cấu hình & biến môi trường
- Data-driven Config & Asset Bundling (`src/data/units.json`, `src/render/spriteData/blackKyuremSheets.ts`, `src/render/spriteData/rockSheets.ts` (atlas 6×14), ngưỡng `MELEE_MAX_RANGE` trong `src/sim/sim.ts`): `config-driven deployment`, `JSON schema validation`, `static asset bundling`, `base64 embedding`, `sprite atlas packing`, `config vs code constant`, `config drift`, `single source of truth`, `docs-as-code`, `derived value vs config`, `dead config`, `unused export lint (knip, ts-prune)`, `tunable constants externalization`, `docs drift check` (thêm vị trí: hằng số choáng/aura trong `src/sim/skills/*.ts` + `src/sim/passives.ts` bị lặp lại trong `desc` và comment; `docs/black_kyurem_comparison.md` tính từ `units.json` + `classBuffs.ts`; `KYUREM_CHARGE_TIME_REDUCTION` khai báo ở `src/sim/combat.ts` nhưng `chargeDuration` hardcode trong `src/sim/skills/{freezeShock,fusionBolt}.ts`; `METEOR_DAMAGE_FRAC`/`METEOR_DAMAGE_FRAC_MAX` trong `src/sim/constants.ts`: `config change audit`, `git blame on config`, `parameter ramp (start/end value)`; thêm: `METEOR_START_SEC`/`METEOR_CROWD_SIDE_BONUS` đã khai báo trong `constants.ts` nhưng `sim.ts` chưa import: `half-applied change`, `wiring check (grep/lint no-unused)`; thêm: bỏ một trạng thái hành vi nhưng còn hằng số/hàm mồ côi (`RETREAT_REST_SEC`, `retreatSettled` trong `src/sim/tactics.ts`, `Sim.updateRetreat`): `dead code removal`, `unused export lint (knip)`, `behavior change regression (golden replay)`; thêm: hệ số cân bằng `DRAGON_CLAW_DAMAGE_BOOST`/`FLARE_BLITZ_DAMAGE_BOOST` ở `src/sim/skills/*.ts` thay vì `units.json`: `rollback granularity`, `code constant vs runtime config`, `atomic revert (git revert)`; thêm: sổ việc `PROGRESS.md` ghi "CHƯA LÀM" nhưng code B17 đã có sẵn trong `src/sim/tactics.ts`/`src/sim/sim.ts`: `source of truth drift`, `ticket-to-commit traceability`, `release notes vs actual diff`)

## (2) Build & CI
- Type-Checking Gate trong CI (`npx tsc --noEmit` kiểm tra hợp đồng giữa `src/sim/skills/iceBeam.ts`, `src/sim/skills/freezeShock.ts` và `src/render/vfx/{iceBeam,freezeShock}.tsx`): `CI pipeline gate`, `static type checking`, `fail-fast build`, `pre-merge check`
- UI Bundle & Viewport Gate (`App.tsx` HUD overlay & modal tab): `E2E smoke test`, `viewport matrix`, `OTA update (EAS Update)`, `bundle size budget`

## (3) Release & rollback
- Cross-Layer Contract & Visual Regression (`chargeDuration`, `castMaxAge`, `freezeShockMotion`, `fusionBoltMotion` giữa `src/sim/skills/{freezeShock,fusionBolt}.ts`, `src/render/sprites.ts`, `src/render/vfx/castLifetime.ts`, `src/render/vfx/fusionBolt.tsx`): `contract testing`, `visual regression testing`, `canary release`, `feature flag rollback`, `kill switch`, `runtime vs build-time flag` (thêm vị trí: `Sim.randomEventsEnabled` trong `src/sim/sim.ts`; gỡ slow-mo khỏi `src/sim/tension.ts` + `App.tsx`: `feature removal`, `flag/config cleanup`, `blast radius of a removal`, `rollback via git revert`; thêm vị trí: `planOverlay.enabled` trong `src/render/planOverlay.ts` + nút ở `App.tsx` (cờ phía client, mặc định bật, không reset khi Chơi lại): `client-side flag`, `flag default state`, `flag lifecycle (cleanup)`; thêm: `ENABLE_PINCER_CENTER`/`ENABLE_*` trong `src/sim/tactics.ts` (công tắc lúc build, tắt = quay về luật cũ): `compile-time flag`, `safe fallback to previous behavior`, `per-feature kill switch`; thêm: `ENABLE_BUSH` (`src/sim/bush.ts`) + `Sim.bushesEnabled` + `bushVersion` cache invalidation trong `src/render/BattleCanvas.tsx`: `cache invalidation key`, `versioned cache busting`)

## (5) Tái lập kết quả & versioning (MLOps)
- Seeded PRNG & Deterministic Simulation (`src/sim/skills/kyuremAoe.ts`, `src/sim/passives.ts`, `kyuremDrRemaining` giảm theo `dt` trong `src/sim/sim.ts`): `deterministic RNG`, `reproducibility`, `seed management`, `simulation replay`, `run manifest`, `fixed-timestep state decay` (thêm vị trí: nhánh bỏ qua rng khi tắt sự kiện trong `Sim.step`; `spawnMeteor` chỉnh xác suất bên đông bằng hệ số nhân trọng số: `weighted sampling`, `RNG call-count invariance`, `golden-file replay test`; thêm: slow-mo cũ nhân `dt` vào accumulator của `App.tsx` nhưng tick cố định: `wall-clock vs simulation clock`, `fixed-timestep accumulator`, `presentation vs state separation`; thêm: đổi `BLITZKRIEG_SCORE_MULT` 0.85 -> 0.6 và `blitzkriegReleasesHold` (cờ suy ra mỗi tick từ kế hoạch đội, khác `assassinStrike` chốt một lần) trong `src/sim/tactics.ts`/`src/sim/sim.ts`: `paired A/B run with fixed seeds`, `win-rate regression gate`, `stateless derived flag vs latched state`; thêm: `bushRng` trong `src/sim/sim.ts` tách luồng RNG sinh bản đồ khỏi `rng` trận đấu: `RNG stream isolation`, `map-gen vs gameplay seed separation`)

## (6) Logging, monitoring & debug
- Render Performance Monitoring & Frame Budget (`MAX_HEAVY_CASTS` và `MAX_SPAM_CASTS` trong `src/render/vfx/castLifetime.ts`, số node Skia trong `src/render/vfx/fusionBolt.tsx`, `drawKyuremBasicAoe` trong `src/render/vfx/imperative.ts`): `FPS profiling`, `frame budget`, `JS thread bottleneck`, `client telemetry`, `imperative SkPicture batching`, `SkPath allocation & GC pressure`, `load shedding / event capping` (thêm: `rasterizePicture` trong `src/render/BattleCanvas.tsx` và `NAV_MAX_ASTAR_PER_TICK` trong `src/sim/terrain.ts`: `offscreen rasterization cache`, `per-tick CPU budget`, `tail-latency spike smoothing`)
- Headless Simulation Profiling & Latency Percentiles (`scripts/lagProfile.headless.ts`): `profiling`, `instrumentation overhead (probe vs raw)`, `p95/p99 tail latency`, `baseline vs treatment`, `microbenchmarking vs production runtime (V8 vs Hermes)`, `structured telemetry export (JSON/CSV)`, `scale/load testing (100v100)`, `artifact output directory` (thêm vị trí: `buildPeelCache`/`peelTargetCached` trong `src/sim/tactics.ts`, `buildBushGrid`/`findBushAt` trong `src/sim/bush.ts`: `hot path optimization`, `algorithmic complexity O(N^2) vs O(N)`, `spatial grid O(1) lookup`, `per-tick cache / loop-invariant hoisting`, `stale data vs accuracy trade-off`, `before/after benchmark with same seed`)
- Read-only State Introspection (`Sim.planOf`/`Sim.wingsOf` trong `src/sim/sim.ts`, `src/render/planOverlay.ts`): `observability`, `read-only accessor`, `observer effect`, `debug overlay vs structured logs`
- Chống dao động trạng thái (`PLAN_LOCK_DURATION` + `planBroken` trong `src/sim/tactics.ts`): `flapping detection`, `minimum dwell time / hold-down timer`, `alert dampening (for:/keep_firing_for)`, `break-glass override`, `circuit breaker state`

## Câu hỏi
- Khi thay đổi tham số trong file cấu hình JSON ở production, làm thế nào kiểm tra schema trước khi deploy để tránh crash lúc runtime?
- Tại sao bước `tsc --noEmit` cần chạy như một gate bắt buộc trong CI thay vì chỉ dựa vào kiểm tra trên máy dev trước khi build bundle?
- Nếu typecheck pass nhưng chưa có test runtime cho module render/VFX, bước kiểm chứng nào trong pipeline CI/CD giúp giảm rủi ro lỗi khi release?
- Việc nhúng asset dạng base64 trực tiếp vào bundle code ảnh hưởng gì đến kích thước artifact build và thời gian khởi động container/app?
- Trong pipeline ML/simulation, tại sao phải cô lập luồng RNG theo từng thành phần thay vì dùng chung một `Math.random()` toàn cục?
- Khi nâng cấp phiên bản logic tính toán (như thêm passive aura mới), cần version những thành phần nào để vẫn tái lập được kết quả cũ?
- Khi một công tắc tính năng đổi được lúc đang chạy (không cần build lại), cần log/metric gì để điều tra sự cố biết ai bật/tắt nó và lúc nào?
- Nếu kết quả mô phỏng phụ thuộc cả seed lẫn một cờ cấu hình, cần lưu thông tin nào cùng mỗi lần chạy để tái lập chính xác về sau?
- Khi một tham số vừa nằm trong file cấu hình vừa có ngưỡng hardcode trong code, làm sao phát hiện lệch giữa hai nơi trước khi deploy?
- Khi hai service hoặc module tách rời dùng chung một hằng số thời gian/tọa độ, kiểm thử hợp đồng (contract test) trong CI ngăn lỗi lệch pha lúc release như thế nào?
- Nếu một bản release mới gây lỗi hiển thị hoặc hiệu năng trên thiết bị người dùng mà không báo lỗi compile, cơ chế canary hoặc feature flag giúp rollback nhanh ra sao?
- Khi thêm nhiều node đồ họa vào màn hình, làm sao thu thập chỉ số frame drop/FPS từ thiết bị thật để phát hiện nghẽn cổ chai sau release?
- Cần đặt ngưỡng cảnh báo (alert threshold) cho độ trễ khung hình như thế nào để cân bằng giữa chất lượng hiển thị và tính ổn định trên thiết bị cấu hình thấp?
- Khi chỉ sửa giao diện client (`App.tsx`) mà không đụng native code, cơ chế OTA update giúp phát hành và rollback nhanh hơn build store truyền thống như thế nào?
- Trong CI cho ứng dụng mobile, cần kiểm thử trên ma trận kích thước màn hình (viewport matrix) nào để tránh lỗi tràn hoặc che khuất nút bấm khi release?
- Khi tài liệu chứa số liệu tính tay từ file cấu hình, bước nào trong CI tự phát hiện tài liệu lệch so với nguồn sau mỗi lần đổi cấu hình?
- Một số liệu cân bằng đổi ở code nhưng còn số cũ trong chuỗi mô tả/tài liệu thì pipeline nên tự sinh hay tự kiểm để tránh lệch?
- Một hằng số cấu hình được khai báo và export nhưng không nơi nào dùng thì bước nào trong CI phát hiện được?
- Khi giá trị mặc định nằm ở hai nơi (hằng số dùng chung và số cứng trong module), review/deploy cần kiểm tra gì để chắc cấu hình thật sự có hiệu lực?
- Khi chỉnh một tham số có giá trị đầu và giá trị cuối (ramp), làm sao ghi lại và truy vết ai đổi giá trị nào, lúc nào, để rollback đúng một thay đổi?
- Khi một thay đổi cấu hình đã khai báo nhưng chưa được code nào dùng, check nào trong CI/review phát hiện trước khi deploy?
- Khi gỡ một hành vi khỏi hệ thống nhưng giữ lại hằng số/hàm liên quan, bước nào trong CI phát hiện mã chết và đảm bảo bản release không còn đường chạy cũ?
- Khi đổi số lần gọi RNG trong mô phỏng, bước nào trong CI phát hiện kết quả replay cũ không còn khớp?
- Khi đổi cân bằng chỉ cần sửa một hằng số trong code (không nằm trong file cấu hình), cách nào rollback đúng thay đổi đó mà không phải build lại toàn bộ?
- Khi gỡ một tính năng khỏi hệ thống, làm sao chắc không còn nơi nào đọc trường/hằng số đã xóa trước khi release?
- Khi thời gian mô phỏng và thời gian thật tách rời, cần ghi log/metric nào để phát hiện mô phỏng chạy lệch nhịp trên máy cấu hình thấp?
- Khi đo hiệu năng bằng probe (instrumentation), tại sao phải tách lượt đo thô (baseline) và lượt gắn probe để tránh sai lệch p95/p99 latency?
- Khi tối ưu hiệu năng từ kết quả profiling, cần thiết lập so sánh baseline vs treatment với cùng seed và cấu hình như thế nào để chứng minh thay đổi thực sự giảm tail latency?
- Khi script benchmark/profiling tự xuất file JSON và CSV ra thư mục tạm, cần quy ước đường dẫn và dọn dẹp thế nào trong CI để tránh phình artifact hoặc ghi nhầm vào repo?
- Khi một bản tối ưu hiệu năng đổi nhẹ kết quả mô phỏng (dữ liệu lệch 1 tick), cần quy ước nào về golden replay/ngưỡng sai số để CI không báo lỗi giả mà vẫn bắt được regression thật?
- Sau khi tối ưu một hàm nóng, cần theo dõi metric/dashboard nào (p95/p99 mỗi tick, theo kích cỡ trận) để phát hiện hiệu năng thụt lại ở các bản release sau?
- Khi tăng tải kiểm thử mô phỏng lên 100v100, những chỉ số nào trong báo cáo giúp phân biệt nghẽn thuật toán theo số lượng thực thể với chi phí cố định mỗi tick?
- Khi thêm cờ bật/tắt chỉ chạy phía client, cần quy ước nào về giá trị mặc định và thời điểm gỡ cờ để không tích tụ cờ chết sau nhiều release?
- Khi thêm tính năng mới sau một công tắc build-time có hành vi cũ làm đường lui, quy trình release cần kiểm tra gì để chắc tắt công tắc thật sự trả về đúng hành vi trước đó?
- Khi trạng thái ghi trong tài liệu theo dõi công việc lệch với code đã merge, quy trình CI/release nào tự phát hiện và chặn lệch này?
- Khi cần xem trạng thái nội bộ của hệ thống đang chạy mà không làm đổi hành vi của nó, nên dùng cơ chế nào (log, metric, endpoint chỉ đọc) và chi phí đo ảnh hưởng gì?
- Sau khi chỉnh một hệ số cân bằng, cần chạy bao nhiêu seed và so sánh chỉ số nào giữa bản cũ và bản mới để chặn một bên thắng áp đảo trước khi release?
- Khi một cờ trạng thái được suy ra lại mỗi tick thay vì lưu một lần, việc khởi động lại/tua lại (replay) từ giữa chừng có lợi và có rủi ro gì so với cờ đã chốt?
- Alert bật/tắt liên tục quanh ngưỡng thì nên chọn thời gian giữ tối thiểu bao lâu, và đo thiệt hại do báo trễ thế nào?
- Cơ chế khóa chống dao động cần điều kiện phá khóa khẩn cấp nào để không che mất sự cố thật?
- Khi cache lớp tĩnh bằng bộ nhớ đệm offscreen (rasterize), cần theo dõi chỉ số bộ nhớ GPU/RAM và chiến lược thu hồi nào để tránh OOM trên thiết bị yếu?
- Khi đặt ngưỡng ngân sách xử lý mỗi chu kỳ (rate limit / per-tick budget) để làm phẳng p99 latency, cần log metric hàng đợi nào để phát hiện quá tải kéo dài?
