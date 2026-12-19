# Hồ sơ Đơn vị: Black Kyurem (Rồng Băng Điện)

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/{freezeShock,fusionBolt,iceBeam,kyuremAoe}.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`, `src/sim/combat.ts` (hằng số `KYUREM_*`). Viết theo code: Phiên 284.

## 1. Thông tin Tổng quan
- **ID:** `black_kyurem` | **Giá triệu hồi:** 135đ | **Size:** 28 | **Màu:** `#38bdf8`
- **Class:** Đấu sĩ (chính) + Pháp sư (phụ). Là tiền tuyến (mỏ neo cho hậu tuyến), vì `isFrontline`/`isBackline` chỉ nhìn class CHÍNH.
- **Vai trò:** Đấu sĩ lai phép, cận chiến tầm 70, 3 chiêu AoE sát thương lai (vật lý + phép) kèm xác suất choáng; aura làm chậm địch áp sát.
- **Nội tại:** Chilling Aura (xem mục 3 và `docs/passives.md`).

## 2. Bộ Chỉ Số (Stats)
"Sau buff class" = Đấu sĩ 100% + Pháp sư 50% (tính ở `Sim.place()` qua `applyClassBuffs`).

| Chỉ số | units.json | Sau buff class (≈) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `maxHp` | 460 | 487.6 | Đấu sĩ x1.06 |
| `physicalAttack` | 11 | 11.55 | Đấu sĩ x1.05 |
| `magicAttack` | 15 | 15.45 | Pháp sư x1.03 (50% của 6%) |
| `armor` / `magicDefense` | 6.0 / 6.5 | không đổi | |
| `attackSpeed` | 0.9 | không đổi | |
| `moveSpeed` | 35 | không đổi | Né thực tính từ moveSpeed (`dodgeChance`) |
| `attackRange` | 70 | không đổi | Cận chiến NHỜ `MELEE_WALKER_DEFS` (70 > ngưỡng `MELEE_MAX_RANGE` 55) |
| `critRate` / `critDamage` | 0.25 / 1.75 | không đổi | |
| `tenacity` | 0.45 | không đổi | Giảm thời lượng khống chế nhận vào (trần 0.85) |
| `hpRegen` / `manaRegen` | 8 / 14 | 8 / 14.56 | manaRegen: Pháp sư x1.04 |
| `maxMana` | 100 | | |
| `dodge` | 0.025 | | |
| `cooldownReduction` | 0 | 0.02 | Pháp sư +2 điểm % |

## 3. Nội tại: Chilling Aura
- Kẻ địch có tâm trong `60 + size_Kyurem/2` px quanh Black Kyurem bị làm chậm `30% x (1 - min(0.85, tenacity_địch))` tốc đánh và tốc chạy.
- Không cộng dồn: `computeAuraSlow` trả ngay khi gặp nguồn đầu tiên trong tầm; mức chậm chỉ phụ thuộc tenacity của kẻ bị ảnh hưởng nên mọi nguồn cho cùng một giá trị (thứ tự duyệt không đổi kết quả).
- Hằng số: `CHILLING_AURA_RADIUS` 60, `CHILLING_AURA_SLOW` 0.3 đầu khối trong `passives.ts`.

## 4. Bộ Kỹ Năng (theo thứ tự khai báo trong units.json)
Cả 3 chiêu dùng chung `applyKyuremAoe` (kyuremAoe.ts): với mỗi mục tiêu, thứ tự là né đòn (`dodgeAttack`) -> khiên Protect (`blockedByProtect`) -> sát thương -> xác suất choáng.
- **Công thức sát thương:** `(physicalAttack x mult x 0.4 - giáp) + (magicAttack x mult x 0.8 - kháng phép) + 3` (giáp/kháng đã trừ xuyên giáp/xuyên phép, mỗi vế tối thiểu 0 trước khi cộng, tổng tối thiểu 1), rồi qua `boostOutgoing` và `mitigate`. Phần `+3` là `KYUREM_SKILL_FLAT_BONUS`.
- Choáng: mỗi mục tiêu bị trúng tung rng riêng (`host.random()`); thời lượng thực giảm theo `tenacity` địch qua `applyDebuff`.
- Mọi mục tiêu đều né thì gọi `cutSkillVfx` để không vẽ VFX trúng đòn.

1. **Freeze Shock**
   - **Mana:** 52 | **Hồi chiêu:** 8s | **Tầm kích hoạt:** 100px | **Hệ số:** 2.4
   - **Cơ chế:** nhắm địch gần nhất trong tầm, tụ lực `0.95 x (1 - 0.4) = 0.57s` rồi lao tới sát mục tiêu (dừng cách `size/2 + 2`), nổ băng AoE bán kính 55px. 40% choáng 2s.
