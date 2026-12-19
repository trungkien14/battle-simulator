# Hồ sơ Đơn vị: Cresselia (Nữ Thần Trăng Lưỡi Liềm)

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/{moonlight,safeguard,psychic}.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`, `src/sim/combat.ts` (hằng số `SAFEGUARD_*`). Viết theo code: Phiên 286.

## 1. Thông tin Tổng quan
- **ID:** `cresselia` | **Giá triệu hồi:** 120đ | **Size:** 26 | **Màu:** `#f472b6`
- **Class:** Hỗ trợ (chính) + Pháp sư (phụ). Là HẬU TUYẾN: `isBackline` nhìn class chính mage/marksman/support, nên bị giữ/lùi sau tiền tuyến đồng đội.
- **Vai trò:** Hỗ trợ hồi máu và khiên giảm khống chế cho nhóm, kèm đòn phép đơn mục tiêu làm chậm.
- **Nội tại:** Lunar Aura (xem mục 3 và `docs/passives.md`).
- **Lịch sử cân bằng:** từng là một trong hai nguyên nhân snowball ở giao tranh 24v24+ (Phiên 252-260, cùng Dio); tầm đánh thường giảm 110 -> 93.5 ở Phiên 276.

## 2. Bộ Chỉ Số (Stats)
"Sau buff class" = Hỗ trợ 100% + Pháp sư 50% (tính ở `Sim.place()` qua `applyClassBuffs`; thứ tự nhân theo thứ tự `classes`).

| Chỉ số | units.json | Sau buff class (≈) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `maxHp` | 380 | 380 | Không có buff HP |
| `physicalAttack` | 5 | 5 | |
| `magicAttack` | 12 | 12.36 | Pháp sư x1.03 (50% của 6%) |
| `armor` / `magicDefense` | 5.5 / 8.5 | không đổi | |
| `attackSpeed` | 0.85 | không đổi | |
| `moveSpeed` | 36 | không đổi | Né thực tính từ moveSpeed (`dodgeChance`) |
| `attackRange` | 93.5 | không đổi | Tầm xa (>= `MELEE_MAX_RANGE` 55) nên orbit/kiting |
| `critRate` / `critDamage` | 0.15 / 1.5 | không đổi | |
| `tenacity` | 0.45 | không đổi | |
| `hpRegen` | 12 | 12.96 | Hỗ trợ x1.08 (mỗi 5s) |
| `manaRegen` | 16 | 17.97 | Hỗ trợ x1.08 rồi Pháp sư x1.04 |
| `cooldownReduction` | 0 | 0.08 | Hỗ trợ +6 điểm %, Pháp sư +2 điểm % |
| `maxMana` | 100 | | |
| `dodge` | 0.03 | | |

## 3. Nội tại: Lunar Aura
- Mỗi giây hồi 0.5% `maxHp` cho CHÍNH MÌNH và 1 đồng đội có % máu thấp nhất trong 90px (không tính bản thân).
- Nhiều Cresselia: mỗi con tự hồi mình và chọn 1 đồng đội CHƯA có ai hồi (xét theo id nên tất định). Không cộng dồn nguồn. Cresselia đang bị đóng băng thời gian không phát aura.
- Hằng số: `LUNAR_AURA_RADIUS` 90, `LUNAR_AURA_RATE` 0.005 trong `passives.ts`; hàm `applyLunarAura(units, dt)`.

## 4. Bộ Kỹ Năng (theo thứ tự khai báo trong units.json)
1. **Moonlight**
   - **Mana:** 55 | **Hồi chiêu:** 11s | **Bán kính:** 60px (`range`)
   - **Cơ chế:** tung khi có ít nhất một đồng đội (kể cả bản thân) trong bán kính dưới 85% máu. Hồi cho MỌI đồng đội trong bán kính (kể cả bản thân) `10% x maxHp của Cresselia` (~38 máu), không vượt máu tối đa người nhận. Là hồi tức thì, không qua né/khiên.
   - **Lưu ý:** trường `multiplier` 2.5 trong units.json KHÔNG được `moonlight.ts` đọc (dùng hằng số `MOONLIGHT_CASTER_MAX_HP_HEAL_FRAC`). Muốn đổi lượng hồi phải sửa hằng số trong file chiêu.
