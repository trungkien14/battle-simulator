# Dio — Hồ sơ Nhân vật, Kỹ năng & Asset

> Nguồn sự thật: `src/data/units.json` (chỉ số gốc), `src/sim/skills/*.ts`, `src/sim/dioMuda.ts`, `src/sim/passives.ts`, `src/sim/classBuffs.ts`. Tạo theo code: Phiên 188c.

## 1. Vai trò & Đặc điểm
- **ID:** `dio` | **Cost:** 140đ / 500đ ngân sách đội (đắt nhất) | **Size:** 30 | **Màu:** `#eab308`
- **Class:** Sát thủ (chính) + Đấu sĩ (phụ). Chịu mọi luật của sát thủ; chưa có luật riêng cho cặp này (mục B8(6) trong PROGRESS.md).
- **Vai trò:** Sát thủ cận chiến tốc độ cao, sát thương vật lý xuyên giáp, khống chế thời gian.
- **Đòn đánh thường:** Muda (đấm liên hoàn, xem mục 3). Muda KHÔNG phải một chiêu trong `units.json`.
- **Nội tại:** Vampirism (xem `docs/passives.md`).

---

## 2. Bảng 20 Chỉ số Chiến đấu
"Sau buff class" = Sát thủ 100% + Đấu sĩ 50% (tính ở `Sim.place()`); ô trống = không đổi.

| Chỉ số | units.json | Sau buff class (≈) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `maxHp` | 410 | 422 | Đấu sĩ x1.03 |
| `physicalAttack` | 13 | 13.3 | Đấu sĩ x1.025 |
| `magicAttack` | 12 | | |
| `maxMana` | 100 | | |
| `armor` | 5.0 | | |
| `magicDefense` | 5.5 | | |
| `attackSpeed` | 1.15 | | Nhanh nhất game |
| `critRate` | 0.35 | | |
| `critDamage` | 2.0 | 2.16 | Sát thủ x1.08 |
| `cooldownReduction` | 0 | | |
| `moveSpeed` | 49.04 | 51.49 | Sát thủ x1.05; nhanh nhất game |
| `hpRegen` | 12 | | mỗi 5s |
| `manaRegen` | 14 | | mỗi 5s |
| `armorPierce` | 0.25 | 0.29 | Sát thủ +4 điểm % |
| `magicPierce` | 0.2 | | |
| `lifeSteal` / `magicLifeSteal` | 0 | | Hồi máu đến từ passive Vampirism |
| `attackRange` | 36 | | Cận chiến |
| `tenacity` | 0.5 | | |
| `dodge` | 0.02416 | | Né thực = `dodge` + `moveSpeed` x hệ số (xem `dodgeChance`); tốc chạy cao nên né cao |

---

## 3. Đòn đánh thường: Muda (`dioMuda.ts`)
- Dio chỉ tay về mục tiêu, The World hiện ra tung nắm đấm. Mỗi đợt 1.35s; hết đợt mà còn địch trong tầm thì nối đợt mới ngay.
- Nhịp gây sát thương mỗi 0.08s, ĐƠN MỤC TIÊU: `round(công vật lý x 0.28 - giáp x 0.12)` (xuyên giáp tính trước), có thể bị né từng nhịp; khiên Protect trừ 1 điểm cho mỗi nhịp.
- Mỗi nhịp trúng: hồi 1.2 mana và kích hoạt Vampirism. Nhịp trượt hoặc bị khiên chặn không hút máu.
- Mục tiêu ra khỏi tầm mà không còn địch nào trong tầm thì dừng ngay (`endDioMuda`) để Dio quay lại luồng di chuyển/Dash.
- Chỉ dùng được bởi `defId === 'dio'`.

---

## 4. Bộ Kỹ năng (theo thứ tự khai báo trong units.json)

