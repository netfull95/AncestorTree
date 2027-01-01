---
project: AncestorTree
path: docs/04-build/GAME-OUTDOOR-DEPLOY.md
type: deployment-guide
version: 1.3.0
updated: 2027-01-02
owner: "@pm"
status: review
---

# Bản thử ao làng và sân chơi — Vercel + Supabase

## Chạy bản thử

Trong `frontend/`, chạy `pnpm dev`, mở `/game`, chọn nhân vật và **Vào thăm nhà thờ**. Từ cổng nhìn vào, ao nằm bên trái, sân chơi bên phải; đi bằng lối ngoài tường qua cổng chính.

Cổng mặc định là **4000**: `http://localhost:4000/game`. Preview qua Tailscale hiện dùng `http://100.87.45.85:4000/game`; máy chủ phải đang chạy và thiết bị truy cập phải kết nối Tailscale. Phiên chơi hỗ trợ HTTP qua IP bằng UUID v4 từ `crypto.getRandomValues` khi trình duyệt không cung cấp `crypto.randomUUID`.

- **Thử với NPC**: chạy toàn bộ luật chơi trên trình duyệt, không cần migration hay đăng nhập; đây là phiên riêng của máy đó.
- **Chơi chung**: dùng tài khoản đăng nhập hiện có và backend Supabase. Chọn **Đăng nhập** quay lại `/game` sau khi đăng nhập. Khách vẫn có thể đứng xem.
- Backend chưa được cấu hình hoặc chưa áp migration: giao diện báo chưa kết nối được, vẫn cho chủ động chọn thử với NPC. Không tự chuyển phiên chơi chung thành phiên riêng.

Nhãn trò chơi chỉ hiện trong 8 m quanh nhân vật, bị che bởi vật thể 3D; bong bóng kết quả có phạm vi 12 m và cũng bị che. Bảng tùy chọn chỉ hiện khi tới hoạt động tương ứng. Nút tròn **Xem** đổi thành hành động của nơi đang đứng (Câu cá, Bắt vịt, Kéo co…); trong gian thờ chỉ có Thắp hương/Vái/Quỳ lạy. Mobile thu gọn bốn nút đầu trang thành icon. Không tự hiện bảng hướng dẫn hành lễ; nội dung ý nghĩa mở bằng nút nhỏ cạnh cụm hành lễ hoặc phím E. Camera ở trong gian thờ được giới hạn trong tường và dưới xà; cột và người đứng chắn thì mờ đi.

## Cách chơi

| Hoạt động | Thao tác |
| --- | --- |
| Kéo co | Đến gần, chọn tham gia; tự xếp đội ít người thật hơn; giữ nút ra sức, thả nút tạm dừng động tác. Vòng tròn khép vào nút báo nhịp "dô!". Ba keo thắng hai, giữ chỗ đến hết ván |
| Đẩy gậy | Vào thay NPC; giữ nút để thực hiện động tác, cùng nhịp "dô!" như kéo co |
| Đối kháng | Mỗi keo kéo co hoặc ván đẩy gậy 20–40 giây, kết quả chung cho mọi người; hết ván chọn tham gia lại. Nội bộ: kết quả ngẫu nhiên, bấm đúng nhịp không làm dễ thắng hơn; không đưa điều này vào giao diện |
| Âm thanh | Trống và tiếng hò ở sân kéo co, đẩy gậy; nút loa ở hàng nút trên cùng để tắt |
| Đu đôi | Giữ nút nhún lấy đà; thả thì đà giảm dần. Đủ 60 giây từ lúc nhận chỗ thì rời lượt, muốn tiếp phải bấm lại nút Đánh đu đôi |
| Hành lễ | Trong gian thờ: Thắp hương (phím 1), Vái (2), Quỳ lạy (3), ý nghĩa (E). Nhân vật tự tới chiếu và quay về ban thờ; di chuyển để dừng |
| Bơi | Đi xuống bậc đá hoặc qua bờ cỏ vào ao; WASD/joystick để bơi và lên bờ |
| Bắt vịt | Bơi đến gần, bấm Bắt vịt một lần; ôm ngắn rồi thả lại ao |
| Câu cá | Vào chỗ câu, thả câu. Phao chìm hẳn thì giật cần, giữ nút để kéo, cá vùng thì thả tay. Bấm **Cho vào giỏ** để cất |
| Phóng sinh | Đến sàn phóng sinh, chọn cá trong giỏ hoặc cá chuẩn bị sẵn |

