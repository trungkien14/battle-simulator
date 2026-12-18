# PROGRESS — Battle Simulator

## QUY ƯỚC GHI (đọc trước, áp dụng mọi phiên)
1. **Việc còn dở / chưa kiểm chứng / bước tiếp theo CHỈ ghi ở MỤC 1 (Sổ việc). Không ghi ở nơi nào khác.** Nhật ký (mục 2) chỉ ghi ĐÃ LÀM, tuyệt đối không có "CÒN DỞ"/"bước tiếp theo" (đã làm trước đây gây lỗi thời).
2. Cuối phiên: (a) thêm 1-3 dòng vào Nhật ký; (b) việc mới phát sinh thêm vào Sổ việc; (c) việc xong thì chuyển sang mục 3 "Đã đóng" kèm số phiên, KHÔNG xóa lặng; (d) cập nhật dòng "Cập nhật lần cuối".
3. Phân biệt rõ CHƯA KIỂM CHỨNG (code đã viết, chưa chạy) với CHƯA LÀM.
4. Mỗi dòng Sổ việc: việc | vì sao | file/vị trí | ưu tiên.
5. Kiến trúc/quyết định thiết kế -> CONTEXT.md, không ghi ở đây.

## 1. SỔ VIỆC (NGUỒN SỰ THẬT DUY NHẤT) — cập nhật lần cuối: Phiên 271

### A. Nợ KIỂM CHỨNG (làm trước khi thêm tính năng)

### B. Tính năng/cải tiến CHƯA LÀM (chỉ làm khi bạn yêu cầu, từng cái một)
- [B13] Bùng nổ `castEvents` (Dio 100v100 đỉnh 1,478 event, seed 23757): giới hạn/gộp event spam ở phía sim, không chỉ ở render. | gây áp lực bộ nhớ + duyệt mảng | `src/sim/sim.ts` (lọc `castEvents` ở đầu `step`) | TRUNG BÌNH
- [B12] Thiếu hồ sơ `docs/units/black_kyurem.md`; chưa kiểm `readme.md` + `docs/passives.md` đã có Black Kyurem/passive `chilling_aura` chưa (Phiên 188 chỉ ghi 6 nhân vật). [THẤP]
- [B23] Thế thủ + dùng địa hình (kết quả NGHIÊN CỨU Phiên 240, chưa code): HIỆN TRẠNG: địa hình chỉ là vật cản dẫn đường (`navSteer` A*), không quân/đội nào CHỌN chỗ đứng theo địa hình; mọi kế hoạch đội (blitzkrieg/ambush/pincer) đều là tấn công, giữ hàng chỉ là chờ `assassinStrike` rồi lao, pha tập hợp thả ở 85%/15s rồi cả đội tiến. ĐỀ XUẤT: thêm kế hoạch đội `'defend'` (thuần hàm, không rng, KHÔNG luật đi riêng) vào `TeamPlanKind`/`evaluatePlan`/`planBroken` trong `tactics.ts`. (1) Điểm thủ = hàm thuần `defensePoint` tìm CỔ CHAI/bến cạn từ `sim.obstacles` id âm (khe giữa 2 blob địa hình cách nhau nhỏ hơn ~2x bán kính quân, nằm nửa sân mình), dự phòng = điểm lưng dựa núi/hồ hoặc bụi; (2) tiền tuyến đứng chặn miệng cổ chai phía mình, hậu tuyến/tầm xa đứng sau bắn xuyên (đòn bay qua địa hình, sông = lợi thế tầm xa) bằng cách dùng điểm thủ làm neo thay cho tiền tuyến trong `holdBehindAnchor`/`backlineHoldDistance`; (3) ĐIỀU KIỆN vào thủ: đội YẾU hơn (tổng máu/dps <= ~0.8 địch) VÀ có điểm thủ; thoát khi địch vào tầm tiền tuyến, hoặc địch không tiến sau ~10s (chống hai bên cùng thủ đứng im tới hòa: chỉ bên yếu hơn được thủ, hòa thì không ai thủ); (4) ưu tiên kế hoạch: BLITZKRIEG > AMBUSH > DEFEND > PINCER, có công tắc `ENABLE_DEFEND`. BƯỚC NHỎ NHẤT → ĐÃ VIẾT (xem A13); [2a] XONG Phiên 270 (A47: 'defend' chỉ chọn + nhãn); CÒN LẠI: [2b] pha lùi + giữ, [2c] pha phản công (mỗi việc 1 phiên, sau khi A47 đạt). Khi xong [2b] đặt `DEFEND_OVERRIDES_PINCER = true` (`tactics.ts`) để đúng ưu tiên DEFEND > PINCER. (hàm nằm ở `defense.ts`, không phải tactics.ts để khỏi phình file 71KB). MỞ RỘNG (yêu cầu người dùng Phiên 240, chưa code): 'defend' là LÙI-GIỮ-PHẢN CÔNG ngay GIỪA TRẬN, 3 pha. (a) VÀO khi tỉ lệ sức mạnh (tổng máu x dps) <= 0.75 địch, ra khi >= 0.95 (trễ chống rung), có điểm thủ, đã qua pha tập hợp, không đang blitzkrieg/ambush. (b) LÙI: hậu tuyến/tầm xa không bị áp sát (> ~90px, như `rallyDefending`) lùi về điểm tập kết = điểm thủ dịch về phía mình ~70px (cổ chai nằm giữa ta và địch), đường vòng qua `navSteer`; quân đang bị dính thì VẪN đánh trả (không quay lưng, cùng quyết định `updateRetreat` Phiên 210) và được tiền tuyến che qua `peelTarget` sẵn có; tiền tuyến lùi cuối cùng tới miệng cổ chai rồi đứng chặn. (c) PHẢN CÔNG (chốt `assassinStrike` = true + thả giữ hàng như `blitzkriegReleasesHold`) khi: địch qua cổ chai bị tách lẻ (quanh điểm thủ số ta > số địch ~1.5x), HOẶC tỉ lệ hồi >= 0.95, HOẶC địch không tiến sau ~10s. Chỉ bên yếu được lùi (không ai yếu hơn thì không ai lùi). Chia 3 việc nhỏ: [2a] `TeamPlanKind 'defend'` + `evaluatePlan`/`planBroken` + nhãn `PLAN_LABEL` (chỉ hiện nhãn, chưa đi); [2b] pha lùi + giữ trong `Sim.step`; [2c] pha phản công. Phụ thuộc: A13 đạt. | cần mapgen/terrain: bến cạn hiện KHÔNG được xuất ra, phải suy từ khe giữa blob | `src/sim/tactics.ts`, `src/sim/terrain.ts`, `src/render/planOverlay.ts` | TRUNG BÌNH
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

