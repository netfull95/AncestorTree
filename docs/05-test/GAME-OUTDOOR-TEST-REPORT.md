---
project: AncestorTree
path: docs/05-test/GAME-OUTDOOR-TEST-REPORT.md
type: test-report
version: 1.3.0
updated: 2027-01-02
owner: "@pm"
status: review
---

# Kiểm tra bản thử ao làng và sân chơi

## Kết quả

| Kiểm tra | Kết quả | Phạm vi |
| --- | --- | --- |
| `pnpm build` | Đạt | Đã đổi Noto Serif sang font variable để sửa lỗi font Turbopack |
| `pnpm exec tsc --noEmit` | Đạt | TypeScript toàn frontend |
| ESLint các file thay đổi và file mới | Đạt, không warning | Mã outdoor, tích hợp nhân vật, Auth helper, scripts/tests |
| `pnpm test:outdoor` | 37/37 đạt | 18 test outdoor/UUID, 12 test câu cá cục bộ/ngữ cảnh/hành lễ/hình học, 7 test route với Auth/CAS cô lập |
| `node scripts/check-outdoor-db.mjs` | Đạt | Migration chạy hai lần, quyền role/RLS, database clock, 8 ghi đồng thời chỉ 1 thắng, version cũ bị từ chối |
| Kéo co | Đạt trên Chromium local | Tham gia, giữ/thả, giằng co, bong bóng đội thắng/chúc mừng; hết ván quay về trò chơi |
| Đẩy gậy | Đạt trên Chromium local | Tham gia và rời |
| Đu đôi | Đạt trên Chromium local | Tham gia, giữ nhún, thả, rời; đủ 60 giây và chơi lại được kiểm tra bằng unit test |
| Câu cá cục bộ | Đạt trên Chromium qua Tailscale | Backend giả lập 503: thả câu, đợi cắn, giữ/thả kéo, bấm cho cá vào giỏ, phóng sinh; không phát sinh POST |
| Phóng sinh | Đạt | UI giỏ cục bộ giảm đúng; unit test cả hai nguồn và chặn thả liên tiếp |
| Bơi/bắt vịt | Đạt trên Chromium local | Đi xuống ao, bơi đuổi theo, bấm một lần bắt được |
| Responsive/mobile | Đạt trên Chromium touch 390px | Ba nút đầu trang chỉ có icon, vùng chạm 44px, nhãn đọc màn hình; không có bảng ao/sân chơi ở cổng |
| Touch mô phỏng | Đạt | Joystick đã kiểm tra trước; lượt mới kiểm tra chụm hai ngón tăng khoảng zoom |
| HTTP qua IP Tailscale | Đạt từ máy chạy preview | `http://100.87.45.85:4000/game` trả HTTP 200; vào chế độ NPC và joystick touch hoạt động khi không có `crypto.randomUUID`; chưa thử từ thiết bị từ xa |
| Lỗi runtime JavaScript | Không ghi nhận trong các lượt thử | Chromium headless qua Tailscale, câu cá offline và chế độ NPC |
| Hành lễ | Đạt trên Chromium | Thắp hương, vái, quỳ lạy; thay nút chào hỏi bằng nút hành lễ |
| Camera trong nhà thờ | Đạt | 37 test gồm kiểm tra giới hạn mọi hướng; trình duyệt zoom tối đa/orbit vẫn trong gian thờ, bảng hướng dẫn đã bỏ |

## Lượt 2027-01-01: camera, nút hành động và câu cá mới

Bảng trên là kết quả ngày 2026-12-09. Lượt này chạy trên Chromium headless với API giả lập, không đụng Supabase thật.

