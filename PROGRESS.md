# PROGRESS — Battle Simulator

## QUY ƯỚC GHI (đọc trước, áp dụng mọi phiên)
1. **Việc còn dở / chưa kiểm chứng / bước tiếp theo CHỈ ghi ở MỤC 1 (Sổ việc). Không ghi ở nơi nào khác.** Nhật ký (mục 2) chỉ ghi ĐÃ LÀM, tuyệt đối không có "CÒN DỞ"/"bước tiếp theo" (đã làm trước đây gây lỗi thời).
2. Cuối phiên: (a) thêm 1-3 dòng vào Nhật ký; (b) việc mới phát sinh thêm vào Sổ việc; (c) việc xong thì chuyển sang mục 3 "Đã đóng" kèm số phiên, KHÔNG xóa lặng; (d) cập nhật dòng "Cập nhật lần cuối".
3. Phân biệt rõ CHƯA KIỂM CHỨNG (code đã viết, chưa chạy) với CHƯA LÀM.
4. Mỗi dòng Sổ việc: việc | vì sao | file/vị trí | ưu tiên.
5. Kiến trúc/quyết định thiết kế -> CONTEXT.md, không ghi ở đây.

## 1. SỔ VIỆC (NGUỒN SỰ THẬT DUY NHẤT) — cập nhật lần cuối: Phiên 188

### A. Nợ KIỂM CHỨNG (làm trước khi thêm tính năng)
- [A19] Phiên 187 (Lugia lai đứng trụ + kite): CHƯA chạy `npm run typecheck` (phiên này không có shell trên máy dự án) và CHƯA xem trận. Cần: (1) typecheck; (2) xem Lugia: máu cao + địch >= 0.6*reach thì đứng yên đánh; địch vào < 0.6*reach thì lùi ra rồi dừng ~0.6*reach (không rung); máu < 40% thì orbit/kite như Ho-oh; (3) Dash lùi (địch < 0.45*reach) và kite đi bộ không lùi chồng quá xa. Nếu không ưng: `PILLAR_KITE_DIST_FRAC = 0` và `PILLAR_KITE_HP_FRAC = 0` trong rangedOrbit.ts = quay về đứng trụ thuần. [CAO]


### B. Tính năng/cải tiến CHƯA LÀM (chỉ làm khi bạn yêu cầu, từng cái một)
- [B2] `danger` dạng đoạn/tia cho Aeroblast/Sacred Fire (`beam.ts`, tụ lực+bay chỉ ~0.55s/0.41s): lợi rất ít. [THẤP]
- [B3] `dangerSpreadFactor` giãn TOÀN đội 1.6x suốt thời lượng danger: Dragon Ascent 0.85s (nhỏ), Road Roller 4.6s (đã bỏ danger Phiên 174 nên chỉ còn Dragon Ascent). Hướng: SPREAD riêng cho danger, hoặc chỉ giãn quân gần vùng. [THẤP-TB]
- [B4] `retreatDir` (rút hồi phục) chưa lái né đá cứng (chỉ né mép sân khi không có đồng đội); `backlineRetreatSteer` có né đá/mép/đồng đội nhưng khác hàm: có thể hợp nhất. `separate()` vẫn có thể đẩy quân đang lùi quay lại (chủ ý, tách chồng lấn). [THẤP]
- [B5] Chiêu mới có tụ lực dài + điểm rơi biết trước thì điền `danger` (xem `dragonAscent.ts`/`roadRoller.ts`; sim giữ castEvent có `danger` đến `untilSec`). [THAM KHẢO]
- [B7] Tối ưu cho 200-500 quân (mốc dài hạn). [THẤP]

