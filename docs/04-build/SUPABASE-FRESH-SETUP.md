# Khởi tạo Supabase mới cho AncestorTree

Áp dụng cho project Supabase chưa có bảng ứng dụng. Web đã deploy tại
<https://ancestortree-sooty.vercel.app/game>; chỉ thêm API key chưa tạo database.

## Chạy một lần bằng SQL Editor

1. Mở đúng project Supabase đang được cấu hình trong Vercel.
2. Vào **SQL Editor → New query**, dùng role **postgres**.
3. Mở [ancestortree-fresh.sql](../../frontend/supabase/bootstrap/ancestortree-fresh.sql),
   sao chép **toàn bộ file** vào query rồi bấm **Run**. Không chạy riêng phần đang bôi đen.
4. Kết quả thành công: `status = AncestorTree initialized`, `migrations_applied = 26`,
   `outdoor_rooms = 1`.
5. Mở <https://ancestortree-sooty.vercel.app/api/game/outdoor>.
   API phải trả HTTP 200 và `available: true`. Sau đó tải lại `/game`.

Không cần redeploy frontend khi chỉ thêm schema và vẫn dùng đúng URL/key đã cấu hình.
Nếu API vẫn trả 503, kiểm tra Vercel dùng URL, anon key và service role key của **cùng project**.
Không đưa key vào SQL hay gửi key qua chat.

File gồm 22 migration ban đầu và các migration 26–29: khởi tạo cloud, thông tin họ tộc, bảo mật và Google:

- Các bảng gia phả, profiles, cấu hình, nội dung, đăng ký và game; RLS và các hàm/trigger tương ứng.
- Bảng phòng chơi `game_outdoor_rooms`, RPC đọc/lưu ván theo version.
- Bucket `media` public theo thiết kế lưu ảnh hiện tại, tối đa 10 MB và danh sách MIME đã dùng.
- Profile `viewer`, chưa xác minh cho tài khoản Auth đã đăng ký trước khi tạo bảng.
- Quyền truy cập database tường minh, giữ giới hạn cột của chat và quyền server-only của outdoor.
- Lịch sử migration để Supabase CLI nhận biết các migration đã chạy.

Chỉ có dữ liệu cấu hình mặc định (`clan_settings`) và phòng `village`.
Không chạy `seed.sql`, không tạo người dùng demo, mật khẩu hay dữ liệu gia phả mẫu.
Thông tin họ tộc: **Họ Phan làng Điệp Sơn, phường Duy Tiên, tỉnh Ninh Bình**, theo xác nhận
của chủ dự án. Nguồn gốc lịch sử và thủy tổ cũ của họ Nguyễn Quốc được bỏ nếu còn là giá trị seed;
không tự điền lịch sử/thủy tổ của họ Phan khi chưa có thông tin.

Nếu đã chạy bản installer 23 migration trước đó, **không chạy lại installer**.
Chạy tăng dần theo [hướng dẫn bảo mật và Google](SECURITY-GOOGLE-DEPLOY.md), gồm migration 27–29.
Riêng thông tin họ tộc nằm trong [migration 27](../../frontend/supabase/migrations/20261210000027_phan_diep_son_settings.sql)
trong SQL Editor, rồi tải lại trang web để tên/địa chỉ trong trang chủ và sidebar được cập nhật.
Chạy riêng migration này không cần redeploy; Supabase CLI có thể áp lại nó an toàn khi đồng bộ lịch sử sau này.

Toàn bộ cài đặt nằm trong một transaction: nếu có lỗi, các thay đổi trong lượt đó rollback.
File sẽ từ chối chạy khi public đã có bảng/view ứng dụng hoặc đã có lịch sử migration.
Sau khi cài thành công, chỉ dùng migration tăng dần; không chạy lại installer hoặc reset database.

## Đăng nhập và tài khoản quản trị

Trong Supabase **Authentication → URL Configuration**:

- Site URL: `https://ancestortree-sooty.vercel.app`
- Redirect URL cho đặt lại mật khẩu: `https://ancestortree-sooty.vercel.app/reset-password`

Đăng ký tài khoản qua web. Tài khoản mới được tạo profile `viewer`; game dùng chính sách
đăng nhập hiện có, không tự yêu cầu xác minh gia phả để chơi chung.

Nếu cần tài khoản quản trị đầu tiên, sau khi đăng ký, người quản lý project chạy SQL dưới đây
trong SQL Editor, thay email bằng **đúng tài khoản của mình**:

```sql
UPDATE public.profiles
SET role = 'admin', is_verified = true
WHERE user_id IN (
  SELECT id FROM auth.users WHERE email = 'YOUR_ACCOUNT_EMAIL'
)
RETURNING full_name, role, is_verified;
```

Phải trả đúng một dòng. Nếu không có dòng nào, kiểm tra email/tài khoản đăng ký;
installer không tự chọn tài khoản đầu tiên làm admin.

## Tái tạo và kiểm tra dành cho developer

Chạy từ `frontend/`:

```bash
node scripts/build-supabase-bootstrap.mjs
node scripts/build-supabase-bootstrap.mjs --check
```

Nguồn chuẩn là `supabase/migrations/*.sql`; file tổng hợp ở `supabase/bootstrap/`,
**ngoài** thư mục migrations để CLI không áp cùng schema hai lần. Mỗi phần ghi tên nguồn
và SHA256. Generator chỉ bỏ transaction ngoài đã biết của migration 25; migration mới có
transaction riêng sẽ yêu cầu rà soát trước khi gộp.

Kiểm thử cô lập, không kết nối Supabase cloud:

```bash
docker run --rm -d --name ancestortree-bootstrap-test --label ancestortree.test=bootstrap -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine
node scripts/check-supabase-bootstrap.mjs
docker stop ancestortree-bootstrap-test
```

Đã kiểm tra bộ migration trên PostgreSQL 17: schema trống, RLS/quyền, Auth trigger/profile
backfill, bucket, 8 ghi đồng thời chỉ một ghi thành công, từ chối chạy lại và rollback toàn bộ khi lỗi.
Auth/Storage trong test dùng schema tối thiểu mô phỏng; chưa thay thế kiểm tra trên Supabase cloud.
Người dùng đã chạy bản 23 migration trên project thật; API outdoor đã trả HTTP 200/available:true.
Migration 27–29 chưa được xác nhận áp cloud. Chưa kiểm tra hai tài khoản cùng ván trên cloud.
