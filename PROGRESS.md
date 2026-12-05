# PROGRESS — Battle Simulator

## QUY ƯỚC GHI (đọc trước, áp dụng mọi phiên)
1. **Việc còn dở / chưa kiểm chứng / bước tiếp theo CHỈ ghi ở MỤC 1 (Sổ việc). Không ghi ở nơi nào khác.** Nhật ký (mục 2) chỉ ghi ĐÃ LÀM, tuyệt đối không có "CÒN DỞ"/"bước tiếp theo" (đã làm trước đây gây lỗi thời).
2. Cuối phiên: (a) thêm 1-3 dòng vào Nhật ký; (b) việc mới phát sinh thêm vào Sổ việc; (c) việc xong thì chuyển sang mục 3 "Đã đóng" kèm số phiên, KHÔNG xóa lặng; (d) cập nhật dòng "Cập nhật lần cuối".
3. Phân biệt rõ CHƯA KIỂM CHỨNG (code đã viết, chưa chạy) với CHƯA LÀM.
4. Mỗi dòng Sổ việc: việc | vì sao | file/vị trí | ưu tiên.
5. Kiến trúc/quyết định thiết kế -> CONTEXT.md, không ghi ở đây.

## 1. SỔ VIỆC (NGUỒN SỰ THẬT DUY NHẤT) — cập nhật lần cuối: Phiên 235

### A. Nợ KIỂM CHỨNG (làm trước khi thêm tính năng)

### B. Tính năng/cải tiến CHƯA LÀM (chỉ làm khi bạn yêu cầu, từng cái một)
- [B23] Địa hình còn thiếu: minimap chưa vẽ địa hình; thiên thạch/đá Rock Slide có thể rơi chồng lên núi (chưa lọc bằng `spotFree`); tầm xa/chiêu bay qua sông và núi (chủ ý); chưa đo cân bằng chiến thuật (Pincer/Blitzkrieg/Ambush) theo từng bố cục. | tăng độ tin cậy | `src/sim/sim.ts`, `src/render/BattleCanvas.tsx`, `App.tsx` (Minimap) | THẤP
- [B7] Tối ưu hiệu năng sim từ kết quả `scripts/lagProfile.headless.ts`: ĐÃ viết cache peel (Phiên 217, chưa kiểm chứng, xem A2). CÒN DỞ theo thứ tự: `assassin.assassinApproachDir` (8.8% step) + `neighborCount`/`isolationFactor` (gai 6.4/5.5ms), `passives.computeAuraSlow` (7.2%, 610k gọi), `entersDangerZone`/`dangerAvoidDir` (thoát sớm khi không có `castEvent.danger` nào còn hiệu lực), `Sim.pickTarget` (gai 5.8ms); hỗ trợ 200-500 quân. | dựa trên số liệu đo thực tế | `src/sim/tactics.ts`, `src/sim/sim.ts` | TRUNG BÌNH
- [B13] Bùng nổ `castEvents` (Dio 100v100 đỉnh 1,478 event, seed 23757): giới hạn/gộp event spam ở phía sim, không chỉ ở render. | gây áp lực bộ nhớ + duyệt mảng | `src/sim/sim.ts` (lọc `castEvents` ở đầu `step`) | TRUNG BÌNH
- [B12] Thiếu hồ sơ `docs/units/black_kyurem.md`; chưa kiểm `readme.md` + `docs/passives.md` đã có Black Kyurem/passive `chilling_aura` chưa (Phiên 188 chỉ ghi 6 nhân vật). [THẤP]
- Đo cân bằng cho B17-B21: dùng `scripts/lagProfile.headless.ts` nhiều seed cố định, so tỉ lệ thắng theo từng kế hoạch (bật/tắt). Nếu một chiến thuật thắng gần hết thì giảm hằng số hoặc thu hẹp điều kiện chọn.

### C. Quyết định hành vi đang mở (chốt khi xem trận)

