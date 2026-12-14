# PROGRESS — Battle Simulator

## QUY ƯỚC GHI (đọc trước, áp dụng mọi phiên)
1. **Việc còn dở / chưa kiểm chứng / bước tiếp theo CHỈ ghi ở MỤC 1 (Sổ việc). Không ghi ở nơi nào khác.** Nhật ký (mục 2) chỉ ghi ĐÃ LÀM, tuyệt đối không có "CÒN DỞ"/"bước tiếp theo" (đã làm trước đây gây lỗi thời).
2. Cuối phiên: (a) thêm 1-3 dòng vào Nhật ký; (b) việc mới phát sinh thêm vào Sổ việc; (c) việc xong thì chuyển sang mục 3 "Đã đóng" kèm số phiên, KHÔNG xóa lặng; (d) cập nhật dòng "Cập nhật lần cuối".
3. Phân biệt rõ CHƯA KIỂM CHỨNG (code đã viết, chưa chạy) với CHƯA LÀM.
4. Mỗi dòng Sổ việc: việc | vì sao | file/vị trí | ưu tiên.
5. Kiến trúc/quyết định thiết kế -> CONTEXT.md, không ghi ở đây.

## 1. SỔ VIỆC (NGUỒN SỰ THẬT DUY NHẤT) — cập nhật lần cuối: Phiên 259

### A. Nợ KIỂM CHỨNG (làm trước khi thêm tính năng)