### 1. Time Stop (The World)
- **Điều kiện:** địch gần nhất trong 150px.
- **Cơ chế:** vòng tròn bán kính 104px (`size x 4.8 - 2 ô`, 1 ô = 20px) quanh Dio. Mọi địch trong vòng bị đóng băng 1.5s (không di chuyển, đánh, hồi chiêu, hồi mana), animation dừng, sprite phủ xám xanh. Đồng đội và Dio hoạt động bình thường.
- **Không thể né:** chiêu không gọi `dodgeAttack`, và đóng băng chặn luôn việc né của người bị đóng băng. Time Stop không gây sát thương trực tiếp.
- **Mana / Hồi chiêu:** 60 / 14s. Không điền `danger` (đóng băng áp ngay lúc tung).

### 2. Road Roller (Road Roller Da!)
- **Điều kiện:** địch gần nhất trong 160px. Tổng thời gian thi triển 4.6s.
- **Đóng băng:** vòng R=130px quanh mục tiêu; địch trong vòng bị giữ 1.5s, riêng mục tiêu trung tâm bị giữ đến hết chiêu.
- **Các pha:**
  - 1.6s: xe lu chạm đất, đè địch trong vùng chữ nhật 110x56px: `công vật lý x 1.2 - giáp`, choáng 3s.
  - 1.8s đến 4.2s: bão đấm MUDA mỗi 0.14s trên vùng đó: `công vật lý x 0.45 - giáp` mỗi nhịp.
  - Cuối chiêu: xe lu nổ bán kính 65px: `công vật lý x 3.6 x 2.2 - giáp`, hất văng 55px, choáng 1s.
- **Giảm sát thương:** trong lúc thi triển Dio giảm 60% sát thương nhận vào (`ROAD_ROLLER_DAMAGE_REDUCTION` trong `mitigate`, combat.ts). Giảm một phần nên KHÔNG vào `isImmune`.
- **Mana / Hồi chiêu:** 60 / 18s. Không điền `danger` (quyết định của người dùng từ Phiên 174).

### 3. Teleport
- **Cơ chế:** dịch chuyển tức thì tới địch "đứng lẻ và máu yếu nhất" trong bán kính quét 380px; điểm = `isolationFactor` x hệ số máu, thấp nhất thắng. Đáp sát lưng mục tiêu (nếu không được thì hai bên, rồi trước mặt) và khóa mục tiêu đó 2.5s.
- **Điều kiện dùng:** máu >= 40%; chưa giao tranh (không có địch trong tầm đánh + 20px); mục tiêu cách xa hơn tầm đánh + 60px; mục tiêu không miễn thương; mục tiêu có tối đa 2 đồng đội đứng cạnh.
- Không dùng rng nên replay vẫn tất định.
- **Mana / Hồi chiêu:** 60 / 12s.

### 4. Dash (chiêu chung, `updateDash`)
- Dio tầm 36 (< 80) được coi là cận chiến: lao tới khi máu >= 50% và địch cách xa vừa phải (chỉ khi điểm đáp an toàn); lùi thoát thân khi máu < 40%.
- **Mana / Hồi chiêu / Quãng:** 10 / 7.5s / 80px.

---

## 5. Hành vi di chuyển
- Luật sát thủ: ưu tiên địch lẻ (`isolationFactor`), đi vòng rìa cụm địch rồi lao vào (`assassinApproachDir`), chờ tín hiệu `assassinStrike` trước khi vượt tiền tuyến + 40px; địch áp sát <= 90px thì tự vệ.
- Rút lui hồi phục khi máu < 30%, rồi nghỉ tối đa 8s (như các sát thủ khác, khác với tanker).
- Cận chiến đi thẳng tới `contact` (không orbit/kiting); nằm trong `STEADY_POSE_DEFS` để tắt pose nhấp nhô.
- Đang tụ lực Road Roller hoặc đang đứng Muda thì không đi theo luồng thường.

---

## 6. Sprite Sheet & Asset
- Asset tại `assets/units/dio/`; sprite tạo lại theo chuẩn PMD 8 hướng.
- Sprite bị Time Stop khóa thời gian animation (`frozenNow`) và phủ ColorFilter xám xanh (`frozenFilter`) trong `sprites.ts`.
- Âm thanh riêng cho Road Roller (đã giảm âm lượng nhiều lần ở Phiên 111, 124-127) và Time Stop; đăng ký trong `src/audio/sound.ts`.
- Chân dung pixel `portrait.png` hiển thị trên thẻ chọn quân và ghost kéo thả.