2. **Fusion Bolt**
   - **Mana:** 52 | **Hồi chiêu:** 7.5s | **Tầm kích hoạt:** 110px | **Hệ số:** 2.3
   - **Cơ chế:** tương tự Freeze Shock nhưng tụ lực `0.72 x 0.6 = 0.432s`, nổ điện AoE bán kính 62px. 40% choáng 2s. (Điểm đến không qua `clampX/Y` lúc `tryCast`, chỉ kẹp khi `resolve`.)
3. **Ice Beam**
   - **Mana:** 50 | **Hồi chiêu:** 6s | **Tầm:** 150px | **Hệ số:** 1.8
   - **Cơ chế:** chọn địch XA NHẤT trong tầm, bắn tia từ miệng (`getUnitMouthPos`) dài đúng 150px, nửa bề rộng 22px, xuyên hàng, gây sát thương mọi địch trên đường tia. 40% choáng 2s. Tung ngay, không tụ lực.
4. **Dash** (chiêu chung): 10 mana, hồi 7.5s, tầm 75. Chạy qua `updateDash` như các tướng khác, không phải module trong `SKILL_MODULES`.

## 5. Giảm sát thương riêng (combat.ts, trong `mitigate`)
- Đang tụ lực Freeze Shock/Fusion Bolt (`KYUREM_CHARGE_SKILL_IDS`): nhận ít hơn 60% (`KYUREM_CHARGE_DAMAGE_REDUCTION`). `KYUREM_CHARGE_TIME_REDUCTION` 0.4 là mức rút ngắn thời gian tụ lực ở mục 4.
- Đòn đánh thường AoE tạo vùng năng lượng: giảm 20% sát thương nhận trong 3s (`KYUREM_BASIC_DR`, `KYUREM_BASIC_DR_DURATION`, cờ `Unit.kyuremDrRemaining`).
- Cả hai là giảm MỘT PHẦN nên KHÔNG vào `isImmune` (AI địch vẫn nhắm bình thường).

## 6. Hành vi di chuyển & AI
- Cận chiến: đi thẳng tới `contact = (size_a + size_b)/2 + MELEE_CONTACT_PAD`, không orbit/kiting (`MELEE_WALKER_DEFS` trong sim.ts); thêm vào `STEADY_POSE_DEFS` trong `sprites.ts` để tắt pose nhấp nhô.
- Chọn mục tiêu: theo luật class CHÍNH Đấu sĩ (ưu tiên kẻ đang nhắm đồng đội mỏng/máu thấp), KHÔNG theo luật gom cụm của Pháp sư; sát thủ địch chấm Kyurem x1 (không coi là mồi mỏng).
- Hồi phục/rút lui: dùng luật rút lui chung (máu < 30%); không thuộc nhóm bị loại trừ như Tanker hay `isPillarCaster`.

## 7. Hoạt ảnh & Đồ họa
- Sprite sheet 8 hướng: `src/render/spriteData/blackKyuremSheets.ts`; asset trong `assets/units/black_kyurem/`.
- Chuyển động riêng cho chiêu lao: `freezeShockMotion`, `fusionBoltMotion` trong `src/render/sprites.ts` (chạy theo tiến độ tụ lực đã chuẩn hóa nên tự khớp khi rút ngắn thời gian).

## 8. Đòn đánh thường AoE & nơi áp aura (đã đối chiếu code, Phiên 291)
- Đòn thường nằm trong `basicAttack.ts` (`performBasicAttack`), không phải `sim.ts`. Vùng trúng: quạt 70° (nửa góc 35°) hướng về mục tiêu, bán kính `attackRange + size/2` (= 84px với size 28) cộng nửa size địch. Địch trúng nếu là mục tiêu chính, hoặc đang chồng thân (tâm cách <= size/2 địch), hoặc nằm trong quạt.
- Mỗi địch trúng đi riêng `applyBasicHit`: né -> Protect (`PROTECT_BASIC_COST`) -> (công vật lý - giáp) + (công phép - kháng phép), KHÔNG có hệ số 0.4/0.8 như 3 chiêu -> `boostOutgoing` -> `mitigate`. Mana +10 mỗi đòn (không nhân theo số địch trúng); sau đòn đặt `kyuremDrRemaining` 3s (giảm 20%, mục 5).
- VFX `kyurem_basic_aoe` vẽ bán kính `attackRange + size*0.25` (77.5px), nhỏ hơn vùng trúng thật.
- Aura áp ở 2 nơi: (1) `Sim.step` mỗi tick `u.auraSlow = computeAuraSlow(u, this.auraSources)` (`auraSources` = Black Kyurem còn sống, dựng đầu tick, không lọc đóng băng thời gian) rồi `speedMult = 1 - auraSlow`, mọi nhánh di chuyển dùng `speedMult`; (2) `resetAttackCooldown` chia tốc đánh cho `(1 - auraSlow)` lúc đặt hồi đòn, nên chỉ có tác dụng từ đòn kế sau.
- Ngoại lệ: Dio đang Muda (`mudaBarrageUntil`) `continue` trước dòng tính aura và `cd` cố định 1.35s, nên aura không làm chậm nhịp Muda và `auraSlow` của Dio giữ giá trị tick cũ.