Không hiện số giây đếm ngược; thời lượng ván vẫn chạy bên trong. Hết ván kéo co hoặc đẩy gậy, nhân vật đứng tại chỗ vài giây để xem bên thua bị kéo qua vạch và bên thắng ăn mừng. Camera ở sau lưng nhân vật; kéo để nhìn quanh, thả tay thì về sau lưng. Cuộn chuột hoặc chụm hai ngón để zoom out, tối đa 40 m.

Nút **Dừng cuộc chơi** trả chỗ cho NPC. Đầy người thật thì đứng xem và tự thử lại; không có hàng chờ. Khi cửa sổ mất focus, thao tác giữ được thả để tránh kẹt nút.

## Frontend và backend đã có

- Cảnh và UI: `frontend/src/components/game/temple-scene/outdoor/`.
- Luật dùng chung cho chế độ riêng và server: `frontend/src/lib/game-outdoor.ts`.
- API: `GET` và `POST /api/game/outdoor`.
- Migration: `frontend/supabase/migrations/20261209000025_game_outdoor.sql`.
- Postgres giữ trạng thái phòng `village`; RPC `game_outdoor_read` cung cấp thời gian database, `game_outdoor_commit` dùng version để cập nhật nguyên tử.
- Chỗ chơi đối kháng/đu và kết quả chung do server quyết định. Câu cá, giỏ và phóng sinh dùng `game-local-fishing.ts` trên máy; không gửi lệnh hoặc hoạt ảnh câu lên server. Nhánh câu cá cũ của API được giữ để tương thích, UI mới không dùng.
- API chỉ trả tên hiển thị/chỗ chơi công khai và thông tin phiên của người gọi; không trả khóa tài khoản/phiên của người khác.
- Danh tính ghi dữ liệu lấy từ phiên Supabase Auth; không nhận user ID do client tự gửi. Bảng và RPC chỉ cho `service_role`, có RLS, không cho client gọi trực tiếp.
- Chuyển động nhân vật tiếp tục dùng Supabase Realtime hiện có. Trạng thái hoạt động lấy snapshot khoảng 1,5 giây/lần; không ghi từng frame vào Postgres.
- Không cần chạy một game server thường trực trong Vercel Function. Ván/NPC được tiếp tục từ đồng hồ chung khi có người xem.

## Thông số bản thử cần người dùng duyệt khi tinh chỉnh

Các giá trị sau là mặc định triển khai, **không phải quyết định sản phẩm đã được xác nhận riêng**:

- Đẩy gậy 1 đấu 1; 5 vịt. Theo yêu cầu mới: một cụ già câu cá, một NPC bơi ếch đuổi vịt, một nữ trung niên phóng sinh; người chơi câu ở vị trí riêng trên máy.
- Đu: 60 giây tính theo từng người; người còn lại có thể tiếp tục lượt của mình. Đà đu chịu tác động của cả hai người/NPC.
- Hết ván đối kháng giải phóng chỗ (kéo co: khi một đội đủ hai keo); người thật chọn chơi lại, NPC lấp chỗ.
- Khi hai đội ngang số người thật, xếp đội xanh trước; không xếp hàng khi đầy.
- Câu cá: 12 loài, 4 cấp. Cá cắn sau 3–8 giây, có 1,6–2,6 giây để giật cần, giữ kéo tổng cộng 3,5–7 giây tùy loài; căng dây quá mức thì đứt, để chùng 6 giây thì cá thoát. Chỉnh trong `game-local-fishing.ts`.
- Giỏ cục bộ tối đa 20 cá, mất khi tải lại/đóng game. Sổ cá lưu trong `localStorage` của trình duyệt. Phiên chơi chung được thu hồi sau 30 phút không hoạt động.
- Mất kết nối 15 giây thì NPC nhận lại chỗ. Chế độ dùng chung là một phòng nhỏ, tối đa 128 phiên còn hiệu lực.
- Thông số và kiểm thử ở `game-outdoor.ts`; không dùng các số này như mô tả quy mô production đã đo.

