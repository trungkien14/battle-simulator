# PROGRESS — Battle Simulator

## QUY ƯỚC GHI (đọc trước, áp dụng mọi phiên)
1. **Việc còn dở / chưa kiểm chứng / bước tiếp theo CHỈ ghi ở MỤC 1 (Sổ việc). Không ghi ở nơi nào khác.** Nhật ký (mục 2) chỉ ghi ĐÃ LÀM, tuyệt đối không có "CÒN DỞ"/"bước tiếp theo" (đã làm trước đây gây lỗi thời).
2. Cuối phiên: (a) thêm 1-3 dòng vào Nhật ký; (b) việc mới phát sinh thêm vào Sổ việc; (c) việc xong thì chuyển sang mục 3 "Đã đóng" kèm số phiên, KHÔNG xóa lặng; (d) cập nhật dòng "Cập nhật lần cuối".
3. Phân biệt rõ CHƯA KIỂM CHỨNG (code đã viết, chưa chạy) với CHƯA LÀM.
4. Mỗi dòng Sổ việc: việc | vì sao | file/vị trí | ưu tiên.
5. Kiến trúc/quyết định thiết kế -> CONTEXT.md, không ghi ở đây.

## 1. SỔ VIỆC (NGUỒN SỰ THẬT DUY NHẤT) — cập nhật lần cuối: Phiên 291

### A. Nợ KIỂM CHỨNG (làm trước khi thêm tính năng)
- [A60] CHƯA KIỂM CHỨNG: Sacred Sword (Keldeo) thời gian tác dụng 6.5s -> 6s (`SACRED_SWORD_DURATION`; hồi chiêu 9.5s không đổi). Đã đọc lại file; CHƯA rà nơi khác có thể hardcode 6.5 (VFX trong `BattleCanvas.tsx`, docs `keldeo.md`). Cần: `npm run typecheck` + xem 1 trận có Keldeo (VFX sừng kiếm tắt đúng lúc hết buff, không nháy lệch). | rủi ro thấp (chỉ số liệu) | `src/sim/skills/sacredSword.ts` | THẤP
- [A59] CHƯA KIỂM CHỨNG: `METEOR_CROWD_SIDE_BONUS` 1.2 -> 1.4 (thiên thạch dễ rơi vào bên đông hơn khi chênh quân; chỉ đổi hằng số, không đổi số lần gọi rng). Lưu ý: ca chênh lớn (3v1, 5v2) đã gần/chạm trần xác suất 1 nên gần như không đổi; tác dụng rõ ở chênh vừa (10v8: +11 -> +13 điểm %). Cần: `npm run typecheck` + xem trận chênh vừa. | rủi ro thấp | `src/sim/constants.ts` | THẤP
- [A58] CHƯA KIỂM CHỨNG: cổng chênh quân thêm ngoại lệ TỈ LỆ (3v1, 4v2, 5v2, 6v3 vẫn rơi thiên thạch để bên yếu có cửa lật kèo): bên đông >= `METEOR_GAP_RATIO_MIN` (2) x bên ít VÀ chênh >= `METEOR_GAP_RATIO_MIN_DIFF` (2), bên ít >= 1. Đã đọc lại call site trong `step()` (chênh nhỏ -> severity 0, rơi mức gốc; thiên thạch vẫn nhắm bên đông qua `METEOR_CROWD_SIDE_BONUS`, dame cộng thêm tối đa +12.5% maxHp ở 3v1). Cần: `npm run typecheck` + xem trận 3v1/5v2 (thiên thạch rơi vào bên đông, bên ít có cơ hội lật). Chưa chạy. Nếu quá mạnh: tăng RATIO_MIN lên 2.5/3 hoặc giảm dame bonus. | rủi ro thấp (chỉ số liệu, đổi chuỗi rng ở trận chênh nhỏ) | `src/sim/sim.ts` (`isMeteorAllowedByArmyGap`), `src/sim/constants.ts` | THẤP
- [A57] CHƯA KIỂM CHỨNG: hố thiên thạch làm chậm mạnh hơn: `SLOW_ZONE_SLOW` 0.5 -> 0.65 (quân trong hố còn 35% tốc chạy; không đổi rng/bán kính/tuổi thọ). Cần: `npm run typecheck` + xem 1 trận có thiên thạch (quân trong hố bò rõ hơn, không kẹt/rung ở biên hố). Chưa đọc lại nơi dùng `slowZoneMult` trong `sim.ts` (chỉ sửa hằng số). Muốn chậm hơn nữa: tăng `SLOW_ZONE_LIFE`/`SLOW_ZONE_RADIUS_FRAC`. | rủi ro thấp (chỉ số liệu) | `src/sim/slowZone.ts` | THẤP
- [A56] CHƯA KIỂM CHỨNG: `METEOR_CROWD_SIDE_BONUS` 0.8 -> 1.2 (thiên thạch dễ rơi vào bên đông hơn khi chênh quân; đã đọc `spawnMeteor` trong sim.ts: pNew = pBig + BONUS x |n0-n1|/(n0+n1), trần MAX_PROB 1, chỉ áp nhánh nhắm theo quân 90%; số lần gọi rng không đổi). Cần: `npm run typecheck` + xem 1 trận chênh quân (vd 20v10: bên đông bị rơi trúng rõ hơn). Lưu ý cổng chênh quân (METEOR_GAP_MIN) vẫn quyết định có rơi hay không. | rủi ro thấp (chỉ số liệu; đổi chuỗi rng nên replay cũ lệch) | `src/sim/constants.ts` | THẤP
- [A55] CHƯA KIỂM CHỨNG: chấm điểm theo vai trò (`SCORE_WEIGHTS_BY_CLASS` theo class CHÍNH: xạ thủ .8/.1/.1, sát thủ .75/.15/.1, pháp sư .7/.1/.2, đấu sĩ .55/.35/.1, tanker .25/.65/.1, hỗ trợ .15/.2/.65; thứ tự dealt/taken/healed). Cần: `npm run typecheck` (đặc biệt `u.classes?.[0]` cùng kiểu `UnitClass`) + xem bảng điểm 1 trận có Regigigas/Cresselia. Phiên 280: ĐÃ trộn class phụ (chính 2/3 + phụ 1/3, `SCORE_SECONDARY_CLASS_MULT` 0.5; vd Lugia mage+tank = dealt .55/taken .28/healed .13, Cresselia support+mage = dealt .33/taken .17/healed .50). | rủi ro thấp (thuần hiển thị) | `src/sim/battleStats.ts` | THẤP
- [A54] CHƯA KIỂM CHỨNG: `METEOR_GAP_INTERVAL_MIN_SCALE` 0.35 -> 0.3 (thiên thạch rơi nhanh hơn khi chênh quân lớn). Lưu ý: sàn `METEOR_GAP_INTERVAL_FLOOR` 2.2s vẫn chặn, nên hiệu quả rõ nhất đầu/giữa trận (~27-60s), cuối trận chênh tối đa gần như không đổi; muốn nhanh hơn nữa phải hạ sàn (đã nâng 1.2->2.2 cố ý vì Di sản). Cần: `npm run typecheck` + xem trận chênh lớn. | rủi ro thấp | `src/sim/constants.ts` | THẤP
- [A53] CHƯA KIỂM CHỨNG: `METEOR_CROWD_DAMAGE_BONUS` 0.2 -> 0.25 (dame thiên thạch cộng thêm cho bên đông, tối đa +25% maxHp). Cần: `npm run typecheck` + xem 1 trận chênh quân lớn (vd 20v8) xem bên đông có chết quá nhanh không. Chưa đọc lại chỗ dùng hằng số trong `sim.ts` (`resolveMeteorImpact`), chỉ dựa mô tả trong comment. | rủi ro thấp (chỉ số liệu) | `src/sim/constants.ts` | THẤP
- [A52] CHƯA KIỂM CHỨNG: Cresselia `attackRange` 110 -> 93.5 (-15%). Cần: `npm run typecheck` + xem 1 trận có Cresselia (93.5 vẫn >= MELEE_MAX_RANGE 55 nên vẫn orbit/kiting tầm xa; Psychic range 165 không đổi). | rủi ro thấp (chỉ số liệu) | `src/data/units.json` | THẤP
- [A51] CHƯA KIỂM CHỨNG: siết điểm (Phiên 275) = đổi hằng số `SCORE_*` trong `battleStats.ts` (CURVE 1.5->2, W_DEALT 0.6, W_TAKEN 0.15, ALIVE_BONUS 1.5; trần 20 giữ). Cần: typecheck + xem bảng điểm 1 trận thật (MVP còn hợp lý, điểm quân thường thấp hơn trước). Lệnh: `npm run typecheck`. | rủi ro thấp (thuần hiển thị) | `src/sim/battleStats.ts` | THẤP

