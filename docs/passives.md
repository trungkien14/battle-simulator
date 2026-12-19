# PASSIVE (NỘI TẠI) — ĐÃ CODE

> Nguồn sự thật: `src/sim/passives.ts` (bảng `PASSIVE_BY_DEF` + hằng số đầu file). Tài liệu này từng là bản "đề xuất, chưa code"; nay đã đổi thành mô tả bản đã triển khai (Phiên 101 và các lần cân bằng sau). Cập nhật theo code: Phiên 188b; thêm Black Kyurem, Cresselia, Keldeo ở Phiên 285.

## 1. Bảng passive hiện tại

| Tướng | Passive (id) | Hiệu ứng thực tế trong code | Hook |
|---|---|---|---|
| Lugia | Multiscale (`multiscale`) | Cứ mất 2% máu = miễn 1% sát thương nhận vào, tuyến tính, tối đa 50% khi máu về 0. Sát thương dương luôn còn tối thiểu 1. | `damageTakenAfterPassive` (gọi trong `mitigate`, combat.ts) |
| Ho-oh | Resurrect (`resurrect`) | 1 lần/trận: khi hết máu thì sống lại với 30% maxHp, xóa hiệu ứng và hủy chiêu đang tụ lực. Cờ `rebirthUsed` trên Unit. | `tryRebirth` (gọi trong `Sim.killUnit`, trước khi đánh dấu chết) |
| Charizard | Blaze (`blaze`) | Sát thương gây ra +1% cho mỗi 1% máu đã mất, tối đa +30% (tuyến tính, không ngưỡng cứng). | `boostOutgoing` (bọc sát thương gây ra trước `mitigate`; đã gọi trong Flare Blitz, Dragon Claw) |
| Rayquaza | Delta Stream (`delta_stream`) | Mỗi đòn đánh thường CHÍ MẠNG giảm 0.5s hồi của mọi chiêu (sàn 0). | `onCrit` (đụng `skillCds`) |
| Regigigas | Slow Start (`slow_start`) | 8s đầu (giờ sim): tốc đánh và tốc chạy -35%. Sau mốc 8s: tốc đánh về mức gốc rồi x1.25, tốc chạy về gốc, công vật lý x1.25 đến hết trận. | `updatePassive` (mỗi tick, theo `slowStartPhase`) |
| Dio | Vampirism (`vampirism`) | Hồi ≈ 16.15% sát thương THỰC gây ra bằng đòn đánh thường Muda (không tính Road Roller, Time Stop). Khi máu > 80% chỉ còn 40% mức hồi (≈ 6.46%). Không hồi nếu khiên chặn hoặc địch đang miễn (`dealt <= 0`). | `vampirismHeal` (từ đòn thường và `dioMuda.ts`) |
| Black Kyurem | Chilling Aura (`chilling_aura`) | Địch có tâm trong `60 + size_Kyurem/2` px bị giảm `30% x (1 - min(0.85, tenacity_địch))` tốc đánh và tốc chạy. Không cộng dồn: `computeAuraSlow` trả ngay khi gặp Black Kyurem địch đầu tiên đủ gần. | `computeAuraSlow` (passives.ts; nơi `Sim.step` áp vào tốc đánh/chạy chưa rà lại) |
| Cresselia | Lunar Aura (`lunar_aura`) | Mỗi giây hồi 0.5% maxHp cho CHÍNH MÌNH và 1 đồng đội có % máu thấp nhất trong 90px (không tính bản thân). Nhiều Cresselia: mỗi con tự hồi mình + chọn 1 đồng đội CHƯA có ai hồi (xét theo id nên tất định); một quân chỉ nhận một nguồn, không cộng dồn. Cresselia đang bị đóng băng thời gian không phát aura. | `applyLunarAura(units, dt)` (passives.ts, gọi mỗi tick) |
| Keldeo | Justice Heart (`justice_heart`) | Mỗi lần chịu sát thương thực từ một đòn: +4% công vật lý, tối đa 5 tầng (+20%); hết toàn bộ tầng sau 6s kể từ lần bị đánh gần nhất (mỗi đòn làm mới đồng hồ). Không cộng khi né hoặc khiên chặn (do nơi gọi chỉ gọi sau né/Protect). | `onHitTakenPassive` (cộng tầng), `justiceHeartPhysicalMult` (hệ số 1..1.2), `updatePassive` (đếm ngược, theo `dt`) |

## 2. Khác biệt so với bản đề xuất ban đầu
- Lugia: đề xuất là "đòn đầu khi máu 100% còn 50%, nạp lại sau 10s"; bản code là giảm dần tuyến tính theo máu đã mất.
- Ho-oh: đổi tên Tái Sinh thành Resurrect. Đề xuất có "miễn sát thương 1.5s + vòng lửa nổ nhỏ"; hàm `tryRebirth` hiện chỉ hồi máu, xóa hiệu ứng và hủy tụ lực, không có hai phần phụ này.
- Rayquaza: chỉ tính đòn đánh thường chí mạng, không tính chiêu.
- Regigigas: có thêm phần "sau 8s trả lại tốc chạy gốc" (chỉ buff tốc đánh và công vật lý).
- Dio: passive mới (không có trong đề xuất) do Phiên 105, cân lại ở Phiên 129 (hệ số `0.15 x 14/13` bù khi giảm ATK).
- Black Kyurem, Cresselia, Keldeo: passive thêm sau bản đề xuất, không có trong đề xuất ban đầu. Chilling Aura và Lunar Aura là aura theo vị trí (không có cờ trạng thái trên Unit); Justice Heart dùng 2 trường trạng thái `justiceHeartStacks`/`justiceHeartRemaining` trên Unit.
- Kiến trúc: KHÔNG tách `src/sim/passives/<id>.ts` + `PassiveModule`. Toàn bộ nằm trong MỘT file `src/sim/passives.ts`, cùng kiểu với `MEGA_BOOSTS`: tra theo `defId`, tướng không có trong bảng thì không có passive, KHÔNG có trường `"passive"` trong units.json.

## 3. Ràng buộc khi thêm hoặc sửa passive (từ CONTEXT.md)
- Hàm passive chỉ ĐỌC/GHI chỉ số và cờ trạng thái trên Unit, không dùng rng, không import class Sim, nhờ đó replay vẫn tất định.
- Cờ trạng thái (`rebirthUsed`, `slowStartPhase`...) nằm trên Unit và được reset trong `Sim.restartBattle`.
- Cơ chế miễn thương mới phải thêm vào `isImmune`; mọi chỗ trừ HP địch phải qua `blockedByProtect` và `mitigate`.
- Chỉnh cân bằng = sửa hằng số đầu `passives.ts` (`MULTISCALE_*`, `REBIRTH_HP_FRAC`, `BLAZE_CAP`, `DELTA_STREAM_CDR`, `SLOW_START_*`, `VAMPIRISM_*`, `CHILLING_AURA_*`, `LUNAR_AURA_*`, `JUSTICE_HEART_*`).

## 4. Phương án dự phòng (từ bản đề xuất, chưa dùng)
- Ho-oh -> "Regenerator" (hồi 10% maxHp khi hạ gục 1 địch) nếu Resurrect quá mạnh.
- Regigigas -> "Sturdy" (không chết 1 đòn từ máu đầy) nếu Slow Start làm đầu trận quá yếu.