## Các bước deploy bằng dashboard

1. **Đưa bản mới lên GitHub.** Vercel Production lấy từ `main`: push `main` là tự deploy. Bản 2027-01-02 (commit `37ee3d8`) đã vào `main` và lên Production. Bản này không thêm migration hay biến môi trường. Các file cấu hình riêng và cache Supabase đang có thay đổi không thuộc phạm vi bản này.
2. **Chuẩn bị Supabase đang dùng cho ứng dụng.** Với project có dữ liệu, đối chiếu migration đã có. Mở SQL Editor, chạy nội dung migration `frontend/supabase/migrations/20261209000025_game_outdoor.sql` nếu chưa áp dụng. Project mới cần schema nền từ các migration trước; migration 25 riêng lẻ không tạo Auth profiles và toàn bộ ứng dụng. Không reset database đang dùng.
3. **Import repository vào Vercel.** Chọn nhánh chứa bản mới, Framework `Next.js`, Root Directory `frontend`. Giữ Install Command `pnpm install --frozen-lockfile`, Build Command `pnpm build`, Output `.next`. Chọn Node 22.x (Next.js yêu cầu tối thiểu 20.9).
4. **Thêm biến trong Vercel → Settings → Environment Variables**, cho cả Preview/Production cần dùng:

   | Biến | Nguồn / mục đích |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL của đúng Supabase project |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/public API key của cùng project |
   | `SUPABASE_SERVICE_ROLE_KEY` | Service role key, chỉ dùng ở server; không thêm tiền tố `NEXT_PUBLIC_` |
   | `CRON_SECRET` | Chuỗi ngẫu nhiên do bạn tạo cho `/api/cron` đã cấu hình trong `vercel.json` |

5. **Deploy Preview.** Vercel chạy frontend và các route `/api/*`; Supabase cung cấp database/Auth/Realtime. Không cần một service Node riêng. Nếu thêm/sửa biến sau build, redeploy để frontend nhận các biến public mới.
6. **Cấu hình Supabase → Authentication → URL Configuration.** Site URL là domain production. Thêm URL reset mật khẩu `https://<domain>/reset-password`; thêm URL tương ứng của preview nếu thử email reset ở preview. Ứng dụng hiện dùng đăng nhập đang có, không tự thêm OAuth provider mới.
7. **Kiểm tra trước khi đưa lên production:** mở `/game` trên máy tính/mobile; mở `/api/game/outdoor` phải trả HTTP 200 với `available: true`; đăng nhập hai tài khoản ở hai trình duyệt và cùng tham gia một ván. Kiểm tra giữ/thả, kết quả chung, rời/chơi lại; thử câu cá cục bộ và hành lễ. Nếu API trả 503, kiểm tra đúng project, service role key và hai RPC migration 25 trước khi publish.
8. **Đưa bản đã kiểm tra lên production** bằng nhánh production đã chọn hoặc chức năng promote deployment của Vercel, rồi lặp lại bước kiểm tra trên domain thật.

Lượt 2027-01-02 push `sync/upstream` trước, sau đó đưa vào `main` theo yêu cầu người dùng; Vercel đã deploy xong.

## Chuẩn bị Supabase

**Project mới chưa có bảng:** dùng [hướng dẫn khởi tạo Supabase](SUPABASE-FRESH-SETUP.md)
và file `frontend/supabase/bootstrap/ancestortree-fresh.sql` để tạo toàn bộ schema một lần.
Migration 25 riêng lẻ không đủ cho đăng nhập và các tính năng còn lại của ứng dụng.