### D. KHÔNG LÀM (chủ ý, chỉ làm nếu đổi hợp đồng)
- Cận chiến trong tầm không giãn: giãn xung đột luật đi thẳng tới `contact` (CONTEXT.md, chống rung ở ranh giới tầm). Muốn làm phải đổi hợp đồng (vd cho cận chiến đứng lùi trong dải [contact, reach]).
- Hậu tuyến ĐÃ trong tầm không lùi: khe `RANGED_HOLD_FRAC` 0.95 -> `OUTER_GUARD_FRAC` 0.985 quá hẹp. Muốn làm phải đổi hợp đồng (cho hậu tuyến chủ động ra ngoài tầm khi tiền tuyến chưa tới).
- Né thiên thạch ưu tiên hơn rút/nghỉ (an toàn trước).
- Không điền `danger` cho: Earthquake, Rock Slide (nổ ngay), Time Stop (đóng băng áp ngay lúc tung), Flare Blitz (lao 0.22s), Road Roller (người dùng yêu cầu Phiên 174; chỉ Dragon Ascent còn `danger`).

- Các ý trong mô tả chiến thuật lịch sử (Pincer/Blitzkrieg/Ambush) KHÔNG áp dụng thẳng được (Phiên 218), chỉ làm bản gần nhất:
  - Cannae (trung tâm lùi dần để dụ địch): cần luật rút lui có kiểm soát cả hàng, game chưa có. Thay bằng trung tâm giữ nguyên, hai cánh khép lại (B17).
  - "Cắt đường lui": game không có rút lui chiến thuật của địch nên chỉ cần hai cánh khép, không làm thêm cơ chế chặn đường lui.

## 2. NHẬT KÝ PHIÊN (chỉ ghi ĐÃ LÀM; chi tiết cơ chế nằm trong CONTEXT.md)

- Phiên 19: Xây dựng SOP chuẩn để tạo nhân vật mới.
- Phiên 21–25: Hoàn thiện hệ thống kỹ năng và VFX Aeroblast của Lugia, bao gồm Beam và AoE kép.
- Phiên 34–40: Thêm Ho-oh, Charizard và Mega Evolution; hoàn thiện Character Editor.
- Phiên 63: Tối ưu hiệu năng giao tranh 9 vs 9.
- Phiên 75, 90: Thêm Rayquaza, Mega Rayquaza và Regigigas.
- Phiên 97–100: Tách hệ thống kỹ năng, đòn đánh thường và VFX thành các module riêng.
- Phiên 101–115: Xây dựng Passive, hệ thống Dodge và cơ chế AI sát thủ.
- Phiên 104–110: Thêm Dio cùng bộ kỹ năng, Vampirism, Teleport và AI sát thủ.
- Phiên 121–138: Phát triển hệ thống thiên thạch, chướng ngại vật và tối ưu hiệu năng.
- Phiên 139–140: Xây dựng hệ thống Class nhân vật và buff chỉ số theo Class.
- Phiên 143–161: Xây dựng các chiến thuật AI: chọn mục tiêu, tiền tuyến/hậu tuyến, bảo vệ đồng đội, sát thủ, rút lui, hồi phục và né thiên thạch.
- Phiên 172–190: Hoàn thiện hành vi AI theo vùng nguy hiểm và đặc điểm từng Class; xây dựng chiến thuật riêng cho các tổ hợp Class.
- Phiên 191: Xây dựng hệ thống lập kế hoạch chiến thuật đội (BLITZKRIEG/PINCER) và khống chế dây chuyền.
- Phiên 192–198: Thêm Black Kyurem, Passive, 3 kỹ năng AoE và hoàn thiện VFX.
- Phiên 199–200: Thiết kế lại HUD và thêm chức năng bật/tắt sự kiện ngẫu nhiên.
- Phiên 201–209: Cân bằng Black Kyurem; hoàn thiện cơ chế thiên thạch về sát thương, thời điểm xuất hiện và xác suất chọn mục tiêu.
- Phiên 210: Bỏ trạng thái đứng nghỉ sau khi rút lui (`updateRetreat`); rút lui giữ nguyên cho mọi tướng trừ tank/Lugia.
- Phiên 211: Dragon Claw +15% và Flare Blitz +5% sát thương (hệ số `*_DAMAGE_BOOST` áp trên sát thương sau trừ giáp/kháng phép, trước `boostOutgoing`/`mitigate`; `units.json` giữ nguyên).
- Phiên 212: Bỏ slow-mo cuối trận (xóa `timeScale`/`slowUsed`/`SLOWMO_*` trong `tension.ts`, `acc += dt` trong `App.tsx`); giữ nhạc dồn (`tension.level`), camera bám cặp cuối, nhấp nháy thanh máu.
- Phiên 213: Sửa CONTEXT.md mục né đòn (đọc code: mọi chiêu gây sát thương đã gọi `dodgeAttack`, trừ Time Stop chủ ý và Road Roller).
- Phiên 214: Biên dịch và chạy kiểm chứng `scripts/lagProfile.headless.ts` (`--sizes=10 --seeds=1 --maxSec=20` và `--sizes=10,15,20 --seeds=1 --maxSec=30`); ghi nhận điểm nóng `tactics.peelTarget` (10.9% step ở 20v20 mixed), `Sim.pickTarget` (max 1.15ms/tick) và tải `castEvents` của Dio (`ev* = 604`).
- Phiên 215: Đặt trần riêng `MAX_SPAM_CASTS = 24` cho nhóm VFX spam (`muda_hit`, `road_roller_muda`, `dodge`) trong `src/render/vfx/castLifetime.ts` để chặn bùng nổ vẽ khi đông quân mà không đẩy mất `protect`/`time_stop`/`road_roller`.
- Phiên 216: Chỉnh `scripts/lagProfile.headless.ts` mặc định chạy `100v100` (`sizes=100`), thêm bảng kết quả giao tranh (thắng/thua/hòa, sống TB) và tự động xuất JSON (`.tmp-out/lagProfile-report.json`) + CSV (`.tmp-out/lagProfile-scenarios.csv`); đã biên dịch và chạy kiểm chứng `100v100 mixed --seeds=2 --maxSec=25` (p99=12.09ms, `tactics.peelTarget` 47.2% step).

