# Triển khai bản vá bảo mật và đăng nhập Google

Trạng thái: code và migration đã chuẩn bị; chưa xác nhận áp lên Supabase cloud hoặc deploy.
Không coi bản Production hiện tại là đã được bảo vệ bởi các thay đổi này.

## 1. Nâng cấp database hiện có

Sao lưu database bằng công cụ quản trị Supabase trước khi nâng cấp. Trong khoảng bảo trì,
áp migration và triển khai frontend cùng đợt: code mới yêu cầu helper/RPC mới; code cũ
không tương thích với việc thu hồi quyền đăng ký trực tiếp và lưu tài liệu private.

Trong Supabase SQL Editor, role postgres, lần lượt chạy toàn bộ nội dung các file:

1. [Migration 27 — thông tin họ Phan](../../frontend/supabase/migrations/20261210000027_phan_diep_son_settings.sql), nếu chưa áp.
2. [Migration 28 — bảo mật](../../frontend/supabase/migrations/20261210000028_security_enforcement.sql).
3. [Migration 29 — Google](../../frontend/supabase/migrations/20261210000029_google_login.sql).

Chạy mỗi migration trong một transaction (`BEGIN;` trước và `COMMIT;` sau nội dung)
để tránh áp một phần nếu SQL Editor báo lỗi. Không chạy fresh installer trên database hiện có.
Installer dành riêng database trống hiện gồm **26 migration**. Tên migration có khoảng trống
nên số thứ tự cuối 29 không phải số lượng migration.

Thay đổi quyền:

- Editor có `edit_root_person_id` chỉ sửa người trong nhánh; thêm con qua gia đình hiện có
  bằng RPC nguyên tử. Tạo gia đình, đổi cha/mẹ, ghép quan hệ: admin hoặc editor toàn cây.
- Nếu đã bật MFA, phiên AAL1 không được truy cập dữ liệu bảo vệ cho đến khi hoàn tất AAL2.
- Đình chỉ tài khoản chặn quyền database ngay và thu hồi refresh session.
- Đăng ký thành viên qua API server; game dùng rate limit chung trong PostgreSQL.
- API xuất dữ liệu và thao tác quản trị tự kiểm tra quyền; debug bị tắt trong production.

## 2. Chuyển tài liệu cũ

Migration SQL tạo bucket `documents` private nhưng **không tự di chuyển file cũ**.
Nếu chưa có tài liệu, bước di chuyển không có dữ liệu cần xử lý. Ảnh công khai vẫn ở `media`.

Script [migrate-private-documents.mjs](../../frontend/scripts/migrate-private-documents.mjs)
nhận `NEXT_PUBLIC_SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` từ môi trường tiến trình
quản trị tin cậy. Không ghi key vào file, câu lệnh lưu history, Git hoặc chat.
Từ `frontend/`, khi môi trường đã được cấp sẵn:

```bash
node scripts/migrate-private-documents.mjs
node scripts/migrate-private-documents.mjs --apply
```

Lệnh đầu chỉ thống kê READY/SKIP. Đọc kết quả trước khi dùng `--apply`; lệnh sau sao chép,
so SHA256, cập nhật metadata có điều kiện rồi xóa bản public khi không còn tài liệu tham chiếu.
Có thể chạy lại sau gián đoạn. Nguồn ngoài project/đường dẫn không nhận diện phải xử lý riêng.
Không kết luận hoàn tất nếu còn SKIP hoặc lỗi. Các tài liệu legacy tạm bị endpoint tải file từ chối.

Sau chuyển đổi, xác minh file private mở được với quyền phù hợp và URL public cũ đã bị loại bỏ;
kiểm tra cache/CDN theo cơ chế Storage đang dùng. Không thể thu hồi bản người khác đã tải trước đó.
Backup cũ chứa URL public sẽ bị từ chối trước khi xóa dữ liệu; tạo backup mới sau chuyển đổi.
Luồng restore cũ vẫn chưa atomic cho mọi lỗi schema/FK; preflight mới chỉ kiểm tra cấu trúc bảng
và locator tài liệu. Ưu tiên backup/restore database do Supabase quản lý khi phục hồi production.