| Kiểm tra | Kết quả | Phạm vi |
| --- | --- | --- |
| `pnpm test:outdoor` | 52/52 đạt | Thêm test camera về sau lưng, luật giật cần/kéo/đứt dây/chùng dây, chọn loài và sổ cá |
| `pnpm exec tsc --noEmit`, `pnpm build` | Đạt | Toàn frontend |
| ESLint | Đạt | `src/components/game`, `game-local-fishing.ts` và file test |
| Câu trọn lượt | Đạt | Cá chép, cá mập (màn dọc), cá đuối (màn ngang), cá chép vàng (máy tính, chuột) |
| Mất cá | Đạt | Giữ mãi khi cá quả vùng thì đứt dây; giật sớm, giật muộn và chùng dây kiểm tra bằng unit test |
| Cất cá, sổ cá, phóng sinh | Đạt | Giỏ tăng/giảm đúng, cá thả hiện rõ cạnh nhân vật |
| Nút bắt vịt, kéo co, đánh đu | Đạt | Chế độ **Thử với NPC** |
| Nhân vật trẻ em | Đạt | Cần câu khớp tay theo chiều cao |
| Lỗi runtime JavaScript | Không ghi nhận | Các lượt trên |

Chưa kiểm tra: điện thoại thật, rung khi cá cắn, nhiều người thật cùng chơi, tốc độ khung hình.

## Lượt 2027-01-02: gian thờ, hành lễ và trò chơi dân gian

Chromium headless, API giả lập, không đụng Supabase thật.

| Kiểm tra | Kết quả | Phạm vi |
| --- | --- | --- |
| `pnpm test:outdoor` | 98/98 đạt | 6 file: luật ngoài trời 18, nhịp và dàn cảnh trò dân gian 19, route 7, ngữ cảnh 27, hành lễ 9, tầm nhìn gian thờ 18 |
| `pnpm exec tsc --noEmit`, `pnpm build` | Đạt | Toàn frontend |
| ESLint | Đạt | `src/components/game`, hai thư viện luật chơi, file test game và config test |
| Gian thờ 412×891 và 340×700 | Đạt | Bàn thờ và nhân vật không bị xà che; nút và joystick không chồng nhau |
| Dừng lễ | Đạt | Cần joystick đang giữ từ trước không làm dừng lễ; đẩy mới thì dừng |
| Trọn một ván với NPC | Đạt | Kéo co 21/21, đẩy gậy 5/5, đánh đu 16/16 lần bấm trúng nhịp; không phát sinh POST |
| Phòng chung, mỗi trả lời chậm 2,5 giây | Đạt | Reducer thật chạy trong trình duyệt; nút **Dừng** bấm được ngay và rời được ván |
| Lỗi runtime JavaScript | Không ghi nhận | Các lượt trên |

**Chưa kiểm tra:** nhiều người thật cùng ván, điện thoại thật (rung, cảm giác chạm, tốc độ khung hình), trình đọc màn hình thật, mạng chậm thật.

**Giới hạn đã biết:**

- Vừa qua cửa, camera còn sát tường nên chỉ thấy đỉnh đầu và sàn; đi vào khoảng 2,5 m thì thấy rõ bàn thờ. Phòng lưu niệm cũng bị camera sát ở cửa.
- Ở ban giữa, xoay ngược 180° thì mặt nhân vật rất gần camera.
- Chó có thể che chân nhân vật; người đi lễ đứng sát cạnh có thể chỉ mờ một phần.
- Ngoài trời, zoom 20–40 m có thể xuyên tường mỏng (có từ trước).
- Thông báo nổi có thể che ba nút đầu trang.
- Bắt đầu hành lễ bằng bàn phím thì mất focus khỏi nút vừa bấm.

## Lượt 2027-01-02 (2): cầm trịch, ba keo thắng hai, âm thanh

Chromium headless, phòng chung chạy bằng reducer thật ngay trong bài test, không đụng Supabase thật. Kiểm tra trên bản local, trước khi đưa vào `main`.

