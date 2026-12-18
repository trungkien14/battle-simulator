# Learning (DevOps / MLOps)

## (1) Cấu hình & biến môi trường
- Data-driven config & asset bundling: `config-driven deployment`, `JSON schema validation`, `static asset bundling`, `base64 embedding`, `sprite atlas packing`, `config vs code constant`, `config drift`, `single source of truth`, `docs-as-code`, `derived value vs config`, `dead config`, `unused export lint (knip, ts-prune)`, `tunable constants externalization`, `docs drift check`, `config change audit`, `git blame on config`, `parameter ramp (start/end value)`, `half-applied change`, `wiring check (grep/lint no-unused)`, `dead code removal`, `behavior change regression (golden replay)`, `rollback granularity`, `code constant vs runtime config`, `atomic revert (git revert)`, `source of truth drift`, `ticket-to-commit traceability`, `release notes vs actual diff`

## (2) Build & CI
- Type-checking gate: `CI pipeline gate`, `static type checking`, `fail-fast build`, `pre-merge check`
- UI bundle & viewport gate: `E2E smoke test`, `viewport matrix`, `OTA update (EAS Update)`, `bundle size budget`

## (3) Release & rollback
- Contract & visual regression, feature flag: `contract testing`, `visual regression testing`, `canary release`, `feature flag rollback`, `kill switch`, `runtime vs build-time flag`, `feature removal`, `flag/config cleanup`, `blast radius of a removal`, `rollback via git revert`, `client-side flag`, `flag default state`, `flag lifecycle (cleanup)`, `compile-time flag`, `safe fallback to previous behavior`, `per-feature kill switch`, `cache invalidation key`, `versioned cache busting`

## (4) Bảo mật vận hành (DevSecOps) — nguồn: báo cáo SAST (Checkmarx) + DAST (HCL AppScan)
- SAST/DAST trong CI & triage: `SAST`, `DAST vs SAST coverage`, `quality gate (fail on High)`, `triage / false positive`, `result state (To Verify, Not Exploitable)`, `baseline vs new findings`, `exclude vendor/minified`, `SARIF export`, `security debt backlog`, `authenticated scan (recorded login)`; fix: `re-scan sau khi sửa (re-explore + test)`, `ưu tiên theo mức H > M > L`
- SCA & thư viện bên thứ ba: `SCA`, `SBOM (CycloneDX)`, `CVE/CVSS`, `CVSS 3.1 vs 4.0`, `lockfile pinning`, `vendored vs package manager`, `Dependabot/Renovate`, `prototype pollution`, `software supply chain`, `component fingerprinting`, `patch SLA`, `version disclosure`; fix: `upgrade to latest stable`, `replace EOL component`, `vendor patch`
- Validate đầu vào: `output encoding`, `allowlist validation`, `path canonicalization`, `SSRF egress allowlist`, `open redirect allowlist`, `WAF virtual patching`, `CSP`, `NoSQL injection`, `typed binding / parameterized query`, `input type enforcement`; fix: `cast param về đúng kiểu (string)`, `query object thay vì chuỗi`, `escape user input`, `reject null byte/dấu nháy sau decode`, `kiểm range & type`, `giá trị phải thuộc tập đã phát cho client`, `validate/sanitize Host header`
- Cookie, session, header & truyền tải: `Secure/HttpOnly/SameSite`, `SameSite Lax/Strict`, `anti-forgery token`, `HSTS`, `security headers`, `TLS termination at reverse proxy`, `TLS everywhere / HTTP->HTTPS redirect`, `session fixation (đổi session ID sau login)`, `clickjacking (X-Frame-Options)`, `OIDC authorization code + PKCE`, `redirect_uri allowlist`, `CORS allowlist`, `COOP/COEP/CORP (cross-origin isolation)`, `nosniff`, `Referrer-Policy`, `rel=noopener`, `Host header validation / ForwardedHeaders`, `cache poisoning`; fix: `SSL + POST body cho dữ liệu nhạy cảm`, `tạo session mới sau login, hủy session cũ`, `cookie phụ ngẫu nhiên đối chiếu session`, `SameSite=Strict hoặc Lax + Secure qua HTTPS`, `Access-Control-Allow-Origin chỉ site tin cậy (không cần thì bỏ)`, `COEP require-corp`, `COOP same-origin`, `CORP same-origin/same-site`, `rel="noopener noreferrer"`, `X-Frame-Options DENY/SAMEORIGIN`, `CSP default-src + frame-ancestors (hoặc script-src + object-src), cấm unsafe-inline/unsafe-eval (nonce/hash chỉ tạm thời)`, `X-Content-Type-Options nosniff`, `Referrer-Policy strict-origin-when-cross-origin`, `autocomplete=off cho ô mật khẩu`
- Bí mật & mật mã: `secret scanning (gitleaks, trufflehog)`, `secret manager / env injection`, `git history purge`, `password hashing (Argon2, bcrypt, PBKDF2)`, `key rotation`, `CSPRNG`
- Log, lỗi & lộ dữ liệu: `log redaction/masking`, `PII in logs`, `log injection (CRLF)`, `structured logging`, `audit trail`, `global exception middleware (ProblemDetails)`, `DTO projection`, `data classification`, `verbose error leakage`, `custom error page`, `response header stripping (Server, X-Powered-By)`, `internal IP disclosure`, `information disclosure`; fix: `debug=false ở production`, `tắt thông báo lỗi chi tiết`, `bỏ Server/X-Powered-By (IIS, nginx, Apache)`, `xóa IP nội bộ/email khỏi HTML/JS/comment`, `bỏ logic nghiệp vụ/bảo mật khỏi client`, `cài patch`
- Bề mặt API & cạn tài nguyên: `API inventory / shadow API`, `OpenAPI drift check`, `rate limiting`, `request size & timeout limit`, `ReDoS (regex timeout)`, `resource exhaustion`, `mobile root detection`
- Đồng thời & tài nguyên: `race condition`, `thread-safe singleton / DI lifetime`, `connection/handle leak`, `transaction scope (rollback)`, `load test`