- [B8] Hành vi theo CẶP CLASS (bản kiểm kê Phiên 181 theo spec 6 cặp của người dùng; chưa làm cái nào, làm từng mục khi được yêu cầu). Hiện sim chỉ đọc class cho: buff chỉ số (class đầu 100%, class hai 50%), tiền tuyến/hậu tuyến (chỉ class CHÍNH tank/fighter không-sát-thủ = tiền tuyến, hiện chỉ Regigigas; class chính mage/marksman/support = hậu tuyến), hành vi sát thủ (có 'assassin' ở vị trí nào cũng như nhau), `targetClassFactor`. Lệch so với spec: (1) Lugia (Pháp sư+Tanker): đã làm ở Phiên 183 (xem A16; việc "Lugia làm mỏ neo cho hậu tuyến khác" đã HỦY ở Phiên 186: mỏ neo tầm 100 làm ngưỡng giữ hàng ~135px, ngoài tầm đánh của hậu tuyến); (2) Ho-oh (Pháp sư+Đấu sĩ) đã có; (3) Charizard (Đấu sĩ+Sát thủ): đã làm ở Phiên 184 (xem A17; chưa đổi: trong tầm 65 vẫn orbit/kiting như tầm xa vì attackRange >= MELEE_MAX_RANGE 40, những luật khác của cặp này chưa có spec); (4) Rayquaza (Sát thủ+Pháp sư): chưa có luật "tránh lao vào giữa tuyến đầu địch" ngoài né địch khác trên đường (55px); CHƯA đọc skills/*.ts nên chưa biết Dash/Teleport có dùng để áp sát mục tiêu máu thấp không; (5) Regigigas (Tanker+Đấu sĩ): luật "tuyến đầu địch yếu thì tiến sâu ép hàng sau" ĐÃ có (Phiên 182, kiểm chứng ở A15); các luật khác của cặp này chưa có spec nên chưa làm (6) Dio (Sát thủ+Đấu sĩ)

### C. Quyết định hành vi đang mở (chốt khi xem trận)
- [C1] Quân cuối cùng (không đồng đội) máu <30% hiện CHẠY khỏi địch (Phiên 161, tối đa 4s, 10s nếu bị đuổi, rồi khóa 6s) thay vì đánh đến cùng; có thể kéo dài trận. Giữ hay hoàn nguyên (`retreatShouldStart` về `retreatAnchor(...) !== null`)?
- [C2] Nghỉ sau khi nép (8s) đủ dài chưa: không có hồi máu thụ động thì nghỉ xong vẫn <50% rồi quay lại đánh. Giữ hay tăng?
- [C3] Ho-oh: Brave Bird (`braveBird.ts`) lao vào địch GẦN NHẤT toàn sân, không có điều kiện tầm/máu (`castReadySkills` cũng không chặn) nên mỗi lần tung kéo Ho-oh ra khỏi vạch orbit/kiting 0.95*reach vào sát địch (~15px), sau đó lùi 0.9*moveSpeed (~4s) hoặc Dash lùi. Giữ (chủ ý lao vào) hay thêm điều kiện (vd chỉ khi địch trong tầm Brave Bird 90)? Lugia KHÔNG orbit/kite (chủ ý Phiên 183), chỉ Dash lùi khi địch < 45% tầm hoặc máu < 40%.

### D. KHÔNG LÀM (chủ ý, chỉ làm nếu đổi hợp đồng)
- Cận chiến trong tầm không giãn: giãn xung đột luật đi thẳng tới `contact` (CONTEXT.md, chống rung ở ranh giới tầm). Muốn làm phải đổi hợp đồng (vd cho cận chiến đứng lùi trong dải [contact, reach]).
- Hậu tuyến ĐÃ trong tầm không lùi: khe `RANGED_HOLD_FRAC` 0.95 -> `OUTER_GUARD_FRAC` 0.985 quá hẹp. Muốn làm phải đổi hợp đồng (cho hậu tuyến chủ động ra ngoài tầm khi tiền tuyến chưa tới).
- Né thiên thạch ưu tiên hơn rút/nghỉ (an toàn trước).
- Không điền `danger` cho: Earthquake, Rock Slide (nổ ngay), Time Stop (đóng băng áp ngay lúc tung), Flare Blitz (lao 0.22s), Road Roller (người dùng yêu cầu Phiên 174; chỉ Dragon Ascent còn `danger`).

## 2. NHẬT KÝ PHIÊN (chỉ ghi ĐÃ LÀM; chi tiết cơ chế nằm trong CONTEXT.md)

- Phiên 15: Hoàn thiện UI Ngân sách điểm (Point Budget) và hiệu ứng Hit Flash.
- Phiên 19: Tổng hợp quy trình chuẩn (SOP) tạo nhân vật mới vào CONTEXT.md.
- Phiên 20: Sửa lỗi hiển thị tia đánh tầm xa của Lugia.
- Phiên 21: Nâng cấp hoạt ảnh Aeroblast và bỏ giới hạn điểm triệu hồi.
- Phiên 22: Thiết kế Aeroblast và Whirlwind cho Lugia bằng asset PMD chính thức.
- Phiên 23: Tinh chỉnh hoạt ảnh Aeroblast và sửa lỗi khối xanh ở đòn đánh thường.
- Phiên 24: Hoàn thiện Aeroblast với tia Beam, sát thương AoE và hiệu ứng khói xanh.
- Phiên 25: Hoàn thiện cơ chế AoE kép Aeroblast, nhạc nền và tối ưu hiệu năng.
- Phiên 26: Thêm hoạt ảnh Hurt và tăng âm lượng đòn đánh thường.
- Phiên 27: Chuyển Hit Flash thành hiệu ứng nhuộm đỏ nhân vật.
- Phiên 28: Ghi lại quy trình áp dụng hoạt ảnh Hurt vào CONTEXT.md.
- Phiên 34: Thêm nhân vật Ho-oh.
- Phiên 35: Cân bằng sát thương Ho-oh và Lugia, thêm SFX Sacred Fire.
- Phiên 36: Thiết kế SFX Brave Bird và nâng cấp hệ thống giới hạn âm thanh.
- Phiên 37: Đổi đòn đánh thường Ho-oh thành đốm lửa cam.
- Phiên 38: Hoàn thiện Brave Bird và Sacred Fire.
- Phiên 39: Hoàn thiện Character Editor với 19 chỉ số và nâng cấp hệ thống nút điều khiển trận đấu.
- Phiên 40: Thêm Charizard và hệ thống Mega Charizard X với 4 kỹ năng.
- Phiên 41: Thêm SFX cho Mega Evolution và Dragon Claw.
- Phiên 42: Sửa hoạt ảnh Hurt của Charizard và Mega Charizard.
- Phiên 43: Nâng cấp cơ chế Mega Evolution thành trạng thái gồng năng lượng.
- Phiên 44: Nâng cấp VFX Dragon Claw.
- Phiên 45: Nâng cấp VFX Flare Blitz.
- Phiên 46: Hoàn thiện cơ chế đơn mục tiêu cho Flare Blitz và Dragon Claw.
- Phiên 47: Nâng cấp VFX Mega Evolution và Dragon Claw theo video mẫu.
- Phiên 48: Sửa lỗi Flare Blitz chỉ sử dụng khi kẻ địch ở quá gần.
- Phiên 49: Điều chỉnh Charizard chỉ sử dụng Dragon Dance và Protect.
- Phiên 63: Tối ưu hiệu năng khi giao tranh 9 vs 9.
- Phiên 75: Thêm Rayquaza và Mega Rayquaza.
- Phiên 90: Thêm Regigigas.
- Phiên 97: Tách hệ thống kỹ năng từ sim.ts thành các module riêng.
- Phiên 99: Tách xử lý đòn đánh thường khỏi sim.ts.
- Phiên 100: Tách toàn bộ VFX kỹ năng khỏi BattleCanvas.tsx thành các module riêng.
- Phiên 101: Xây dựng 5 nội tại (Passive) cho các nhân vật; tăng sát thương Aeroblast theo máu đã mất của Lugia; giảm mana Aeroblast.
- Phiên 102: Tối ưu hiệu năng hiển thị chữ tên kỹ năng khi giao tranh đông quân.
- Phiên 103: Nâng cấp toàn diện VFX Aeroblast của Lugia theo hoạt ảnh 3D anime.
- Phiên 104: Thêm Dio (sát thủ), The World, Time Stop, Muda, Road Roller; tái tạo sprite Dio theo PMD; tinh chỉnh kích thước, mana, SFX, avatar, di chuyển cận chiến (các bản 104a-104u).
- Phiên 105: Thêm Passive Vampirism hồi máu cho Dio.
- Phiên 106: Xây dựng cơ chế sát thủ đi vòng, bọc sườn và bắt lẻ mục tiêu cho Dio.
- Phiên 107: Mở rộng hành vi sát thủ cho Rayquaza và Charizard.
- Phiên 108: Giảm tốc độ di chuyển Dio.
- Phiên 109: Thêm kỹ năng Teleport cho Dio.
- Phiên 110: Bổ sung cơ chế giảm sát thương cho Dio khi dùng Road Roller.
- Phiên 111: Giảm âm lượng Road Roller.
- Phiên 112: Thêm chỉ số Dodge và cơ chế né đòn cho tất cả nhân vật.
- Phiên 113: Rà soát cơ chế né đòn và mức độ sử dụng các chỉ số nhân vật.
- Phiên 114: Thêm khả năng né đòn cho các kỹ năng.
- Phiên 115: Hoàn thiện hệ thống né đòn với chữ thông báo, VFX và cơ chế replay.
- Phiên 116: Loại bỏ hiệu ứng chớp trắng gây gián đoạn VFX Time Stop.
- Phiên 117: Giảm tốc độ di chuyển Dio.
- Phiên 118: Tăng tỷ lệ né đòn cho tất cả nhân vật.
- Phiên 119: Loại bỏ tiếng WRYYY khỏi âm thanh Road Roller.
- Phiên 120: Giảm thời gian đóng băng của Time Stop và Road Roller.
- Phiên 121: Thêm chức năng Xáo trộn vị trí quân theo từng đội.
- Phiên 122: Tối ưu hiệu năng BattleCanvas khi giao tranh đông quân; 122b: tải trước sprite (`prewarmSprites`, gọi ở `onDragEnd` App.tsx).
- Phiên 123: Tiếp tục tối ưu hiển thị tia laser và hiệu ứng đốm lửa.
- Phiên 124/126/127: Giảm âm lượng Road Roller.
- Phiên 125: Điều chỉnh Passive Multiscale của Lugia.
- Phiên 128: Giảm ATK của Dio.
- Phiên 129: Điều chỉnh Passive Vampirism để bù lượng hồi máu sau khi giảm ATK Dio.
- Phiên 130: Nâng cấp cơ chế di chuyển Orbit cho các nhân vật đánh tầm xa.
- Phiên 131: Điều chỉnh tốc độ di chuyển theo nhóm tầm đánh, giữ nguyên tỷ lệ né.
- Phiên 132: Sửa lỗi Chơi lại không khôi phục đầy đủ quân đã chết.
- Phiên 133: Điều chỉnh sát thương, bán kính, thời gian cảnh báo và chu kỳ xuất hiện thiên thạch.
- Phiên 134: Thu nhỏ vùng ảnh hưởng của thiên thạch.
- Phiên 135: Sửa lỗi Text nodes are not supported yet trong Skia.
- Phiên 136: Thiên thạch không thể giết quân và ưu tiên đội đang dẫn trước (nay chỉ đúng với quân >= 50 máu, xem 142).
- Phiên 137: Tăng kích thước tảng đá và sát thương va chạm.
- Phiên 138: Tăng mức ưu tiên chọn quân của đội đang dẫn đầu làm tâm thiên thạch.
- Phiên 139: Thêm `classes` (1-2 class) cho 6 nhân vật + `UnitClass`/`CLASS_INFO`; gộp `ASSASSIN_DEFS` vào class (`isAssassin` đọc `classes`).
- Phiên 140: Buff chỉ số theo class (`classBuffs.ts`, `CLASS_BUFFS`, gọi trong `Sim.place()`).
- Phiên 141: Thiên thạch rơi dày dần theo thời gian trận (`meteorIntervalScale`, constants.ts).
- Phiên 142: Thiên thạch giết được quân dưới `METEOR_MIN_HP` (50) máu, vẫn qua `mitigate`.
- Phiên 143: Chiến thuật #2 ưu tiên mục tiêu theo class (`tactics.ts` `targetClassFactor`).
- Phiên 144: Chiến thuật #3 tiền tuyến/hậu tuyến (`backlineHoldDistance`).
- Phiên 145: Chiến thuật #4 che chắn/peel (`peelTarget`, `peelRetreatDir`).
- Phiên 146: Chiến thuật #5 sát thủ chờ đúng lúc (`assassinStrikeSignal`, `assassinHoldDistance`).
- Phiên 147: Chiến thuật #6 rút lui hồi phục (`retreat*`, `Sim.updateRetreat`).
- Phiên 148: Chiến thuật #7 giãn đội hình khi thiên thạch sắp rơi (`meteorSpreadFactor`, `allySpreadPush`).
- Phiên 149: Hậu tuyến đặt lố phía trước tiền tuyến tự lùi (`backlineRetreatDistance`).
- Phiên 150: Peel áp cả khi ngoài tầm đánh + chặn bước rút vào vùng thiên thạch (`entersMeteorZone`).
- Phiên 151: Trạng thái NGHỈ sau khi rút (`retreatSettled`, `RETREAT_REST_SEC`).
- Phiên 152: Ramp-out cho `meteorSpreadFactor` sau khi thiên thạch chạm đất.
- Phiên 153: `backlineRetreatSteer` lái hướng lùi né mép sân/đá cứng.
- Phiên 154: Không đổi code; kiểm chứng bằng sim headless: peel và hold không xung đột trong hình học thông thường.
- Phiên 155: Quân đã nép sẵn từ đầu vẫn vào nghỉ.
- Phiên 156: Quét lưới luật giãn theo `span` (hằng `MAX_UNIT_SIZE`) thay cho cố định 3x3.
- Phiên 157: Lùi hậu tuyến né đồng đội đứng sau + không lùi vào vùng thiên thạch.
- Phiên 158: Thêm `SkillCastEvent.danger` + `entersDangerZone`; điền danger cho Dragon Ascent.
- Phiên 159: Bị địch đuổi liên tục thì rút tối đa 10s (`retreatChased`, `RETREAT_CHASE_MAX_SEC`).
- Phiên 160: `dangerSpreadFactor`: giãn đội bị chiêu có `danger` nhắm.
- Phiên 161: Quân không có đồng đội vẫn rút khỏi địch khi máu thấp.
- Phiên 162: Điền `danger` cho Road Roller; sim giữ castEvent có `danger` đến `untilSec`.
- Phiên 163: `retreatDir` khi không có đồng đội né mép sân.
- Phiên 164: Không đổi code; chốt sổ việc.
- Phiên 166: SFX chiêu: `takeNewCastEvents` + `WeakSet` thay cho so độ dài mảng (không còn bỏ sót tiếng chiêu mới). Quy ước: SFX chiêu mới PHẢI lấy sự kiện qua hàm này.
- Phiên 167: Không đổi code; soi tay A1/A5 (kết quả đã gộp vào A1).
- Phiên 168: `MAX_HEAVY_CASTS` 10 -> 6 (`castLifetime.ts`). Dọn lại PROGRESS.md: gom việc còn dở về một mục.
- Phiên 169: Không đổi code; soi tay phần A1 (kết quả ở A1). Không chạy được typecheck vì không có shell.
- Phiên 170: Không đổi code; soi tay tiếp A1 (BattleCanvas/unitLayer/skiaDraw/vfx chính, kết quả ở A1). Vẫn không có shell nên chưa chạy typecheck.
- Phiên 171: Không đổi code; soi tay nốt skills/*.ts + vfx/*.tsx còn lại (kết quả ở A1). Phiên này chỉ có công cụ đọc/ghi file, không có shell nên chưa chạy typecheck.
- Phiên 172: B1 — quân đứng trong vùng `danger` của chiêu địch (Dragon Ascent, Road Roller) tự chạy ra (`dangerAvoidDir`, tactics.ts + khối mới trong `Sim.step`), và không bước vào vùng ở nhánh tiến quân/tầm xa (`entersDangerZone`). Code đã ghi nhưng KHÔNG chạy được (không có shell): chi tiết kiểm chứng ở A7.
- Phiên 174: Bỏ `danger` khỏi castEvent của Road Roller (`skills/roadRoller.ts`, `tryCast`): địch không còn chạy ra/giãn đội vì Road Roller. Sửa 1 trường object, chưa typecheck (không có shell); xóa trường tùy chọn nên rủi ro kiểu rất thấp.
- Phiên 177: Tanker (class chính 'tank', hiện Regigigas) không còn rút lui hay nghỉ khi máu yếu (`Sim.updateRetreat` trả null đầu hàm với `classes[0] === 'tank'`); sát thủ Dio và tầm xa vẫn rút + nghỉ. Chi tiết kiểm chứng ở A10.
- Phiên 176: Hậu tuyến (xạ thủ/pháp sư) hết đứng chờ vô hạn: thả giữ hàng sau tiền tuyến khi tín hiệu `assassinStrike` của đội chốt true (tactics.ts `backlineHoldDistance`/`backlineRetreatDistance` + sim.ts). Chi tiết kiểm chứng ở A9.
- Phiên 175: Sát thương thiên thạch tăng tuyến tính theo thời gian trận từ 20% lên 45% maxHp (`meteorDamageFrac` trong sim.ts + `METEOR_DAMAGE_FRAC`/`METEOR_DAMAGE_FRAC_MAX` trong constants.ts; trần `METEOR_DAMAGE` 200 cố định; đạt max sau `METEOR_RAMP_SECONDS` 60s). Đã sửa 2 lần theo yêu cầu (từng 7.5%->25%, 25%->40% trần 304, 40%->45%, trần 190->200). Chưa kiểm chứng: xem A8.
- Phiên 173: B1 — soi code Phiên 172 phát hiện 2 nhánh di chuyển chủ động chưa kiểm `entersDangerZone` (rút lui hồi phục `rdir`, cận chiến trong tầm) và vá trong sim.ts. Vẫn không có shell: CHƯA typecheck, CHƯA xem trận (xem A7).

- Phiên 178: Sát thủ xếp đầu hàng hết đứng im, xạ thủ đặt giữa sân hết bị lùi: `holdBehindAnchor` (tactics.ts) trả null khi quân đã đứng ngang/trước tiền tuyến. CONTEXT.md mục Hàng tiền tuyến/hậu tuyến đã cập nhật. Kiểm chứng: A11.

- Phiên 179: Sau 2 phút mỗi lần thiên thạch rơi là 2 viên cùng lúc (`METEOR_DOUBLE_AFTER_SEC`, sim.ts `step`/`spawnMeteor`). Kiểm chứng: A12.

- Phiên 180: Sát thủ xếp đầu hàng lùi về tập hợp sau tiền tuyến thay vì lao vào ngay (`assassinRetreatDistance`, `holdBehindAnchor(freeIfAhead)`); xạ thủ giữa sân vẫn tự do. CONTEXT.md đã cập nhật. Kiểm chứng: A13.

- Phiên 181: Không đổi code; đối chiếu spec hành vi 6 cặp class của người dùng với code hiện tại (kết quả ở B8). Gộp việc xem trận nợ của Phiên 178-179 vào A14.

- Phiên 182: Di chuyển combo Tanker+Đấu sĩ (Regigigas) = chế độ "ép hàng sau" (dive): khi tuyến đầu địch yếu (không còn tiền tuyến sống hoặc mọi tiền tuyến máu < 40%) thì đổi điểm chọn mục tiêu (hậu tuyến x0.5, tiền tuyến x1.5) và nới vùng quét tới 420px; đường đi vẫn là luật cận chiến sẵn có. Code đã nằm trong tactics.ts + `Sim.pickTarget` từ trước nhưng chưa được ghi sổ; phiên này soi tay + ghi CONTEXT/PROGRESS, không sửa code. Kiểm chứng: A15.

- Phiên 183: Di chuyển combo Pháp sư+Tanker (Lugia) = "đứng trụ tung chiêu": không còn là hậu tuyến, trong tầm đánh thì đứng yên (không orbit/kiting), không rút lui hồi phục (`isPillarCaster`, tactics.ts + 2 điểm trong sim.ts). CONTEXT.md đã cập nhật. Kiểm chứng: A16.

- Phiên 185: Sửa lỗi trùng key React `cast-txt--1-meteor_impact-<time>`: từ Phiên 179 hai thiên thạch chạm đất cùng tick tạo 2 castEvent giống hệt casterId/skillId/time; App.tsx đổi key chữ nổi sang số thứ tự duy nhất theo từng sự kiện (WeakMap). Kiểm chứng: A18.
- Phiên 184: Di chuyển combo Đấu sĩ+Sát thủ (Charizard): đứng ngang tiền tuyến (không nấp sau như sát thủ thuần) và chấm mục tiêu theo HÀNG địch (giữa ưu tiên, sau cùng né nhẹ, không với tới hàng giữa thì đánh đấu sĩ) bằng cách đổi tham số luật sát thủ có sẵn (tactics.ts + `Sim.pickTarget`). CONTEXT.md đã cập nhật. Kiểm chứng: A17.

- Phiên 186: Không đổi code; giải thích cho người dùng ý nghĩa dòng B8(1) "Lugia chưa làm mỏ neo cho hậu tuyến khác" (đã có quyết định trong CONTEXT.md mục "Pháp sư + Tanker": Lugia đứng trụ nhưng `isFrontline` vẫn chỉ nhìn class chính tank/fighter nên không được tính làm mỏ neo). Tạo Learning.md.

- Phiên 187: Lugia "lai" đứng trụ + kite: mặc định đứng yên đánh, chỉ chạy `rangedMove` khi địch < 0.6*reach hoặc máu < 40% (`pillarShouldKite` + 2 hằng số `PILLAR_KITE_*` trong rangedOrbit.ts, sửa điều kiện nhánh tầm xa trong sim.ts, cập nhật CONTEXT.md + comment tactics.ts). ĐÃ KIỂM CHỨNG: chạy thử số học bằng bản sao logic `rangedMove` ngoài dự án (máu cao, địch ở 40: lùi tới 76 rồi dừng, không rung; địch ở 100: đứng yên; máu 30%: giữ ~119.7 = 0.95*reach). CHƯA KIỂM CHỨNG: typecheck, xem trận thật (A19). Không có script SQL.

- Phiên 188: Cập nhật lại readme.md cho khớp CONTEXT.md/PROGRESS.md (6 nhân vật + bảng class, 20 chỉ số, chiến thuật AI, thiên thạch/chướng ngại, trình diễn căng thẳng, nút điều khiển, trỏ tới CONTEXT/PROGRESS/Learning/docs/units). Chỉ sửa tài liệu, không đổi code. Không có việc dở mới; không có script SQL.

- Phiên 188b: Đối chiếu và viết lại `docs/passives.md` (từ "đề xuất chưa code" thành mô tả bản đã code, 6 passive) và 4 hồ sơ `docs/units/{lugia,hooh,charizard,regigigas}.md` theo units.json + skills/*.ts + passives.ts + classBuffs.ts. Sửa lệch chính: Lugia tầm 100 + Dash; Mega ngưỡng 65% và gồng miễn 100% sát thương; Protect là khiên 3 điểm; Regigigas bỏ Earthquake, thêm Recover; 19 -> 20 chỉ số + cột sau buff class. Chỉ sửa tài liệu, không đổi code. Việc mới: B9 (thiếu hồ sơ Rayquaza, Dio). Không có script SQL.

- Phiên 188c: Tạo `docs/units/rayquaza.md` và `docs/units/dio.md` (đóng B9, nay đủ hồ sơ cho cả 6 nhân vật) theo units.json + skills/*.ts + dioMuda.ts + passives.ts + classBuffs.ts. Phát hiện: Muda của Dio là đòn đánh thường (`dioMuda.ts`), không phải chiêu trong units.json; đã sửa readme.md và docs/passives.md cho đúng. Chỉ sửa tài liệu, không đổi code. Không có script SQL.

## Ghi chú kỹ thuật
- Sát thương áp ngay trong tick nên thứ tự duyệt unit có ảnh hưởng nhỏ (deterministic theo id).
