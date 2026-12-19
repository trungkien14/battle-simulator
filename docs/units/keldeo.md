# Hồ sơ Đơn vị: Keldeo (Ngựa Kiếm Sĩ Công Lý)

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/{sacredSword,secretSword,hydroPump}.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`, `src/sim/combat.ts` (hằng số `SACRED_SWORD_*`). Viết theo code: Phiên 288 (chưa có bản nháp trước đó trên đĩa).

## 1. Thông tin Tổng quan
- **ID:** `keldeo` | **Giá triệu hồi:** 120đ | **Size:** 24 | **Màu:** `#38bdf8`
- **Class:** Xạ thủ (chính) + Đấu sĩ (phụ). Là xạ thủ đầu tiên trong game; `isBackline` nhìn class chính nên bị giữ/lùi sau tiền tuyến đồng đội.
- **Vai trò:** Xạ thủ vật lý tầm xa (~125px), sát thương từ đòn thường và 2 chiêu vật lý; tự cường hóa bằng Sacred Sword; càng bị đánh càng mạnh (Justice Heart).
- **Nội tại:** Justice Heart (xem mục 3 và `docs/passives.md`).

## 2. Bộ Chỉ Số (Stats)
"Sau buff class" = Xạ thủ 100% + Đấu sĩ 50% (tính ở `Sim.place()` qua `applyClassBuffs`).

| Chỉ số | units.json | Sau buff class (≈) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `maxHp` | 330 | 339.9 | Đấu sĩ x1.03 |
| `physicalAttack` | 14.5 | 14.86 | Đấu sĩ x1.025; công chính của Keldeo |
| `magicAttack` | 4 | 4 | Hầu như không dùng |
| `armor` / `magicDefense` | 3.5 / 4.5 | không đổi | Mỏng |
| `attackSpeed` | 1.1 | 1.188 | Xạ thủ x1.08; Sacred Sword nhân thêm x1.2 |
| `moveSpeed` | 44 | không đổi | Né thực = `dodge` 0.04 + 44 x 0.0025 = 0.15 |
| `attackRange` | 120 | 124.8 | Xạ thủ x1.04; tầm xa nên orbit/kiting |
| `critRate` / `critDamage` | 0.25 / 1.7 | 0.29 / 1.7 | Xạ thủ +4 điểm % |
| `armorPierce` | 0.1 | không đổi | Cộng thêm 0.35 riêng cho Secret Sword |
| `tenacity` | 0.35 | không đổi | |
| `hpRegen` / `manaRegen` | 6 / 15 | không đổi | |
| `maxMana` | 100 | | |

## 3. Nội tại: Justice Heart
- Mỗi lần chịu sát thương thực (> 0) từ một đòn: +4% công vật lý, tối đa 5 tầng (+20%); hết toàn bộ tầng sau 6s kể từ lần bị đánh gần nhất.
- Hook đã xác minh: `onHitTakenPassive` được gọi CUỐI `mitigate` (combat.ts) khi sát thương sau giảm > 0, nên né đòn (`dodgeAttack`) và khiên Protect chặn (`blockedByProtect`), vốn chạy TRƯỚC `mitigate`, không cộng tầng. Sát thương đi qua `mitigate` mới được tính.
- Hệ số công `justiceHeartPhysicalMult` được nhân vào công vật lý của Secret Sword và Hydro Pump (đọc trực tiếp trong file chiêu); nhân vào đòn thường chưa xác minh.
- Hằng số: `JUSTICE_HEART_ATK_PER_STACK` 0.04, `JUSTICE_HEART_MAX_STACKS` 5, `JUSTICE_HEART_DURATION` 6 trong `passives.ts`.

## 4. Bộ Kỹ Năng (theo thứ tự khai báo trong units.json)
`castReadySkills` xét theo thứ tự này, chiêu đủ mana + hết hồi + `tryCast` true thì dừng. Công thức chung của 2 chiêu sát thương: `công vật lý x hệ số Justice Heart x (1.3 nếu Sacred Sword đang chạy) x hệ số chiêu - giáp mục tiêu`, tối thiểu 1, rồi qua `boostOutgoing` và `mitigate`. Cả hai gọi `dodgeAttack` trước `blockedByProtect`, có hút máu (`lifeSteal`) nếu > 0 (Keldeo mặc định 0). Nhắm bằng `visibleEnemies` (không đánh được địch đang ẩn trong bụi).