## (5) Tái lập kết quả & versioning (MLOps)
- Seeded PRNG & deterministic simulation: `deterministic RNG`, `reproducibility`, `seed management`, `simulation replay`, `run manifest`, `fixed-timestep state decay`, `weighted sampling`, `RNG call-count invariance`, `golden-file replay test`, `wall-clock vs simulation clock`, `fixed-timestep accumulator`, `presentation vs state separation`, `paired A/B run with fixed seeds`, `win-rate regression gate`, `stateless derived flag vs latched state`, `RNG stream isolation`, `map-gen vs gameplay seed separation`, `multi-scenario A/B evaluation`, `hyperparameter sensitivity sweep`, `threshold hysteresis tuning`

## (6) Logging, monitoring & debug
- Render performance & frame budget: `FPS profiling`, `frame budget`, `JS thread bottleneck`, `client telemetry`, `imperative SkPicture batching`, `SkPath allocation & GC pressure`, `load shedding / event capping`, `offscreen rasterization cache`, `per-tick CPU budget`, `tail-latency spike smoothing`
- Headless profiling & latency percentiles: `profiling`, `instrumentation overhead (probe vs raw)`, `p95/p99 tail latency`, `baseline vs treatment`, `microbenchmarking vs production runtime (V8 vs Hermes)`, `structured telemetry export (JSON/CSV)`, `scale/load testing (100v100)`, `artifact output directory`, `hot path optimization`, `algorithmic complexity O(N^2) vs O(N)`, `spatial grid O(1) lookup`, `per-tick cache / loop-invariant hoisting`, `stale data vs accuracy trade-off`, `before/after benchmark with same seed`
- Read-only state introspection: `observability`, `read-only accessor`, `observer effect`, `debug overlay vs structured logs`, `metrics counters`, `snapshot-diff attribution vs call-site hook`
- Chống dao động trạng thái: `flapping detection`, `minimum dwell time / hold-down timer`, `alert dampening (for:/keep_firing_for)`, `break-glass override`, `circuit breaker state`

## Câu hỏi (phân loại theo chủ đề; đã gộp câu trùng ý)