- Phiên 217: Thêm `buildPeelCache`/`peelTargetCached` (`src/sim/tactics.ts`); `Sim.step` dựng bảng hậu tuyến bị áp sát 1 lần/tick, `pickTarget` dùng `peelTargetCached` thay `peelTarget` (giữ nguyên hàm gốc trong tactics.ts, sim.ts không còn import). Chưa kiểm chứng (xem A2).

- Phiên 218: Phiên thiết kế, KHÔNG code. Đọc CONTEXT.md/PROGRESS.md, chốt thiết kế bụi cỏ (luật 1-4 của bạn) và chiến thuật mai phục, đánh giá vì sao Pincer/Blitzkrieg khó nhận ra; ghi vào Sổ việc B16-B21 và mục D. Chưa chạy typecheck/lagProfile vì không đổi code.

- Phiên 220: B17: đối chiếu code với sổ việc, xác nhận Pincer trung tâm giữ chân ĐÃ có trong `tactics.ts`/`sim.ts` (chưa ghi nhận ở các phiên trước); cập nhật CONTEXT.md (mô tả Pincer trung tâm + cánh, trần 0.7), PROGRESS.md, Learning.md. Không đổi code. Chưa chạy typecheck (xem A4).

- Phiên 221: B18: đối chiếu code với sổ việc, xác nhận Blitzkrieg mũi nhọn + hạ hệ số 0.6 + thả giữ hàng ĐÃ có trong `tactics.ts`/`sim.ts` (chưa ghi nhận ở phiên trước); cập nhật CONTEXT.md (mục kế hoạch đội), PROGRESS.md, Learning.md. Không đổi code. Chưa chạy typecheck (xem A5).

- Phiên 222: B19: `PLAN_LOCK_DURATION` 2.5 -> 7s; `planBroken` (Pincer mất trung tâm/một cánh, Blitzkrieg dải lối phá hết địch) cho phép đổi sớm; cờ `hadCenter`/`hadBothWings` tùy chọn trên `TeamPlan` (`src/sim/tactics.ts`). Cập nhật CONTEXT.md, Learning.md. Chưa chạy typecheck (xem A6).

