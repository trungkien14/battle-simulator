# Hồ sơ Đơn vị: Regigigas (Khổng Lồ Khởi Nguyên)

## 1. Thông tin Tổng quan
- **ID**: `regigigas`
- **Tên**: Regigigas
- **Vai trò**: Siêu Tướng Tanker / Đấu Sĩ Cận Chiến (Juggernaut)
- **Giá triệu hồi**: 130 điểm
- **Kích thước**: 30 (Thân hình khổng lồ, sừng sững trên chiến trường)
- **Màu đại diện**: `#eab308` (Vàng kim / Trắng đá cổ đại / Rêu xanh)

## 2. Bộ Chỉ Số (Stats)
- **Máu tối đa (`maxHp`)**: 480 (Lượng máu cao nhất game, cực kỳ trâu bò)
- **Giáp vật lý (`armor`)**: 7.2 (Chống chịu sát thương vật lý vượt trội)
- **Kháng phép (`magicDefense`)**: 7.5 (Bền bỉ trước các chiêu thức nguyên tố)
- **Sức mạnh tấn công vật lý (`physicalAttack`)**: 11.2 (Cú đấm titan uy lực)
- **Sức mạnh phép (`magicAttack`)**: 8.0
- **Tốc độ đánh (`attackSpeed`)**: 0.75 đòn/giây (Ra đòn chậm rãi nhưng uy lực nặng nề)
- **Tốc độ di chuyển (`moveSpeed`)**: 30.0 (Di chuyển từng bước vững chãi, đậm chất Slow Start)
- **Tầm đánh (`attackRange`)**: 50 (Cận chiến, dùng nắm đấm khổng lồ)
- **Kháng hiệu ứng khống chế (`tenacity`)**: 0.65 (Gần như không bị đẩy lùi hay choáng lâu)
- **Hồi máu (`hpRegen`)**: 8 / 5s
- **Hồi mana (`manaRegen`)**: 13 / 5s

## 3. Bộ Kỹ Năng (Skills)
1. **Protect (Bảo Vệ Tuyệt Đối)**
   - **Mana**: 65 | **Cooldown**: 12s | **Tầm thi triển**: Bản thân
   - **Cơ chế**: Kích hoạt khi lượng máu xuống dưới 75%. Dựng trường lực kim cương bảo hộ tuyệt đối, miễn nhiễm 100% mọi sát thương trong 1.5 giây.
2. **Rock Slide (Lở Đá)**
   - **Mana**: 55 | **Cooldown**: 7.5s | **Tầm thi triển**: 110px | **Bán kính nổ**: 50px
   - **Cơ chế**: Triệu hồi hàng loạt tảng đá phát sáng từ trên cao trút xuống cụm kẻ địch. Gây sát thương vật lý diện rộng (`pAtk * 2.2 - armor`), gây choáng nao núng (flinch) 0.6s và làm chậm 45% trong 1.5s do bụi mù bao phủ. Đồng thời để lại tảng đá chướng ngại vật tạm thời (sống 7s) tại điểm nện đất, chặn đường di chuyển của kẻ địch.
3. **Earthquake (Động Đất)**
   - **Mana**: 50 | **Cooldown**: 6.5s | **Tầm thi triển**: 75px | **Bán kính nổ**: 65px
   - **Cơ chế**: Dộng mạnh hai chân xuống mặt đất tạo sóng chấn động nứt toác sàn đấu, gây sát thương vật lý diện rộng (`pAtk * 2.0 - armor`), hất tung, choáng 0.75s và đẩy lùi kẻ địch về các phía. Đối thủ bị hất văng đâm vào tảng đá sẽ nhận thêm sát thương va đập.

## 4. Hoạt Ảnh & Đồ Họa (Sprite System)
- Sử dụng sprite sheet 8 hướng chuẩn Pokémon Mystery Dungeon (PMD).
- Đóng gói base64 trong `src/render/spriteData/regigigasSheets.ts`.
- Hoạt ảnh bước đi khổng lồ (`walk`/`hover`), đấm búa (`attack`), dộng tay (`strike`), tụ lực (`charge`), chớp giật khi dính đòn (`hurt`).
- Icon chân dung pixel 40x40 trên khay chọn quân và ghost kéo thả (`assets/units/regigigas/portrait.png`).