### (1) Cấu hình & biến môi trường
- Khi thay đổi tham số trong file cấu hình JSON ở production, làm thế nào kiểm tra schema trước khi deploy để tránh crash lúc runtime?
- Việc nhúng asset dạng base64 trực tiếp vào bundle code ảnh hưởng gì đến kích thước artifact build và thời gian khởi động container/app?
- Khi một tham số vừa nằm trong file cấu hình vừa có ngưỡng hardcode trong code, làm sao phát hiện lệch giữa hai nơi trước khi deploy?
- Khi tài liệu chứa số liệu tính tay từ file cấu hình, bước nào trong CI tự phát hiện tài liệu lệch so với nguồn sau mỗi lần đổi cấu hình?
- Một hằng số cấu hình được khai báo và export nhưng không nơi nào dùng thì bước nào trong CI phát hiện được?
- Khi gỡ một hành vi khỏi hệ thống nhưng giữ lại hằng số/hàm liên quan, bước nào trong CI phát hiện mã chết và đảm bảo bản release không còn đường chạy cũ?
- Khi trạng thái ghi trong tài liệu theo dõi công việc lệch với code đã merge, quy trình CI/release nào tự phát hiện và chặn lệch này?

### (2) Build & CI
- Tại sao bước `tsc --noEmit` cần chạy như một gate bắt buộc trong CI thay vì chỉ dựa vào kiểm tra trên máy dev trước khi build bundle?
- Nếu typecheck pass nhưng chưa có test runtime cho module render/VFX, bước kiểm chứng nào trong pipeline CI/CD giúp giảm rủi ro lỗi khi release?
- Khi chỉ sửa giao diện client mà không đụng native code, cơ chế OTA update giúp phát hành và rollback nhanh hơn build store truyền thống như thế nào?
- Trong CI cho ứng dụng mobile, cần kiểm thử trên ma trận kích thước màn hình (viewport matrix) nào để tránh lỗi tràn hoặc che khuất nút bấm khi release?

### (3) Release & rollback
- Khi một công tắc tính năng đổi được lúc đang chạy (không cần build lại), cần log/metric gì để điều tra sự cố biết ai bật/tắt nó và lúc nào?
- Khi hai service hoặc module tách rời dùng chung một hằng số thời gian/tọa độ, kiểm thử hợp đồng (contract test) trong CI ngăn lỗi lệch pha lúc release như thế nào?
- Nếu một bản release mới gây lỗi hiển thị hoặc hiệu năng trên thiết bị người dùng mà không báo lỗi compile, cơ chế canary hoặc feature flag giúp rollback nhanh ra sao?
- Khi đổi cân bằng chỉ cần sửa một hằng số trong code (không nằm trong file cấu hình), cách nào rollback đúng thay đổi đó mà không phải build lại toàn bộ?
- Khi thêm cờ bật/tắt chỉ chạy phía client, cần quy ước nào về giá trị mặc định và thời điểm gỡ cờ để không tích tụ cờ chết sau nhiều release?
- Khi thêm tính năng mới sau một công tắc build-time có hành vi cũ làm đường lui, quy trình release cần kiểm tra gì để chắc tắt công tắc thật sự trả về đúng hành vi trước đó?

### (4) Bảo mật vận hành
SAST/DAST & triage
- Khi báo cáo SAST có hàng nghìn phát hiện (phần lớn Low/Info), quality gate trong CI nên chặn theo tiêu chí nào để không tê liệt release mà vẫn không bỏ lọt High?
- Làm sao phân biệt phát hiện mới với phát hiện cũ giữa hai lần quét để chỉ chặn merge khi có lỗi mới?
- Kết quả SAST (mã nguồn) và DAST (ứng dụng đang chạy) chỉ trùng một phần: làm sao gộp hai nguồn vào một danh sách theo dõi để không xử lý trùng hoặc sót?

SCA & thư viện bên thứ ba
- Thư viện JS chép thẳng vào thư mục tĩnh không qua package manager thì quy trình nào phát hiện CVE mới và nâng cấp khi không có lockfile?
- Cảnh báo nằm trong file `.min.js` của bên thứ ba nên loại trừ hay nâng cấp thư viện, và ghi quyết định đó ở đâu để audit?
- Khi quét động báo phiên bản Nginx đang chạy có CVE, quy trình nào xác nhận bản đang chạy thật, vá trong thời hạn bao lâu, và có nên ẩn thông tin phiên bản không?