| Kiểm tra | Kết quả | Phạm vi |
| --- | --- | --- |
| `pnpm test:outdoor` | 106/106 đạt | Thêm 4 test ba keo thắng hai, 3 test nhịp trống/hò, 1 test ăn mừng giữa hai keo |
| `pnpm exec tsc --noEmit`, ESLint phần game, `pnpm build` | Đạt | |
| Trọn một ván kéo co 2–1 | Đạt | Giữ chỗ giữa các keo, hết ván mới rời; đúng lời và số chấm từng keo |
| Cầm trịch | Đạt | Cả hai sân: giơ cờ, hạ cờ đánh trống, chỉ về bên thắng |
| Trống khớp nhịp "dô!" | Lệch 3–5 ms | Đo thời điểm phát trong game |
| Độ to theo khoảng cách, tắt/bật tiếng | Đạt | Ở cổng: 0; cách 5 m: 0,8; tắt thì không phát thêm âm nào |
| Mức âm | Đạt | Dựng âm thanh offline: đỉnh 0,88, không vỡ tiếng |
| Màn hình 320 px và 412 px | Đạt | Thanh thế trận không tràn chữ, bốn nút đầu trang không chồng nhau |

**Chưa kiểm tra:** chưa ai nghe thử bằng tai, nhất là tiếng hò tổng hợp; loa điện thoại thật; iPhone đang gạt chế độ im lặng; nhiều người thật cùng ván.

**Giới hạn đã biết:** dev server trên máy này trả 503 cho `/api/game/outdoor` (2027-01-02), Production trả 200. TODO: chưa tìm nguyên nhân. Thử kéo co trên dev server thì chọn **Thử với NPC**.

## Kiểm tra bổ sung nhãn và lỗi Next.js

- Nhãn ngoài trời lấy khoảng cách từ nhân vật, không từ camera; Html bật raycast occlusion theo vật thể thực trong scene. Chromium đã kiểm tra nhãn xuất hiện khi đến gần, mất khi đi xa, không còn nhãn ngoài trời trong gian thờ.
- Phiên Chromium khách sau sửa không còn request gallery 401 hoặc outdoor 503 khi đứng tham quan ở cổng. Không ghi nhận runtime error hoặc bảng Issues của Next; còn cảnh báo deprecation `THREE.Clock` từ thư viện và GPU readback của Chromium software renderer.
- Gallery 3D và panel chỉ tải dữ liệu khi tài khoản đủ quyền; server vẫn kiểm tra quyền như trước.
- Outdoor chỉ polling khi ở gần sân chơi/xuống nước hoặc đang trong ván; lỗi kết nối có backoff 5–30 giây. HTTP 503 vẫn được trả đúng khi Supabase/RPC chưa sẵn sàng, không giả lập backend đã triển khai.

## Cách cô lập dữ liệu

- Bộ test outdoor dùng config `.mts` riêng, không tải `.env`.
- Test route dùng mock Auth và adapter compare-and-swap, không đăng nhập tài khoản thật.
- Migration được thử trong container PostgreSQL 17 mới, không mở cổng, không mount volume, không dùng database Supabase hiện có.
- Kiểm tra trình duyệt chặn request/WebSocket tới Supabase thật, dùng chế độ **Thử với NPC**. Vì vậy kết quả UI không được hiểu là đã thử multiplayer trên project đích.
- Điều hướng UI bằng bàn phím; thông tin vị trí chỉ được đọc để điều khiển bước thử, không thêm API teleport hoặc bypass vào sản phẩm.

## Giới hạn và việc còn lại

- Chưa áp migration hoặc kiểm tra hai tài khoản trên Supabase đích.
- Chưa deploy Vercel hay xác minh cấu hình runtime/biến của project đích. Font Turbopack đã được sửa; giữ build command mặc định.
- Chưa kiểm tra tải nhiều người, iOS/Android thật hoặc benchmark FPS. Touch/viewport mô phỏng không thay thế thiết bị thật.
- `pnpm lint` toàn repo vẫn báo 6 lỗi cũ, 32 warnings, nằm ngoài phần mở rộng: admin duplicates/events/feed/import, settings/profile, use-backup-schedule.
- `pnpm test` mặc định đã gặp lỗi Vitest/Vite ESM trước công việc này. Bộ MFA cũ còn thao tác Auth thật; không chạy bộ đó trên production để xác minh phần outdoor.

## Tài liệu liên quan

- [Thiết kế và trạng thái](../04-build/GAME-OUTDOOR-EXPANSION-SPEC.md).
- [Chạy thử và chuẩn bị deploy](../04-build/GAME-OUTDOOR-DEPLOY.md).