1. **Sacred Sword (Kiếm Thánh)**
   - **Mana:** 50 | **Hồi chiêu:** 9.5s | **Thời gian tác dụng:** 6s (Phiên 287, trước đó 6.5s)
   - **Cơ chế:** tự cường hóa: +30% công vật lý (`SACRED_SWORD_ATK_MULT` 1.3) và +20% tốc đánh (`SACRED_SWORD_ASPD_MULT` 1.2), đồng thời sừng thành kiếm năng lượng (`keldeoHorn.ts`). Chỉ cần chưa đang chạy (`isSacredSwordActive`) là tung được, KHÔNG kiểm có địch hay không. Đứng đầu danh sách nên được ưu tiên tung ngay khi đủ mana.
   - **Lưu ý:** `range` 0 và `multiplier` 0 trong units.json không dùng. Buff 30% đọc trực tiếp trong Secret Sword/Hydro Pump; nơi áp vào đòn thường và tốc đánh (`SACRED_SWORD_ASPD_MULT`) chưa rà lại.
2. **Secret Sword (Kiếm Bí Mật)**
   - **Mana:** 53 | **Hồi chiêu:** 6s | **Tầm:** 105px (+ `(size_a + size_b)/2`) | **Hệ số:** 2.3
   - **Cơ chế:** chém địch GẦN NHẤT nhìn thấy trong tầm. Bỏ qua thêm 35% giáp (`SECRET_SWORD_ARMOR_IGNORE`): xuyên giáp tổng = `min(1, armorPierce + 0.35)` = 0.45. Đơn mục tiêu, hurt 0.35s.
3. **Hydro Pump (Bơm Nước)**
   - **Mana:** 53 | **Hồi chiêu:** 6s | **Tầm:** 165px | **Hệ số:** 2.1
   - **Cơ chế:** chọn địch XA NHẤT nhìn thấy trong 165px, bắn tia nước từ miệng dài đúng 165px, nửa bề rộng 20px, xuyên hàng, gây sát thương mọi địch trên đường tia (mỗi mục tiêu né/khiên riêng). Xuyên giáp chỉ 0.1 (không có phần 35% của Secret Sword). Hurt 0.3s. Mọi mục tiêu đều né/chặn thì gọi `cutSkillVfx`.
4. **Dash** (chiêu chung): 10 mana, hồi 7s, tầm 75. Chạy qua `updateDash` như các tướng khác, không phải module trong `SKILL_MODULES`.

## 5. Hành vi di chuyển & AI
- Tầm xa: pha tiến quân dừng đúng `reach x RANGED_HOLD_FRAC` (0.95); trong tầm dùng `rangedMove` (orbit + kiting).
- Hậu tuyến (class chính xạ thủ): bị giữ ở khoảng cách tiền tuyến đồng đội gần mục tiêu nhất + 40px cho tới khi có tín hiệu `assassinStrike` (hoặc kế hoạch Blitzkrieg thả giữ hàng); được tính là hậu tuyến cần che chắn trong peel.
- Chọn mục tiêu: luật class chính xạ thủ trong `targetClassFactor` (ưu tiên cụm đông theo CONTEXT.md, nhóm "Pháp sư/Xạ thủ").
- Rút lui hồi phục: dùng luật chung (máu < 30%), không thuộc nhóm bị loại trừ.

## 6. Hoạt ảnh & Đồ họa
- Sprite sheet 8 hướng: `src/render/spriteData/keldeoSheets.ts`; sừng kiếm: `keldeoHorn.ts`; asset trong `assets/units/keldeo/`.

## 7. Chưa xác minh trong hồ sơ này
- Nơi áp buff công +30% vào đòn thường và `SACRED_SWORD_ASPD_MULT` vào tốc đánh (sim.ts) chưa đọc.
- Hệ số Justice Heart có nhân vào đòn thường hay không chưa đọc.
- Nội dung `keldeoSheets.ts` (các key hoạt ảnh) và việc VFX sừng kiếm có hardcode 6.5s hay không (PROGRESS A60) chưa đọc.
- Tên Việt "Ngựa Kiếm Sĩ Công Lý" là cách gọi trong hồ sơ, không có trong code.