Validate đầu vào
- Để chặn SSRF khi chatbot gọi URL ngoài, ngoài allowlist trong code thì lớp mạng nào (egress firewall, proxy) cần cấu hình thêm?
- Khi xuất báo cáo theo tham số `type` do người dùng gửi, cần chuẩn hóa đường dẫn thế nào và log gì để phát hiện thử path traversal?
- Với lỗi NoSQL Injection ở một form, ngoài sửa code thì bước nào trong pipeline (DAST định kỳ, test tự động) giúp phát hiện lỗi cùng loại ở endpoint khác trước khi release?

Cookie, session, header & truyền tải
- Ứng dụng chạy sau reverse proxy kết thúc TLS thì cờ `Secure` và HSTS nên cấu hình ở tầng nào để không lệch giữa các môi trường?
- Cách nào kiểm tra tự động sau deploy rằng response thật có đủ header bảo mật (HSTS, CSP, X-Frame-Options)?
- Khi trang đăng nhập của IdP chạy HTTP, lộ trình chuyển sang HTTPS cần những bước nào (chứng chỉ, redirect, cập nhật `redirect_uri`, cookie `Secure`) để không làm hỏng luồng đăng nhập đang chạy?
- Sau khi bật HTTPS, cách nào kiểm tra tự động rằng không còn request đăng nhập nào đi qua HTTP thuần?
- Để tránh session fixation, hệ thống phải đổi session ID ở thời điểm nào của luồng OIDC, và log/metric nào xác nhận việc đó xảy ra?
- Cấu hình CORS và các header COOP/COEP/CORP nên quản lý ở reverse proxy hay ở ứng dụng, và kiểm tra thế nào để môi trường test/prod không lệch nhau?

Bí mật & mật mã
- Mật khẩu đã commit vào repo thì sau khi chuyển sang secret manager cần xử lý thế nào với lịch sử git và với chính mật khẩu đó?
- Quy trình xoay vòng mật khẩu/khóa DB cần những bước nào để không gây gián đoạn dịch vụ đang chạy?

Log, lỗi & lộ dữ liệu
- Làm sao thiết lập redaction ở tầng logging để token/PII không vào log tập trung, và kiểm thử rằng nó hoạt động?
- Log nhạy cảm đã lỡ vào hệ thống log tập trung thì xử lý thu hồi/xóa và đánh giá ảnh hưởng thế nào?
- Lỗi ứng dụng lộ thông tin ở các endpoint đăng nhập/OIDC thì cần cấu hình trang lỗi và log phía server ra sao để vẫn điều tra được sự cố mà không lộ chi tiết cho người dùng?

Bề mặt API & cạn tài nguyên
- Khi quét ra hơn một nghìn endpoint không có tài liệu, quy trình nào đồng bộ inventory API với OpenAPI và phát hiện endpoint "bóng" sau mỗi release?
- Rate limit và timeout nên đặt ở gateway hay ở ứng dụng, và metric nào cho biết đang bị lạm dụng?

Đồng thời & tài nguyên
- Dịch vụ singleton dùng trạng thái chung bị cảnh báo thread-safety thì dấu hiệu nào trên monitoring giúp phát hiện race condition ở production?
- Rò rỉ kết nối/handle thể hiện ở metric nào (pool đầy, số connection tăng) và đặt ngưỡng cảnh báo ra sao?