2. **Safeguard**
   - **Mana:** 50 | **Hồi chiêu:** 13s | **Bán kính:** 60px (`range`)
   - **Điều kiện tung:** có địch trong 280px, và ít nhất một người trong nhóm được chọn còn khiên <= 1.0s (hoặc chưa có).
   - **Cơ chế:** chọn tối đa 6 đồng đội (kể cả bản thân) trong bán kính, tỉ lệ máu thấp nhất trước; mỗi người nhận khiên 5s với độ bền 1.0 (tung lại = nạp đầy).
   - **Tác dụng khiên (combat.ts):** giảm 50% thời lượng và mức làm chậm của khống chế nhận vào (`SAFEGUARD_CC_REDUCTION`); giảm 25% sát thương nhận (`SAFEGUARD_DAMAGE_REDUCTION`). Đòn từ chiêu làm vỡ khiên ngay (trừ 1.0); đòn thường và từng nhịp Muda trừ `PROTECT_BASIC_COST / PROTECT_CHARGES`. Vỡ thì mất cả giảm sát thương lẫn kháng khống chế. Giảm MỘT PHẦN nên KHÔNG vào `isImmune`. Thiên thạch bỏ qua giảm của Safeguard (`ignoreSafeguard`).
   - **Lưu ý:** `multiplier` 0 trong units.json không dùng.
3. **Psychic**
   - **Mana:** 50 | **Hồi chiêu:** 7s | **Tầm:** 165px (+ `(size_a + size_b)/2`) | **Hệ số:** 1.85
   - **Cơ chế:** chỉ nhắm địch đang nhìn thấy (`visibleEnemies`), chọn mục tiêu theo `khoảng cách x chainCcFactor`. Sau né (`dodgeAttack`) và khiên Protect: sát thương phép `magicAttack x 1.85 - kháng phép (đã trừ xuyên phép)`, tối thiểu 1, qua `boostOutgoing` và `mitigate`. Làm chậm 35% trong 1.5s (giảm theo tenacity địch). Trừ mana/hồi chiêu ngay cả khi bị né.
4. **Dash** (chiêu chung): 10 mana, hồi 7.5s, tầm 80. Chạy qua `updateDash` như các tướng khác, không phải module trong `SKILL_MODULES`.

## 5. Hành vi di chuyển & AI
- Tầm xa: pha tiến quân dừng đúng `reach x RANGED_HOLD_FRAC` (0.95); trong tầm dùng `rangedMove` (orbit + kiting).
- Hậu tuyến: bị giữ ở khoảng cách tiền tuyến đồng đội gần mục tiêu nhất + 40px cho tới khi có tín hiệu `assassinStrike` (hoặc kế hoạch Blitzkrieg thả giữ hàng); được tính là hậu tuyến cần che chắn trong peel.
- Rút lui hồi phục: dùng luật chung (máu < 30%), không thuộc nhóm bị loại trừ (Tanker, `isPillarCaster`).
- Chấm điểm cuối trận (`battleStats.ts`): trọng số theo class chính 2/3 + phụ 1/3, cho Cresselia xấp xỉ dealt .33 / taken .17 / healed .50.

## 6. Hoạt ảnh & Đồ họa
- Sprite sheet 8 hướng: `src/render/spriteData/cresseliaSheets.ts`; asset trong `assets/units/cresselia/`.

## 7. Chưa xác minh trong hồ sơ này
- Số chiêu và hoạt ảnh cụ thể trong `cresseliaSheets.ts` (các key action) chưa đọc.
- Giá trị `PROTECT_BASIC_COST`/`PROTECT_CHARGES` (constants.ts) chưa đọc nên chưa quy ra số đòn thường làm vỡ Safeguard.
- Chú thích đầu hàm `mitigate` trong combat.ts ghi giảm 40% cho Safeguard, nhưng hằng số thật là 25% (hồ sơ này theo hằng số).
