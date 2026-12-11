# Review bảo mật AncestorTree — 2026-12-10

Website: https://ancestortree-sooty.vercel.app/

Agent `security_review` thực hiện theo yêu cầu người dùng. Review chỉ đọc mã nguồn,
migration và GET thông thường tới `/`, `/login`, `/game`. Không gửi payload khai thác,
không thử vượt xác thực, không tạo tài khoản, không ghi dữ liệu hay đọc `.env`/secret.

Các phát hiện dưới đây được xác định từ code; chưa kiểm tra trực tiếp policy đang áp
dụng trên cloud. Frontend Production đang ở commit `8e77172`; người dùng đã báo chạy
installer 23 migration và API outdoor đã trả 200. Migration 27 đổi họ tộc đang ở local.

## Ưu tiên cao

### 1. Giới hạn editor theo nhánh chưa được RLS bảo đảm

Policy toàn cục cho mọi editor cập nhật người vẫn tồn tại. Policy theo nhánh thêm vào
được kết hợp bằng OR, nên không thu hẹp quyền cũ. `edit_root_person_id` hiện mô tả
phạm vi được phân công; không nên coi nó là ranh giới bảo mật đã được thực thi.

- `frontend/supabase/migrations/20260224000000_database_setup.sql:198`
- `frontend/supabase/migrations/20260224000003_sprint75_migration.sql:61`

Khắc phục: thay policy toàn cục bằng điều kiện phân biệt admin, editor toàn cây và
editor có nhánh. Bao gồm cả việc thêm người và thay đổi quan hệ gia đình, không chỉ UI.

### 2. Tài liệu riêng tư vẫn được lưu ở bucket công khai

Upload tài liệu vào bucket `media` và dùng `getPublicUrl`; bucket được cấu hình public.
RLS trên metadata `clan_documents` không bảo vệ nội dung file khi URL đã được chia sẻ.

- `frontend/src/lib/supabase-data-documents.ts:132`
- `frontend/supabase/migrations/20261210000026_cloud_bootstrap_support.sql:9`
- `frontend/supabase/migrations/20260301000012_document_privacy_viewer_fix.sql:11`

Khắc phục: đưa tài liệu cần giới hạn truy cập vào bucket private; cấp signed URL ngắn
hạn sau kiểm tra quyền. Tách ảnh chủ đích công khai sang bucket riêng. Khi chuyển đổi,
cần xử lý cả các file và URL cũ, không chỉ thay luồng upload mới.

### 3. MFA chưa được bắt buộc tại ranh giới cấp quyền

Login kiểm tra AAL/TOTP, nhưng proxy kiểm tra user/role mà chưa bắt buộc AAL2;
các migration được review cũng chưa có điều kiện AAL2. Code chưa bảo đảm tài khoản
đã bật MFA phải hoàn tất bước này trước khi dùng các chức năng/dữ liệu được bảo vệ.

- `frontend/src/app/(auth)/login/page.tsx:382`
- `frontend/src/proxy.ts:214`
- `frontend/src/proxy.ts:312`

Khắc phục: kiểm tra assurance level trên server cho thao tác nhạy cảm và RLS tương ứng;
giữ luồng nâng phiên AAL2 và khôi phục MFA hợp lệ. Cần kiểm tra bằng tài khoản thật
sau khi triển khai; review này không tái hiện vượt MFA.

### 4. Trạng thái đình chỉ chưa được áp dụng nhất quán tại RLS

Proxy/helper mới kiểm tra `is_suspended`, nhưng nhiều policy cũ cho admin/editor chỉ
kiểm tra role. Database chưa bảo đảm từ chối nhất quán một tài khoản bị khóa khi phiên
của tài khoản đó vẫn còn hiệu lực.

- `frontend/src/proxy.ts:289`
- `frontend/supabase/migrations/20260224000000_database_setup.sql:219`
- `frontend/supabase/migrations/20260224000000_database_setup.sql:261`

Khắc phục: dùng helper kiểm tra role đang hoạt động trong các policy đọc/ghi và thao
tác server dùng service role; thu hồi phiên khi đình chỉ.

## Ưu tiên trung bình

### 5. Chống spam đăng ký thành viên còn phụ thuộc trình duyệt

Honeypot/lọc trường nằm ở client. Policy cho anon thêm đăng ký với điều kiện
`status = pending`; giới hạn ở proxy cho đường dẫn trang không kiểm soát điểm ghi
dữ liệu Supabase.

- `frontend/src/lib/supabase-data-registrations.ts:22`
- `frontend/supabase/migrations/20260320000018_sprint18_registrations.sql:39`

Khắc phục: tiếp nhận qua server có xác thực đầu vào, giới hạn dùng chung và CAPTCHA
khi cần; giới hạn quyền ghi trực tiếp tương ứng.

### 6. Rate limit game chưa dùng chung giữa các instance

Góp ý/lưu bút dùng Map trong bộ nhớ từng instance. Outdoor chưa có limiter dùng chung;
GET có thể cập nhật trạng thái DB. Đây là khoảng trống kiểm soát spam/chi phí tài nguyên,
chưa phải kết luận từ kiểm thử tải.

- `frontend/src/app/api/game/feedback/route.ts:31`
- `frontend/src/app/api/game/guestbook/guestbook-utils.ts:59`
- `frontend/src/app/api/game/outdoor/route.ts:47`

Khắc phục: limiter dùng chung theo tài khoản/IP, hạn mức thao tác và giảm các lần ghi
trùng khi nhiều lượt đọc diễn ra đồng thời.

## Kiểm tra HTTP và giới hạn

- Đã có HTTPS/HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, Referrer Policy.
- Chưa thấy CSP trong các phản hồi đã kiểm tra. Nên xác định nguồn tài nguyên cần thiết
  và kiểm thử policy trước khi bật enforcement.
- Gallery/content có kiểm tra thành viên ở server, cache private. Outdoor có validation,
  xác thực lệnh ghi, RPC server-only và CAS.
- Chưa kiểm tra dashboard/policy thực tế cloud, MFA bằng tài khoản thật, dependency audit
  hoặc tải. Không có kết luận website đã bị khai thác.
- Các phát hiện mô tả phiên bản được review ban đầu; trạng thái khắc phục bên dưới.

## Trạng thái khắc phục local

Đã triển khai code/migration cho cả 6 phát hiện và CSP nền tảng; chưa xác nhận deploy hoặc áp
cloud. Migration 28 siết RLS/MFA/suspension, tách bucket private, thu hồi INSERT đăng ký và
thêm rate limit PostgreSQL. Migration 29 thêm Google. API/server action dùng service role
đã bổ sung kiểm tra quyền caller, gồm GEDCOM, backup/restore và xóa tài khoản.

Đã đạt 27 security tests, 37 outdoor tests, TypeScript, lint file thay đổi, build production
và bộ kiểm tra PostgreSQL 17 cô lập. Review bổ sung đã xử lý thiếu guard tại GEDCOM/server
action, từ chối backup chứa URL tài liệu legacy trước DELETE và làm mới cây khi thêm con.

Cần chạy migration, chuyển/xóa bản tài liệu public cũ nếu có, cấu hình Google và triển khai.
Chưa kiểm thử provider Google/MFA, Storage thật hoặc tải production. Restore hiện chưa
atomic cho mọi lỗi; CSP còn inline script. Xem [hướng dẫn triển khai](../04-build/SECURITY-GOOGLE-DEPLOY.md).
