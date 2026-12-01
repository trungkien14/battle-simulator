# Hồ sơ Đơn vị: Regigigas (Khổng Lồ Khởi Nguyên)

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/*.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`. Cập nhật theo code: Phiên 188b.

## 1. Thông tin Tổng quan
- **ID:** `regigigas` | **Giá triệu hồi:** 130đ | **Size:** 30 | **Màu:** `#eab308`
- **Class:** Tanker (chính) + Đấu sĩ (phụ). Là tiền tuyến duy nhất hiện có (mỏ neo cho hậu tuyến đồng đội).
- **Vai trò:** Tanker cận chiến (Juggernaut). Không rút lui hay nghỉ khi máu yếu (quyết định của người dùng); khi tuyến đầu địch yếu thì chuyển sang chế độ "ép hàng sau" (dive).
- **Nội tại:** Slow Start (xem `docs/passives.md`).

## 2. Bộ Chỉ Số (Stats)
"Sau buff class" = Tanker 100% + Đấu sĩ 50% (tính ở `Sim.place()`).

| Chỉ số | units.json | Sau buff class (≈) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `maxHp` | 500 | 556 | Tanker x1.08 rồi Đấu sĩ x1.03; cao nhất game |
| `armor` | 9 | 9.72 | Tanker x1.08 |
| `magicDefense` | 9 | 9.72 | Tanker x1.08 |
| `physicalAttack` | 10 | 10.25 | Đấu sĩ x1.025; Slow Start nhân thêm x1.25 sau 8s |
| `magicAttack` | 8.0 | | |
| `attackSpeed` | 0.75 | | Slow Start: -35% đầu trận, sau 8s +25% so với gốc |
| `moveSpeed` | 31.5 | | Slow Start: -35% trong 8s đầu |
| `attackRange` | 14 | | Cận chiến, đi thẳng vào mục tiêu |
| `critRate` / `critDamage` | 0.2 / 1.75 | | |
| `tenacity` | 0.75 | 0.85 | Tanker +10 điểm %; chạm trần 0.85 trong `applyDebuff` |
| `hpRegen` | 8 | | mỗi 5s |
| `manaRegen` | 13 | | mỗi 5s |
| `maxMana` | 100 | | |
| `dodge` | 0.02625 | | Né thực = `dodge` + `moveSpeed` x hệ số (xem `dodgeChance`) |
| Còn lại | 0 / mặc định | | `cooldownReduction`, `armorPierce`, `magicPierce`, `lifeSteal`, `magicLifeSteal` |

## 3. Bộ Kỹ Năng (theo thứ tự khai báo trong units.json)
1. **Protect**
   - **Mana:** 55 | **Hồi chiêu:** 10s
   - **Cơ chế:** khi máu < 75% dựng khiên 3 điểm (đòn thường trừ 1, đòn từ chiêu trừ 3), tối đa 6s (`blockedByProtect`).
2. **Rock Slide (Lở Đá)**
   - **Mana:** 55 | **Hồi chiêu:** 7.5s | **Tầm:** 110px | **Bán kính nổ:** 50px
   - **Cơ chế:** chọn mục tiêu nằm giữa cụm địch đông nhất (đếm địch trong 45px). Với mọi địch trong 50px: sát thương vật lý `physicalAttack x 2.2 - giáp`, choáng 0.6s, làm chậm 45% trong 1.5s, hất văng 14px.
   - **Chướng ngại:** để lại 1 tảng đá (bán kính 12 x 1.3, cứng sau 0.3s, sống 7s) tại điểm rơi nếu chưa đủ `OBSTACLE_MAX` (10). Vị trí đá lệch ngẫu nhiên qua `host.random()` (RNG có seed nên replay vẫn tất định).
3. **Recover**
   - **Mana:** 45 | **Hồi chiêu:** 12s
   - **Cơ chế:** máu < 50% thì hồi `0.15 x maxHp`, tức thì.

Earthquake **không còn** thuộc Regigigas (hiện nằm trong bộ chiêu của Rayquaza). Regigigas không có Dash.

## 4. Hành vi di chuyển
- Cận chiến (`attackRange < 30`): đi thẳng tới `contact = (size_a + size_b)/2 + MELEE_CONTACT_PAD`, không orbit/kiting; nằm trong danh sách `STEADY_POSE_DEFS` để tắt pose nhấp nhô.
- Tiền tuyến: là mỏ neo cho hàng giữ của hậu tuyến; được tính trong peel (che chắn hậu tuyến đồng đội).
- **Dive (Tanker + Đấu sĩ):** khi tuyến đầu địch yếu (không còn tiền tuyến sống, hoặc mọi tiền tuyến máu < 40%), điểm chọn mục tiêu nhân hậu tuyến x0.5 và tiền tuyến x1.5, vùng quét nới tới 420px (`diveActive`, `DIVE_*` trong tactics.ts).
- Không rút lui hồi phục (`updateRetreat` trả null với class chính `tank`).

## 5. Hoạt ảnh & Đồ họa (Sprite System)
- Sprite sheet 8 hướng chuẩn PMD, đóng gói base64 trong `src/render/spriteData/regigigasSheets.ts`.
- Hoạt ảnh: bước đi (`walk`/`hover`), đấm (`attack`), dộng tay (`strike`), tụ lực (`charge`), trúng đòn (`hurt`).
- Chân dung pixel 40x40: `assets/units/regigigas/portrait.png`.