### (5) Tái lập kết quả & versioning (MLOps)
- Trong pipeline ML/simulation, tại sao phải cô lập luồng RNG theo từng thành phần thay vì dùng chung một `Math.random()` toàn cục?
- Khi nâng cấp phiên bản logic tính toán (như thêm passive aura mới), cần version những thành phần nào để vẫn tái lập được kết quả cũ?
- Nếu kết quả mô phỏng phụ thuộc cả seed lẫn một cờ cấu hình, cần lưu thông tin nào cùng mỗi lần chạy để tái lập chính xác về sau?
- Khi đổi số lần gọi RNG trong mô phỏng, bước nào trong CI phát hiện kết quả replay cũ không còn khớp?
- Khi thời gian mô phỏng và thời gian thật tách rời, cần ghi log/metric nào để phát hiện mô phỏng chạy lệch nhịp trên máy cấu hình thấp?
- Khi một bản tối ưu hiệu năng đổi nhẹ kết quả mô phỏng (dữ liệu lệch 1 tick), cần quy ước nào về golden replay/ngưỡng sai số để CI không báo lỗi giả mà vẫn bắt được regression thật?
- Sau khi chỉnh một hệ số cân bằng, cần chạy bao nhiêu seed và so sánh chỉ số nào giữa bản cũ và bản mới để chặn một bên thắng áp đảo trước khi release?
- Khi một cờ trạng thái được suy ra lại mỗi tick thay vì lưu một lần, việc khởi động lại/tua lại (replay) từ giữa chừng có lợi và có rủi ro gì so với cờ đã chốt?

### (6) Logging, monitoring & debug
Render performance & frame budget
- Khi thêm nhiều node đồ họa vào màn hình, làm sao thu thập chỉ số frame drop/FPS từ thiết bị thật để phát hiện nghẽn cổ chai sau release?
- Cần đặt ngưỡng cảnh báo (alert threshold) cho độ trễ khung hình như thế nào để cân bằng giữa chất lượng hiển thị và tính ổn định trên thiết bị cấu hình thấp?
- Khi cache lớp tĩnh bằng bộ nhớ đệm offscreen (rasterize), cần theo dõi chỉ số bộ nhớ GPU/RAM và chiến lược thu hồi nào để tránh OOM trên thiết bị yếu?
- Khi đặt ngưỡng ngân sách xử lý mỗi chu kỳ (rate limit / per-tick budget) để làm phẳng p99 latency, cần log metric hàng đợi nào để phát hiện quá tải kéo dài?

Headless profiling & latency percentiles
- Khi đo hiệu năng bằng probe (instrumentation), tại sao phải tách lượt đo thô (baseline) và lượt gắn probe để tránh sai lệch p95/p99 latency?
- Khi tối ưu hiệu năng từ kết quả profiling, cần thiết lập so sánh baseline vs treatment với cùng seed và cấu hình như thế nào để chứng minh thay đổi thực sự giảm tail latency?
- Khi script benchmark/profiling tự xuất file JSON và CSV ra thư mục tạm, cần quy ước đường dẫn và dọn dẹp thế nào trong CI để tránh phình artifact hoặc ghi nhầm vào repo?
- Sau khi tối ưu một hàm nóng, cần theo dõi metric/dashboard nào (p95/p99 mỗi tick, theo kích cỡ trận) để phát hiện hiệu năng thụt lại ở các bản release sau?
- Khi tăng tải kiểm thử mô phỏng lên 100v100, những chỉ số nào trong báo cáo giúp phân biệt nghẽn thuật toán theo số lượng thực thể với chi phí cố định mỗi tick?

Read-only state introspection
- Khi cần đếm số liệu của một hệ thống có hàng chục điểm gây ra sự kiện rải rác, chèn bộ đếm vào từng điểm hay đối chiếu trạng thái giữa các mốc thì ít sót hơn, và số liệu có thể lệch ở đâu?
- Khi chi phí đối chiếu trạng thái mỗi chu kỳ tăng theo bình phương số thực thể, cần theo dõi metric nào (p99 mỗi tick theo kích cỡ trận) để phát hiện trước khi release?
- Khi cần xem trạng thái nội bộ của hệ thống đang chạy mà không làm đổi hành vi của nó, nên dùng cơ chế nào (log, metric, endpoint chỉ đọc) và chi phí đo ảnh hưởng gì?

Chống dao động trạng thái
- Alert bật/tắt liên tục quanh ngưỡng thì nên chọn thời gian giữ tối thiểu bao lâu, và đo thiệt hại do báo trễ thế nào?
- Cơ chế khóa chống dao động cần điều kiện phá khóa khẩn cấp nào để không che mất sự cố thật?