## 3. Bật Google OAuth

Phần code đã có nút **Tiếp tục với Google**, callback PKCE và bước MFA nếu tài khoản đã bật.
Migration 29 thêm phương thức Google, giữ email/mật khẩu và email OTP. Credentials provider
cần do người quản lý cấu hình; chưa xác minh provider Google trên project thật.

1. Trong Google Cloud / Google Auth Platform, cấu hình màn hình đồng ý và OAuth client
   loại **Web application**. Nếu ứng dụng còn Testing, thêm email thử vào Test users.
2. Authorized JavaScript origins: `https://ancestortree-sooty.vercel.app`.
3. Authorized redirect URI: lấy chính xác **Callback URL** trong Supabase provider Google,
   thường là `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Supabase → Authentication → Sign In / Providers → Google: bật provider, nhập Client ID
   và Client Secret trực tiếp trong dashboard, Save. Không dùng Supabase anon key thay OAuth secret.
5. Supabase → Authentication → URL Configuration:
   - Site URL: `https://ancestortree-sooty.vercel.app`
   - Redirect allowlist: `https://ancestortree-sooty.vercel.app/auth/callback`
   - Giữ URL reset-password đang có. Chỉ thêm origin Preview/local thực sự cần dùng.
6. Nếu từng tắt Google trong admin, bật lại tại cấu hình phương thức đăng nhập.

Tài khoản Google mới vẫn là viewer chưa xác minh; không tự trở thành admin.
Muốn cấp admin đầu tiên, dùng hướng dẫn trong [Supabase setup](SUPABASE-FRESH-SETUP.md).

Nếu đăng nhập Google quay về `http://localhost:3000/`, kiểm tra **URL Configuration**
trong đúng project Supabase: Site URL phải là domain Production và Redirect URLs phải
có chính xác `https://ancestortree-sooty.vercel.app/auth/callback`. Supabase có thể dùng
Site URL làm fallback khi redirect không được chấp nhận. Callback gửi từ frontend không
có query `next`; đích quay lại được giữ trong cookie 10 phút, kiểm tra same-origin và xóa
khi callback hoàn tất. Sau khi lưu cấu hình, bắt đầu lại từ trang login; không dùng lại mã OAuth cũ.

Biểu tượng trên nút Google dùng asset chính thức từ
<https://developers.google.com/identity/images/g-logo.png>, lưu tại `frontend/public/icons/google.png`.

## 4. Triển khai và xác minh

Sau khi provider và migration sẵn sàng, deploy code mới lên Vercel.
Nếu dùng CLI từ repo root, cấu hình đã dùng cho dự án là `--local-config frontend/vercel.json`.
Giữ service role ở server; không thêm tiền tố NEXT_PUBLIC cho service role hoặc OAuth secret.

Kiểm tra thủ công sau deploy bằng tài khoản thử được phép:

- Google đăng nhập/quay lại trang yêu cầu; tài khoản bật MFA phải qua TOTP.
- Editor theo nhánh sửa đúng phạm vi; thêm con và cây hiển thị ngay.
- Tài liệu chỉ mở với quyền phù hợp; signed URL sống 60 giây, response không cache.
- Tài khoản bị đình chỉ không thao tác được; đăng ký thành viên và game hoạt động bình thường.
- Header CSP xuất hiện, game/ảnh/font không bị lỗi. CSP hiện là nền tảng tương thích Next/R3F,
  còn cho inline script và kết nối HTTPS/WSS; chưa phải CSP nghiêm ngặt có nonce.

Kiểm tra local đã chạy: 27 unit/route tests bảo mật; 37 outdoor tests; TypeScript; ESLint các
file TS/TSX thay đổi; build production webpack trong bản sao không có file môi trường.
PostgreSQL 17 cô lập đã kiểm tra 26 migration, nhánh editor, tạo con nguyên tử, MFA,
đình chỉ/thu hồi phiên, quyền file, thu hồi INSERT đăng ký và rate limit đồng thời.
Auth/Storage dùng fixture tối thiểu; các kết quả này không thay cho kiểm tra Google/MFA thật
và file Storage sau triển khai. Build còn cảnh báo metadataBase sẵn có.
