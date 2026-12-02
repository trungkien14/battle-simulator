# PROGRESS — Battle Simulator

## QUY ƯỚC GHI (đọc trước, áp dụng mọi phiên)
1. **Việc còn dở / chưa kiểm chứng / bước tiếp theo CHỈ ghi ở MỤC 1 (Sổ việc). Không ghi ở nơi nào khác.** Nhật ký (mục 2) chỉ ghi ĐÃ LÀM, tuyệt đối không có "CÒN DỞ"/"bước tiếp theo" (đã làm trước đây gây lỗi thời).
2. Cuối phiên: (a) thêm 1-3 dòng vào Nhật ký; (b) việc mới phát sinh thêm vào Sổ việc; (c) việc xong thì chuyển sang mục 3 "Đã đóng" kèm số phiên, KHÔNG xóa lặng; (d) cập nhật dòng "Cập nhật lần cuối".
3. Phân biệt rõ CHƯA KIỂM CHỨNG (code đã viết, chưa chạy) với CHƯA LÀM.
4. Mỗi dòng Sổ việc: việc | vì sao | file/vị trí | ưu tiên.
5. Kiến trúc/quyết định thiết kế -> CONTEXT.md, không ghi ở đây.

## 1. SỔ VIỆC (NGUỒN SỰ THẬT DUY NHẤT) — cập nhật lần cuối: Phiên 212

### A. Nợ KIỂM CHỨNG (làm trước khi thêm tính năng)

### B. Tính năng/cải tiến CHƯA LÀM (chỉ làm khi bạn yêu cầu, từng cái một)
- [B7] Tối ưu cho 200-500 quân (mốc dài hạn). [THẤP]
- [B12] Thiếu hồ sơ `docs/units/black_kyurem.md`; chưa kiểm `readme.md` + `docs/passives.md` đã có Black Kyurem/passive `chilling_aura` chưa (Phiên 188 chỉ ghi 6 nhân vật). [THẤP]

### C. Quyết định hành vi đang mở (chốt khi xem trận)

### D. KHÔNG LÀM (chủ ý, chỉ làm nếu đổi hợp đồng)
- Cận chiến trong tầm không giãn: giãn xung đột luật đi thẳng tới `contact` (CONTEXT.md, chống rung ở ranh giới tầm). Muốn làm phải đổi hợp đồng (vd cho cận chiến đứng lùi trong dải [contact, reach]).
- Hậu tuyến ĐÃ trong tầm không lùi: khe `RANGED_HOLD_FRAC` 0.95 -> `OUTER_GUARD_FRAC` 0.985 quá hẹp. Muốn làm phải đổi hợp đồng (cho hậu tuyến chủ động ra ngoài tầm khi tiền tuyến chưa tới).
- Né thiên thạch ưu tiên hơn rút/nghỉ (an toàn trước).
- Không điền `danger` cho: Earthquake, Rock Slide (nổ ngay), Time Stop (đóng băng áp ngay lúc tung), Flare Blitz (lao 0.22s), Road Roller (người dùng yêu cầu Phiên 174; chỉ Dragon Ascent còn `danger`).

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

## Ghi chú kỹ thuật
- Sát thương áp ngay trong tick nên thứ tự duyệt unit có ảnh hưởng nhỏ (deterministic theo id).