1. Xác minh đúng project và môi trường thử nghiệm. Trạng thái migration của project đích **chưa được kiểm tra trong phiên này**.
2. Dự án cần schema nền và đăng nhập hiện có. Đối chiếu migrations đã áp dụng; không chạy lại hoặc reset toàn bộ database.
3. Áp migration `20261209000025_game_outdoor.sql` trên môi trường thử nghiệm trước. Migration chỉ thêm bảng/RPC mới; không sửa dữ liệu gia phả.
4. Kiểm tra `game_outdoor_read` và `game_outdoor_commit` chỉ được gọi bằng server role; `anon`/`authenticated` không có quyền trực tiếp lên bảng/RPC.
5. Kiểm tra hai tài khoản cùng tham gia trên hai trình duyệt, cùng kết quả và không chiếm trùng chỗ. Phần này cần project đích sau khi migration được áp dụng.

## Chuẩn bị Vercel

- **Root Directory:** `frontend`.
- Framework Next.js theo `frontend/vercel.json`; build `pnpm build`, install `pnpm install --frozen-lockfile`, output `.next`.
- `packageManager` đã pin `pnpm@10.30.3`, đúng phiên bản dùng để kiểm tra local.
- Next.js hiện tại yêu cầu Node `>=20.9.0`. TODO: xác minh Node runtime đã chọn trên project Vercel trước khi publish.
- Cấu hình trên dashboard các biến hiện được code sử dụng: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Giá trị lấy từ project đích; tài liệu này không chứa giá trị. `SUPABASE_SERVICE_ROLE_KEY` chỉ được dùng ở server. Thêm `CRON_SECRET` cho lịch `/api/cron` hiện có.
- Web Vercel phải không bật các chế độ Docker/Electron/Desktop. Không tạo hoặc sửa `.env` để làm bước này.
- Deploy preview trước, kiểm tra `/game` và `/api/game/outdoor`, rồi mới chuyển bản đã kiểm tra lên production.
- Tài liệu/spec cũ có yêu cầu Google-only, còn code hiện tại cho khách tham quan và tài khoản đã đăng nhập chơi chung. TODO: chốt chính sách đăng nhập trước khi công bố production; bản này dùng cơ chế đăng nhập hiện có.

## Kiểm tra

Tại `frontend/`:

```bash
pnpm exec tsc --noEmit
pnpm test:outdoor
pnpm build
```

`test:outdoor` dùng config ESM riêng, không tải `.env` và không gọi Supabase thật. Bao gồm kiểm thử luật chơi và API với adapter Auth/CAS cô lập.

Kiểm thử PostgreSQL riêng (không kết nối project Supabase):

```bash
docker run --rm -d --name ancestortree-outdoor-test -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine
node scripts/check-outdoor-db.mjs
docker stop ancestortree-outdoor-test
```

Container chỉ dùng dữ liệu test, không publish cổng và không mount volume. Script kiểm tra migration chạy lại được, quyền role, thời gian database, 8 ghi đồng thời chỉ 1 thành công và từ chối version cũ.

Lint toàn repository hiện có 6 lỗi cũ ngoài phần mở rộng; bộ test mặc định còn lỗi cấu hình Vitest/Vite ESM. Không dùng cấu hình test mặc định để chạy thử với dữ liệu production; bộ MFA cũ có gọi Auth thật và dọn factor thử nghiệm. Các hạn chế này cần xử lý riêng trước khi coi toàn bộ repository đạt mọi check.

## Trạng thái bàn giao

- Đã có mã frontend, backend, migration và bộ kiểm thử cô lập.
- TypeScript, lint phần thay đổi và 98 kiểm thử luật/phiên chơi/hành lễ/camera/API đạt. Đã sửa font Noto Serif sang variable để `pnpm build` mặc định chạy thành công; không đổi build command Vercel. Migration đã được thử trên PostgreSQL 17 cô lập.
- Đã kiểm tra các trò trên Chromium local, viewport 390px và joystick bằng touch mô phỏng; không có lỗi JavaScript trong các lượt thử. Chi tiết: [Báo cáo kiểm tra](../05-test/GAME-OUTDOOR-TEST-REPORT.md).
- Bản đầu đã lên Production ngày 2026-12-10 và `/api/game/outdoor` trả `available: true`. Chưa thử hai tài khoản thật cùng ván.
- Chưa kiểm thử tải nhiều người hoặc thiết bị iOS/Android thật; ảnh responsive không thay thế kiểm thử thiết bị.