- Phiên 19: Xây dựng SOP chuẩn tạo nhân vật mới.
- Phiên 21–63: Hoàn thiện kỹ năng, VFX và Character Editor; thêm Lugia, Ho-oh, Charizard, Mega Evolution; tối ưu giao tranh 9v9.
- Phiên 75–115: Thêm Rayquaza, Mega Rayquaza, Regigigas, Dio; tách module kỹ năng/VFX, xây dựng Passive, Dodge và AI sát thủ.
- Phiên 121–140: Xây dựng thiên thạch, chướng ngại vật, hệ thống Class và buff chỉ số.
- Phiên 143–198: Phát triển chiến thuật AI (chọn mục tiêu, bảo vệ, rút lui, hồi phục, né nguy hiểm, Pincer/Blitzkrieg); thêm Black Kyurem và hoàn thiện kỹ năng/VFX.
- Phiên 199–213: Thiết kế lại HUD, cân bằng sát thương, thiên thạch và hành vi AI; bỏ slow-motion cuối trận.
- Phiên 214–217: Đo hiệu năng, tối ưu VFX spam và xây dựng báo cáo lagProfile; thêm cache `peelTargetCached` (chưa kiểm chứng).
- Phiên 218–223: Thiết kế và hoàn thiện chiến thuật Pincer/Blitzkrieg, cơ chế khóa kế hoạch và chuyển đổi khi kế hoạch bị phá vỡ.
- Phiên 224–231: Hoàn thiện hệ thống bụi cỏ, ẩn nấp, phát hiện mục tiêu, AI mai phục và hiển thị chiến thuật. Đã kiểm chứng typecheck; hiệu năng 100v100 ở mức mean 4.43ms, p99 9.05ms tại phiên 227.
- Phiên 232–239: Mở rộng bản đồ theo chiều dọc, camera/minimap 2D, địa hình ngẫu nhiên, điều hướng A* và điều chỉnh pha tập hợp, thiên thạch. Một số thay đổi chưa kiểm chứng.
- Phiên 240–241: Xây dựng nền tảng chiến thuật phòng thủ và cân bằng Pincer/Blitzkrieg bằng mô phỏng A/B; đã kiểm chứng typecheck và kết quả mô phỏng.
- Phiên 242–251: Thêm Cresselia với vai trò Support/Mage, 3 kỹ năng, Passive và VFX; điều chỉnh kích thước, đòn đánh, hồi máu, khiên Safeguard và cân bằng kỹ năng.
- Phiên 252–260: Nghiên cứu mất cân bằng giao tranh 24v24+, xác định Cresselia và Dio là hai nguyên nhân snowball chính; điều chỉnh hồi máu, Safeguard, AI chọn mục tiêu, pha tập hợp và cơ chế thiên thạch.
- Phiên 261–268: Thêm bảng thống kê cuối trận, phá bụi bằng thiên thạch, hệ thống Đội trưởng/phẩm chất và AI ưu tiên Đội trưởng làm mỏ neo; một số phần chưa kiểm chứng.
- Phiên 269–271: Xây dựng nhịp trận 3 hồi và chiến thuật Thế thủ (`defend`); đã rà soát một số rủi ro nhưng còn phần chưa kiểm chứng bằng mắt và typecheck.
## Ghi chú kỹ thuật
- Sát thương áp ngay trong tick nên thứ tự duyệt unit có ảnh hưởng nhỏ (deterministic theo id).