### B. Tính năng/cải tiến CHƯA LÀM (chỉ làm khi bạn yêu cầu, từng cái một)
- [B28] Keldeo (Xạ thủ + Đấu sĩ): CODE ĐÃ CÓ (units.json, 3 module chiêu, passive, sprite `keldeoSheets.ts`/`keldeoHorn.ts`); ghi chú "CHƯA LÀM code" cũ đã lỗi thời (Phiên 288). Hồ sơ `docs/units/keldeo.md` viết Phiên 288 (bản nháp Phiên 281 KHÔNG có trên đĩa). Còn lại: mục 7 hồ sơ nêu 4 chỗ chưa đối chiếu (buff 30%/tốc đánh áp vào đòn thường, Justice Heart với đòn thường, key hoạt ảnh, VFX hardcode 6.5s). | chỉ tài liệu | `docs/units/keldeo.md` | THẤP
- [B13] Bùng nổ `castEvents` (Dio 100v100 đỉnh 1,478 event, seed 23757): giới hạn/gộp event spam ở phía sim, không chỉ ở render. | gây áp lực bộ nhớ + duyệt mảng | `src/sim/sim.ts` (lọc `castEvents` ở đầu `step`) | TRUNG BÌNH
- [B12] CÒN DỞ (thu hẹp, Phiên 291): hồ sơ black_kyurem (mục 8) và nơi áp `computeAuraSlow` ĐÃ đối chiếu code. Chỉ còn các chỗ "chưa đối chiếu" cuối `docs/units/cresselia.md` (mục 7) và `docs/units/keldeo.md` (mục 7; trùng B28). | chỉ tài liệu | `docs/units/` | THẤP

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
- Phiên 272: Sửa nút 👁 hiện trễ ~1s khi ẩn HUD lúc trận kết thúc: nguyên nhân là mount `BattleStatsPanel` nặng cùng lúc bỏ ẩn; nay panel mount sẵn lúc ended và ẩn bằng `display:none` (A48).
- Phiên 273: Thêm chấm điểm + MVP mỗi đội vào `summarizeTeam`, bảng thống kê sắp theo điểm và hiện top 10/đội (A49).
- Phiên 274: Làm rõ icon dame/tank/hồi máu trong bảng thống kê (ô màu + chữ to hơn) và nới chiều cao bảng (A50).
- Phiên 275: Siết chấm điểm (trần vẫn 20): mũ đường cong 2, trọng số dealt 0.6/taken 0.15, thưởng sống sót 1.5 (A51).
- Phiên 276: Giảm tầm đánh thường Cresselia 110 -> 93.5 (-15%) trong `units.json` (A52).
- Phiên 277: Tăng dame thiên thạch theo chênh quân: `METEOR_CROWD_DAMAGE_BONUS` 0.2 -> 0.25 (A53); thiên thạch rơi nhanh hơn khi chênh: `METEOR_GAP_INTERVAL_MIN_SCALE` 0.35 -> 0.3 (A54), cả hai trong `constants.ts`.
- Phiên 278: Chấm điểm theo vai trò: trọng số dealt/taken/healed theo class chính trong `battleStats.ts` (A55).
- Phiên 279: Tăng xác suất thiên thạch rơi vào bên đông: `METEOR_CROWD_SIDE_BONUS` 0.8 -> 1.2 trong `constants.ts` (A56).
- Phiên 280: Chấm điểm trộn class phụ vào trọng số (chính 2/3 + phụ 1/3) trong `battleStats.ts` (A55).
- Phiên 281: Hố thiên thạch làm chậm mạnh hơn: `SLOW_ZONE_SLOW` 0.5 -> 0.65 trong `slowZone.ts` (A57).
- Phiên 282: Thiên thạch rơi cả khi chênh quân nhỏ nhưng tỉ lệ lớn (3v1, 5v2) qua ngoại lệ tỉ lệ trong `isMeteorAllowedByArmyGap` (A58).
- Phiên 283: Tăng nhẹ xác suất thiên thạch rơi vào bên đông: `METEOR_CROWD_SIDE_BONUS` 1.2 -> 1.4 (A59).
- Phiên 284: Viết `docs/units/black_kyurem.md` (chỉ số, buff class, Chilling Aura, 3 chiêu, giảm sát thương riêng) theo code hiện tại; B12 thu hẹp còn passives.md/readme/Cresselia.
- Phiên 285: Bổ sung 3 passive (Chilling Aura, Lunar Aura, Justice Heart) vào `docs/passives.md`; B12 còn readme.md + hồ sơ Cresselia.
- Phiên 286: Viết `docs/units/cresselia.md` (chỉ số, buff class, Lunar Aura, Moonlight/Safeguard/Psychic/Dash); B12 còn kiểm readme.md.
- Phiên 287: Giảm thời gian Sacred Sword của Keldeo 6.5s -> 6s trong `sacredSword.ts` (A60).
- Phiên 288: Viết `docs/units/keldeo.md` (chỉ số, buff class, Justice Heart, Sacred Sword 6s/Secret Sword/Hydro Pump/Dash); xác minh `onHitTakenPassive` gọi trong `mitigate`.
- Phiên 289: Bổ sung Black Kyurem, Cresselia, Keldeo vào bảng nhân vật trong `README.md` (B12 thu hẹp); phát hiện README lỗi thời ở 4 mục (B29).
- Phiên 290: Rà `README.md` đối chiếu `CONTEXT.md`: 4 mục lỗi thời của B29 đã được sửa đúng từ trước (không cần sửa thêm); đóng B29.
- Phiên 291: Đối chiếu `docs/units/black_kyurem.md` với `basicAttack.ts`/`sim.ts`/`passives.ts`: viết lại mục 8 (đòn thường AoE, nơi áp aura, ngoại lệ Dio Muda) và sửa câu không cộng dồn ở mục 3 (B12 thu hẹp).

## 3. ĐÃ ĐÓNG
- [B29] README.md lỗi thời 4 mục (slow-mo, nghỉ sau rút lui, sân 1600 × 720 + zoom, chiến thuật/nhịp trận/Đội trưởng/địa hình/bảng thống kê): đóng Phiên 290 sau khi đọc lại README khớp CONTEXT.md. Chỉ đọc đối chiếu, tài liệu không có lệnh kiểm tra.

## Ghi chú kỹ thuật
- Sát thương áp ngay trong tick nên thứ tự duyệt unit có ảnh hưởng nhỏ (deterministic theo id).