### B. Tính năng/cải tiến CHƯA LÀM (chỉ làm khi bạn yêu cầu, từng cái một)
- [B26] Black Kyurem đánh lâu mà không dùng Fusion Bolt (người dùng báo Phiên 249, ĐÃ ĐIỀU TRA Phiên 250, CHƯA SỬA, chưa chạy thử): NGUYÊN NHÂN (đọc tĩnh): `castReadySkills` tung chiêu đầu tiên theo thứ tự khai báo có đủ mana+hết hồi+`tryCast` true. Quân spawn mana 0, hồi `manaRegen/5` ~2.9/s => ~16s mới đủ 45. Ice Beam (45 mana, tầm 150, `tryCast` gần như luôn true) luôn chạm ngưỡng trước và tự tung, mana về ~0 nên không bao giờ lên 55 cho Freeze Shock/Fusion Bolt. Khi có đủ 55 thì Freeze Shock (khai báo trước, tầm 100, hồi 8s) luôn chiếm; Fusion Bolt (tầm 110) chỉ có cơ hội khi địch gần nhất cách 100-110px. CẦN CHỐT HƯỚNG SỬA (xem các phương án trong báo cáo Phiên 250). Chưa kiểm: `performBasicAttack` có cộng mana khi đánh không (chưa đọc `basicAttack.ts`). | `src/sim/skills/fusionBolt.ts`, `src/sim/skills/index.ts`, `src/data/units.json` | TRUNG BÌNH
- [B13] Bùng nổ `castEvents` (Dio 100v100 đỉnh 1,478 event, seed 23757): giới hạn/gộp event spam ở phía sim, không chỉ ở render. | gây áp lực bộ nhớ + duyệt mảng | `src/sim/sim.ts` (lọc `castEvents` ở đầu `step`) | TRUNG BÌNH
- [B12] Thiếu hồ sơ `docs/units/black_kyurem.md`; chưa kiểm `readme.md` + `docs/passives.md` đã có Black Kyurem/passive `chilling_aura` chưa (Phiên 188 chỉ ghi 6 nhân vật). [THẤP]
- [B23] Thế thủ + dùng địa hình (kết quả NGHIÊN CỨU Phiên 240, chưa code): HIỆN TRẠNG: địa hình chỉ là vật cản dẫn đường (`navSteer` A*), không quân/đội nào CHỌN chỗ đứng theo địa hình; mọi kế hoạch đội (blitzkrieg/ambush/pincer) đều là tấn công, giữ hàng chỉ là chờ `assassinStrike` rồi lao, pha tập hợp thả ở 85%/15s rồi cả đội tiến. ĐỀ XUẤT: thêm kế hoạch đội `'defend'` (thuần hàm, không rng, KHÔNG luật đi riêng) vào `TeamPlanKind`/`evaluatePlan`/`planBroken` trong `tactics.ts`. (1) Điểm thủ = hàm thuần `defensePoint` tìm CỔ CHAI/bến cạn từ `sim.obstacles` id âm (khe giữa 2 blob địa hình cách nhau nhỏ hơn ~2x bán kính quân, nằm nửa sân mình), dự phòng = điểm lưng dựa núi/hồ hoặc bụi; (2) tiền tuyến đứng chặn miệng cổ chai phía mình, hậu tuyến/tầm xa đứng sau bắn xuyên (đòn bay qua địa hình, sông = lợi thế tầm xa) bằng cách dùng điểm thủ làm neo thay cho tiền tuyến trong `holdBehindAnchor`/`backlineHoldDistance`; (3) ĐIỀU KIỆN vào thủ: đội YẾU hơn (tổng máu/dps <= ~0.8 địch) VÀ có điểm thủ; thoát khi địch vào tầm tiền tuyến, hoặc địch không tiến sau ~10s (chống hai bên cùng thủ đứng im tới hòa: chỉ bên yếu hơn được thủ, hòa thì không ai thủ); (4) ưu tiên kế hoạch: BLITZKRIEG > AMBUSH > DEFEND > PINCER, có công tắc `ENABLE_DEFEND`. BƯỚC NHỎ NHẤT → ĐÃ VIẾT (xem A13, chưa kiểm chứng); CÒN LẠI: nối `pickDefensePoint` vào `TeamPlanKind 'defend'` sau khi A13 đạt. (hàm nằm ở `defense.ts`, không phải tactics.ts để khỏi phình file 71KB). MỞ RỘNG (yêu cầu người dùng Phiên 240, chưa code): 'defend' là LÙI-GIỮ-PHẢN CÔNG ngay GIỪA TRẬN, 3 pha. (a) VÀO khi tỉ lệ sức mạnh (tổng máu x dps) <= 0.75 địch, ra khi >= 0.95 (trễ chống rung), có điểm thủ, đã qua pha tập hợp, không đang blitzkrieg/ambush. (b) LÙI: hậu tuyến/tầm xa không bị áp sát (> ~90px, như `rallyDefending`) lùi về điểm tập kết = điểm thủ dịch về phía mình ~70px (cổ chai nằm giữa ta và địch), đường vòng qua `navSteer`; quân đang bị dính thì VẪN đánh trả (không quay lưng, cùng quyết định `updateRetreat` Phiên 210) và được tiền tuyến che qua `peelTarget` sẵn có; tiền tuyến lùi cuối cùng tới miệng cổ chai rồi đứng chặn. (c) PHẢN CÔNG (chốt `assassinStrike` = true + thả giữ hàng như `blitzkriegReleasesHold`) khi: địch qua cổ chai bị tách lẻ (quanh điểm thủ số ta > số địch ~1.5x), HOẶC tỉ lệ hồi >= 0.95, HOẶC địch không tiến sau ~10s. Chỉ bên yếu được lùi (không ai yếu hơn thì không ai lùi). Chia 3 việc nhỏ: [2a] `TeamPlanKind 'defend'` + `evaluatePlan`/`planBroken` + nhãn `PLAN_LABEL` (chỉ hiện nhãn, chưa đi); [2b] pha lùi + giữ trong `Sim.step`; [2c] pha phản công. Phụ thuộc: A13 đạt. | cần mapgen/terrain: bến cạn hiện KHÔNG được xuất ra, phải suy từ khe giữa blob | `src/sim/tactics.ts`, `src/sim/terrain.ts`, `src/render/planOverlay.ts` | TRUNG BÌNH
- [B24] Thiếu vị trí khi đội 7 tướng x3 = 21 (phân tích, chưa code): (1) HỖ TRỢ 0/21 (class `support` có nhãn nhưng chưa tướng nào; chưa ai hồi máu/buff/khiên cho đồng đội); (2) XẠ THỦ 0/21 (chưa có sát thương vật lý tầm xa bền); (3) TANKER chính chỉ Regigigas 3/21, tiền tuyến thật (`isFrontline`) = Regigigas + Black Kyurem 6/21; (4) HẬU TUYẾN thật (`isBackline`) chỉ Ho-oh 3/21 vì Lugia là `isPillarCaster`; (5) SÁT THỦ (có 'assassin') = Charizard + Rayquaza + Dio 9/21 (43%) hơi dư. Đề xuất: thêm 1 tướng Hỗ trợ trước, rồi 1 Xạ thủ; mỗi tướng mới theo SOP CONTEXT.md + khai báo `classes`. | cần quyết định thêm tướng nào | `src/data/units.json`, `src/sim/classBuffs.ts`, `src/sim/tactics.ts` | TRUNG BÌNH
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
- Phiên 236: Sửa pha tập hợp (`src/sim/sim.ts`): quân bị áp sát/dính đòn không còn lao lên và không còn bị tính "ready" (nguyên nhân thả cả đội sớm); giờ vừa lùi về bụi/điểm tập kết vừa đánh trả; `RALLY_QUORUM` 0.7 -> 0.85, `RALLY_MAX_SEC` 10 -> 15. Chưa chạy typecheck (xem A9).
- Phiên 237: `METEOR_START_SEC` 28 -> 30 (`src/sim/constants.ts`): viên thiên thạch đầu tiên sinh ở giây 30 (chạm đất ~31.3s do cảnh báo 1.3s); gốc tăng sát thương `meteorDamageFrac` dời theo. Chưa chạy typecheck/xem trận (xem A10).
- Phiên 238: Pha tập hợp không còn chia đội ra nhiều bụi cách xa nhau: `start()` lọc `rallyBushes[tm]` chỉ giữ bụi cách bụi neo (gần tâm đội nhất) <= `RALLY_CLUSTER_RADIUS` 280 (`src/sim/sim.ts`). Chưa chạy typecheck/xem trận (xem A11).
- Phiên 239: Thiên thạch: bonus rơi vào bên đông hơn tỉ lệ theo độ chênh quân `|n0-n1|/(n0+n1)` thay vì cố định 7 điểm % (`spawnMeteor` trong `src/sim/sim.ts`, `METEOR_CROWD_SIDE_BONUS` 0.07 -> 0.4 trong `src/sim/constants.ts`); vẫn 1 lần gọi rng. Chưa chạy typecheck/xem trận (xem A12).
- Phiên 240: Nghiên cứu thế thủ + dùng địa hình (kết quả ở B23); bước 1: thêm `src/sim/defense.ts` (tìm cổ chai từ `sim.terrain.blobs`) + chấm điểm thủ trong `planOverlay.ts`, chưa đổi hành vi sim. Chưa chạy typecheck (xem A13).
- Phiên 241: Đo cân bằng chiến thuật B17–B21 bằng mô phỏng headless A/B (7v7, 6v7, 14v14, 24v24 nhiều seed) và tinh chỉnh `src/sim/tactics.ts` + `src/sim/sim.ts`: siết điều kiện chọn Pincer (`PINCER_BALANCE_MAX_RATIO` 1.35 -> 1.20, thêm `PINCER_MIN_UNITS = 4`), chỉnh Blitzkrieg (`BLITZKRIEG_WEAK_RATIO` 0.75 -> 0.65, `BLITZKRIEG_SWITCH_MARGIN` 0.12 -> 0.10, `BLITZKRIEG_SCORE_MULT` 0.6 -> 0.85, `blitzkriegReleasesHold` chỉ thả giữ hàng cho mũi nhọn `isBlitzSpearhead`). Đã kiểm chứng `npm run typecheck` (mã 0) và mô phỏng A/B 24v24 (`even_far`: `forcePincer vs none` 13–5–2, `normal vs none` 10–10–0, Pincer 19%; `random`: `normal vs none` 14–6–0, Pincer 6%).
- Phiên ? (sau 241): Phân tích đội hình 7 tướng x3 = 21, thiếu Hỗ trợ/Xạ thủ/hậu tuyến thật (ghi ở B24). Không đổi code, không chạy typecheck.
- Phiên 242: Thêm nhân vật Black Cresselia (`support`+`mage`): nạp sprite PMD + portrait, cấu hình `units.json`, passive `lunar_aura` (`passives.ts`, `sim.ts`), 3 chiêu `moonlight`/`safeguard`/`psychic` + VFX + viền xanh lá (`BattleCanvas.tsx`). Đã chạy `npm run typecheck` đạt mã 0; chưa xem trận thực tế trên app (xem A14).
- Phiên 243: Đổi tên hiển thị `Black Cresselia` -> `Cresselia` (`name` trong `src/data/units.json`); giữ nguyên id `black_cresselia` (xem B25). Chưa kiểm chứng.
- Phiên 244: Đổi toàn bộ định danh/file/asset `black_cresselia` -> `cresselia` (`assets/units/cresselia/`, `cresseliaSheets.ts`, `CRESSELIA_SHEETS`, `units.json`, `sprites.ts`, `passives.ts`, `App.tsx`, comment liên quan); đóng B25. Đã chạy `npm run typecheck` đạt mã 0.
- Phiên 245: Rà yêu cầu 'ấn Ẩn vẫn xem số quân + chiến thuật': `App.tsx` đã đáp ứng sẵn (xem A15), không đổi code. Chưa chạy typecheck/xem app.
- Phiên 246: Phóng to Cresselia ngang các tướng khác: bỏ nhánh `cresselia -> 32` trong `spriteDrawSize` (`src/render/sprites.ts`, dùng cỡ chuẩn `48`) và tăng `size` `24 -> 26` (`src/data/units.json`). Đã chạy `npm run typecheck` đạt mã 0; chưa xem app (xem A14).
- Phiên 247: Đổi đánh thường của Cresselia thành bắn 1 quả cầu năng lượng màu hồng (`drawPinkOrb` trong `src/render/unitLayer.ts`) và nâng cấp VFX `src/render/vfx/psychic.tsx` (luồng sóng 3 lớp, 3 nhẫn sóng nén, xung chấn mở rộng + 8 tia phóng). Đã chạy `npm run typecheck` đạt mã 0; chưa xem app (xem A14).
- Phiên 248: Mặc định sân trống không cỏ: bỏ sinh bụi ở constructor/`restartBattle`/`clearAll` trong `src/sim/sim.ts`, cỏ chỉ sinh trong `randomizeTerrain` (cùng nút Địa hình). Chưa chạy typecheck (xem A16).
- Phiên 249: Safeguard thêm giảm 40% sát thương nhận vào (`SAFEGUARD_DAMAGE_REDUCTION` + nhánh trong `mitigate`, `src/sim/combat.ts`). Chưa chạy typecheck (xem A17). Việc Kyurem không dùng Fusion Bolt chuyển sang B26. Phiên 250: đã đọc code xác nhận khiên Safeguard hết hạn (A17) và tìm nguyên nhân Kyurem không dùng Fusion Bolt (B26), không đổi code.
- Phiên 250 (tiếp): Ice Beam của Black Kyurem `manaCost` 45 -> 50 trong `src/data/units.json` (xem A18). Chưa chạy typecheck.
- Phiên 251 (tiếp): Cresselia 3 chiêu +5 mana, +1s hồi chiêu trong `src/data/units.json` (xem A19). Chưa chạy typecheck.
- Phiên 252: Nghiên cứu mô phỏng headless 24v24+ (`lagProfile.headless.ts` + script đo cô lập trong scratch, 20 seed/kịch bản, ĐÃ KIỂM CHỨNG): bên thắng thường còn 11.5–16.9/24 quân (48–70%, 0 trận sát nút) chủ yếu do (1) Cresselia hồi máu + Safeguard khiến máu bên thắng không tụt mà tăng ngược khi dọn tàn quân (bỏ Cresselia giảm quân thừa từ 14.9–16.9 xuống 9.9–10.1); (2) định luật Lanchester + AoE/CC dày ở 24+ (đơn tướng `black_kyurem` 55%, `dio` 59% vs `hooh` 20%, `rayquaza` 23%); (3) xuất phát xa + `teamPlans` gây lệch pha giao tranh sớm (tắt `teamPlans` ở `mirror_far` giảm quân thừa từ 16.9 xuống 13.4).
- Phiên 252 (tiếp): tập hợp tối đa 2 bụi gần cả đội nhất (`sim.ts`), Moonlight 7% maxHp (`moonlight.ts`), Safeguard giảm 25% (`combat.ts`) (xem A23). Chưa chạy typecheck.
- Phiên 253: Nghiên cứu mô phỏng 24v24+ sau A23 (compile `lagProfile.headless.ts` mã 0 + chạy script scratch 20/15/12 seed, ĐÃ KIỂM CHỨNG): vẫn ít trận căng thẳng (`mirror_near_24` còn 15.2/24 = 63.2% quân, 0/18 trận <=20%, 76.9% HP; `mirror_far_terrain_24` 16.5/24 = 68.6%; `mirror_near_32` 21.9/32 = 68.5%). Hai tác nhân snowball lớn nhất là Cresselia (bỏ Cresselia giảm còn 12.5 near / 9.6 far) và Dio (`solo_dio_24` thừa 20.8/24 = 86.7%, 86.5% HP do Time Stop + Vampirism + Road Roller); bỏ cả Cresselia + Dio giảm quân thừa 24v24 xuống 7.9/24 (32.8%, 2/8 trận sát nút; bỏ thêm Lugia đạt 4/12 trận sát nút).
- Phiên 254: Thêm `antiFocusFactor` (tactics.ts) + bảng `focusCount` (sim.ts) vào điểm chọn mục tiêu `pickTarget` để chống cả đội dồn vào vài địch (xem A25). Chưa chạy typecheck/đo A/B.
- Phiên 254 (tiếp): `RALLY_QUORUM` 0.6, `RALLY_MAX_SEC` 8 (xem A26). Chưa chạy typecheck.
- Phiên 254 (tiếp 2): Moonlight hồi chiêu 11s, Safeguard 13s trong `units.json` (xem A27). Chưa chạy typecheck.
- Phiên 254 (tiếp 3): mana Moonlight 55, Safeguard 50 trong `units.json` (xem A28). Chưa chạy typecheck.
- Phiên 254 (tiếp 4): mana Psychic 50 trong `units.json` (xem A29). Chưa chạy typecheck.
- Phiên 254 (tiếp 5): vỡ khiên Safeguard theo cơ chế Protect (chiêu vỡ ngay, đánh thường/Muda 1/3) trong `combat.ts` (xem A30); lần đầu hiểu sai và đã hoàn tác. Chưa chạy typecheck.
- Phiên 255: `METEOR_CROWD_SIDE_BONUS` 0.4 -> 0.8 trong `src/sim/constants.ts` (xem A31). Chưa chạy typecheck.
- Phiên 255 (tiếp): `METEOR_CROWD_SIDE_MAX_PROB` 0.95 -> 1 (xem A31). Chưa chạy typecheck.
- Phiên 255 (tiếp 2): nhánh nhắm theo quân của `spawnMeteor` 80% -> 90% trong `src/sim/sim.ts` (xem A31). Chưa chạy typecheck.
- Phiên 255 (tiếp 3): dame thiên thạch cộng thêm theo chênh quân cho bên đông, ngoài trần `METEOR_DAMAGE` (`sim.ts` `resolveMeteorImpact`, `constants.ts`; xem A32). Chưa chạy typecheck.
- Phiên 256: cổng chênh quân cho thiên thạch (chênh < 6 không rơi trừ 1-3 vs 7-9; chênh càng nhiều càng dày/nhanh) trong `sim.ts` + `constants.ts` (xem A33). Chưa chạy typecheck.
- Phiên 257: tầm Moonlight và Safeguard của Cresselia còn 60px (3 ô) trong `src/data/units.json` (xem A34). Chưa chạy typecheck.
- Phiên 258: scale thiên thạch (dame cộng thêm, số viên/đợt, chu kỳ) chỉ áp khi chênh quân > 9: `METEOR_SCALE_MIN_GAP` (`constants.ts`), `meteorGapSeverity` + `resolveMeteorImpact` (`sim.ts`) (xem A35). Chưa chạy typecheck.
- Phiên 259: Learning.md: phân loại 66 câu hỏi vào 6 chủ đề (theo danh mục từ khóa), gộp còn 61 câu (bỏ 5 câu trùng ý). Không đổi code.
## Ghi chú kỹ thuật
- Sát thương áp ngay trong tick nên thứ tự duyệt unit có ảnh hưởng nhỏ (deterministic theo id).
