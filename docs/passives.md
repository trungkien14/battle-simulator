# ĐỀ XUẤT PASSIVE SKILL (chưa code — chờ người dùng duyệt)

Nguyên tắc chọn: mỗi tướng 1 passive, bám vai trò + chỉ số hiện có, mỗi cái dùng 1 "điểm móc" (hook) khác nhau trong sim, không trùng cơ chế Mega/Protect/tenacity sẵn có. Số liệu là điểm khởi đầu, cần cân bằng khi code.

| Tướng | Passive (id) | Hiệu ứng | Điểm móc (hook) |
|---|---|---|---|
| Lugia (tanker-phép, Recover) | Multiscale (`multiscale`) | Khi máu = 100%, đòn nhận vào đầu tiên chỉ còn 50% sát thương. Nếu 10s không mất máu thì được nạp lại. | onDamaged (cạnh `mitigate`) |
| Ho-oh (xạ thủ AoE) | Tái Sinh (`rebirth`) | 1 lần/trận: đòn chí tử -> sống lại với 30% máu, miễn sát thương 1.5s + 1 vòng lửa nổ nhỏ quanh thân. | onLethal (trước khi đánh dấu chết) + `isImmune` |
| Charizard (DPS phép) | Blaze (`blaze`) | Sát thương gây ra +1% cho mỗi 1% máu đã mất, tối đa +30% (tuyến tính, không ngưỡng cứng để không đụng ngưỡng Mega 65%). | onDealDamage |
| Rayquaza (phép, crit 35%) | Delta Stream (`delta_stream`) | Mỗi đòn CHÍ MẠNG giảm 0.5s hồi của mọi chiêu (tối đa 1 lần/0.5s). | onCrit (đụng `skillCds`) |
| Regigigas (tanker vật lý) | Slow Start (`slow_start`) | 8s đầu: tốc đánh và tốc chạy -35%. Sau đó: +25% công vật lý và tốc đánh đến hết trận. | onTick + hệ số chỉ số (modifier) |

Kiến trúc đề xuất (theo mẫu SkillModule): `src/sim/passives/<id>.ts` export `PassiveModule { id, onTick?, onDamaged?, onDealDamage?, onCrit?, onLethal? }`, đăng ký trong `passives/index.ts`; units.json thêm trường `"passive": "<id>"`; sim chỉ gọi qua giao diện `PassiveHost`, không import class Sim.

Ràng buộc phải giữ khi code (từ CONTEXT.md): RNG chỉ lấy từ `this.rng()`; cơ chế miễn thương mới phải thêm vào `isImmune`; mọi chỗ trừ HP địch phải qua `blockedByProtect`/`mitigate`; hồi chiêu và trạng thái passive phải nằm trong Unit để replay xác định.

Phương án dự phòng: Ho-oh -> "Regenerator" (hồi 10% maxHp khi hạ gục 1 địch) nếu Tái Sinh quá mạnh; Regigigas -> "Sturdy" (không chết 1 đòn từ máu đầy) nếu Slow Start làm đầu trận quá yếu.