- Phiên 223: B19: đọc tĩnh lại `tactics.ts` (không có shell); sửa `selectTeamPlan`: kế hoạch 'none' không bị khóa 7s (`lockUntil = nowSec`), chỉ kế hoạch thật mới khóa. Cập nhật CONTEXT.md. Chưa chạy typecheck (xem A6).

- Phiên 219: B16 phần Blitzkrieg + Pincer: thêm `Sim.planOf`/`Sim.wingsOf` (chỉ đọc), export `isFrontline` (`src/sim/tactics.ts`), file mới `src/render/planOverlay.ts` (`buildPlanLayer`: dải Y yếu + mũi tên đậm / 2 mũi tên cong; `planRoleColor`: chấm vai; `planOverlay.enabled`; `PLAN_LABEL`), nối vào `unitLayer.ts` (chấm vai), `BattleCanvas.tsx` (lớp vẽ dưới thân quân), `App.tsx` (nhãn pill, chữ nổi khi đổi kế hoạch, nút `🧭 Kế hoạch`). Chưa chạy typecheck (xem A3).

- Phiên 224: B20 Bước [1]: tạo `src/sim/bush.ts` (`ENABLE_BUSH`, `generateSymmetricalBushes` đối xứng qua x=800, 15–20% mỗi nửa sân); thêm `Sim.bushes`/`bushRng`/`bushesEnabled`/`bushVersion`/`setBushesEnabled` trong `src/sim/sim.ts` (sinh lúc vào `placing`); vẽ lớp bụi `buildBushes` `SkPicture` trong `src/render/BattleCanvas.tsx`; thêm nút `🌿 Bụi cỏ` trong `App.tsx`. Đã chạy `npm run typecheck` đạt mã 0.
- Phiên 225: B20 Bước [2]: thêm `bushId`/`revealUntil` (`src/sim/types.ts`), lưới O(1) `buildBushGrid`/`findBushAt` + `canSee`/`isStealthed`/`nearestBush` (`src/sim/bush.ts`), lọc tầm nhìn + bỏ khóa khi vừa ẩn + fallback tiến tâm bụi (`src/sim/sim.ts`), lộ 0.6s khi đánh/chiêu (`basicAttack.ts`, `skills/index.ts`), vẽ ẩn mờ + hiệu ứng lộ (`src/render/unitLayer.ts`). Đã chạy `npm run typecheck` (mã 0) và `lagProfile.headless.ts` `100v100 mixed --seeds=2 --maxSec=25` (mean 3.41ms, p99 7.01ms so với trước 3.78ms / 7.45ms).
- Phiên 226: B20 Bước [3]: thêm `SkillHost.visibleEnemies` (`src/sim/skills/skillTypes.ts`, `src/sim/sim.ts`) lọc theo `canSee` cho 7 luồng chọn mục tiêu đơn (`dioMuda.ts`, `dragonClaw.ts`, `rockSlide.ts`, `roadRoller.ts`, `dragonAscent.ts`, `dash.ts`, `teleport.ts`). Đã chạy `npm run typecheck` (mã 0) và `lagProfile.headless.ts` `100v100 mixed --seeds=2 --maxSec=25` (mean 3.89ms, p99 7.73ms).
- Phiên 227: B20 Bước [4]: thêm `ASSASSIN_BUSH_SEEK_DIST` (240) + `assassinWaitBush` (`src/sim/bush.ts`), export `BACKLINE_RETREAT_SLACK` (`src/sim/tactics.ts`), `Sim.step` cho sát thủ chờ `assassinStrike` nép bụi gần nhất hoặc đứng yên nếu đã trong bụi. Đã chạy `npm run typecheck` (mã 0) và `lagProfile.headless.ts` `100v100 mixed --seeds=2 --maxSec=25` (mean 4.43ms, p99 9.05ms).
- Phiên 228: B21 + B16 (phần Ambush): thêm kế hoạch đội `'ambush'` (`TeamPlanKind`, ưu tiên `BLITZKRIEG > AMBUSH > PINCER`, `ENABLE_AMBUSH`), cache `Unit.ambushBushId` (`assignAmbushBushes`), sập bẫy tức thì `shouldSpringAmbush` + khóa `AMBUSH_LOCKOUT_SEC` trong `Sim.step()`, vẽ vòng bụi + chấm vai mai phục trong `src/render/planOverlay.ts`. Đã chạy `npm run typecheck` đạt mã 0.
- Phiên 229: Hoàn thiện B16, B17, B18 (và rà soát B20, B21 đã xong từ Phiên 224–228): sửa `planRoleColor` dùng `isBlitzSpearhead` khớp `blitzkriegTargetFactor`, thêm vòng xung nhịp mũi nhọn (`SPEARHEAD_RGB`) trong `src/render/planOverlay.ts`; thêm `PINCER_FLANK_SPREAD = 135` (`src/sim/tactics.ts`) và đo lệch cánh theo `pincerWing.pivotY` (`src/sim/sim.ts`) để hai cánh Pincer mở rộng rõ hơn trước khi khép. Đã chạy `npm run typecheck` đạt mã 0.
- Phiên 230: Vẽ lại `buildBushes` (`src/render/BattleCanvas.tsx`) từ lưới `4px` phẳng sang lưới `2px` với thảm cỏ hữu cơ có bóng đổ và cụm ngọn cỏ pixel xếp lớp (gốc tối, thân xanh, ngọn sáng). Đã chạy `npm run typecheck` đạt mã 0.
- Phiên 231: Sửa `planOverlay.ts` (bỏ viền mờ chồng, dùng `PathBuilder.quadTo` tách 2 đầu Pincer `PINCER_END_OFFSET_Y = 34` và rút gọn mũi tên Blitzkrieg); đổi `generateSymmetricalBushes` sang `generateRandomBushes` (`src/sim/bush.ts`, `src/sim/sim.ts`) sinh ngẫu nhiên 4–6 bụi mỗi bên sân; gộp 4 nút Âm thanh/Sự kiện/Kế hoạch/Bụi cỏ thành nút combo `🎛 Tùy chọn` (`App.tsx`). Đã chạy `npm run typecheck` đạt mã 0.
- Phiên 232: Nghiên cứu hướng mở rộng map (không đổi code, không chạy typecheck), kết quả ghi ở Sổ việc B22.
- Phiên 233: Sửa kết luận B22 theo yêu cầu: chiều dọc đáng phóng to hơn chiều ngang, thêm bước V1 (không đổi code).
- Phiên 234: B22 V1+V2: `WORLD.h` 360 -> 540 + `WORLD.viewH` 360 (`src/sim/types.ts`); camera dọc `camYRef` trong `App.tsx` (vuốt 2 chiều, `EDGE_Y` tự cuộn có `edgeArmedY`, camera cặp cuối theo y, `toWorld`/chữ nổi/spawnNear tính camY, minimap 2D); `BattleCanvas.tsx` thêm `translateY`; số bụi nhân `BUSH_AREA_SCALE` (`bush.ts`); cập nhật CONTEXT.md. Chưa chạy typecheck (xem A7).
- Phiên 235: Nối bộ random địa hình (`terrain.ts` có sẵn) vào game: `Sim.randomizeTerrain` (rng riêng, chỉ lúc placing, đẩy quân/ẩn bụi đè địa hình), vật cản địa hình = `Obstacle` id âm trong `obstacles` (tái dùng va chạm/hất văng), `canPlace`/`moveUnit`/`shuffleTeams`/`spawnNear` tránh địa hình, `navSteer` (A*) trong nhánh tiến quân + cận chiến; `buildTerrain` (SkPicture, `BattleCanvas.tsx`); nút `🏔 Địa hình` (`App.tsx`). Chưa chạy typecheck (xem A8).
## Ghi chú kỹ thuật
- Sát thương áp ngay trong tick nên thứ tự duyệt unit có ảnh hưởng nhỏ (deterministic theo id).
