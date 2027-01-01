---
project: AncestorTree
path: docs/04-build/MINI-GAME-SPEC.md
type: build
version: 0.5.2
updated: 2027-01-02
owner: "@pm"
status: draft
---

# Mini game "Về thăm nhà thờ họ" + Thống kê gia phả

## 1. Context & Motivation

Con cháu ở xa ít có dịp về quê. Một mini game 3D (low-poly) mô phỏng khuôn viên Nhà thờ họ Phan (Duy Tiên, Ninh Bình) giúp họ:

1. **Đi thăm nhà thờ họ** — di chuyển nhân vật trong không gian vẽ theo ảnh thật
2. **Tìm hiểu dòng họ** — đọc lịch sử, thủy tổ, thống kê gia phả, bảng vàng thành tích
3. **Công đức** — xem hướng dẫn chuyển khoản qua QR tĩnh
4. **Gửi ảnh kỷ niệm** — upload ảnh lên bảng tin (admin duyệt trước khi hiện)

### Scope

- **In scope:** Google login cho game, trang thống kê, 1 bản đồ nhà thờ họ, 7 điểm tương tác, upload ảnh có duyệt, QR donate tĩnh, hỗ trợ điện thoại + máy tính
- **Out of scope:** Multiplayer/realtime, thanh toán online/đối soát tự động, nhiều bản đồ, game trong bản Desktop (Electron), liên kết Google vào tài khoản email cũ

### Dependencies

- Sprint 13 (`posts`) — bảng tin dùng chung bảng `posts`, bổ sung luồng duyệt (xem AD-04)
- Supabase Storage bucket `media`
- Upload validation SEC-CRIT-01/02 (đã fix)

---

## 2. Decisions (đã chốt với user 2026-11-24)

| # | Quyết định |
| --- | --- |
| D-01 | Chỉ user đăng nhập bằng **Google** được vào game |
| D-02 | Làm Google login **cho game trước**; app chính giữ email/password như hiện tại |
| D-03 | Vào game chỉ cần đăng nhập, **không cần `is_verified`**. Vào app chính vẫn cần verify như cũ |
| D-04 | Mọi bài/ảnh đăng lên bảng tin (**cả từ game và app chính**) **phải admin duyệt** trước khi hiện |
| D-05 | Donate bằng **QR tĩnh**, admin ghi sổ quỹ thủ công |
| D-06 | Đồ họa: **Claude dựng trực tiếp** từ ảnh thật + sơ đồ tay của user (bỏ bước Codex, 2026-12-01) → user cùng chỉnh. Bản 2D pixel chỉ là nháp bố cục/tham chiếu |
| D-09 | Game **3D**: React Three Fiber (Three.js), phong cách **low-poly**, camera **góc nhìn thứ ba** đi theo nhân vật (user duyệt 2026-12-02, có thể cải tiến sau) |
| D-10 | Nhân vật tùy chỉnh: **giới tính** (nam/nữ), **độ tuổi** (trẻ em/thanh niên/trung niên/cao tuổi), **trang phục** (thường ngày/áo dài), **màu quần áo** |
| D-07 | Game chạy trên **web** (responsive cho cả điện thoại và máy tính); không đưa vào bản Desktop |
| D-08 | Không làm tính năng liên kết thủ công; **chấp nhận Supabase tự gộp** khi email Google trùng tài khoản email có sẵn |

---

## 3. Architecture Decisions

### AD-01: Game engine = React Three Fiber (3D low-poly), React overlay cho UI

- `@react-three/fiber` + `@react-three/drei` dựng cảnh; va chạm đơn giản bằng hộp bao (AABB) quanh công trình, hoặc `@react-three/rapier` nếu cần vật lý.
- Mô hình low-poly dựng bằng code (primitive Three.js) theo sơ đồ mặt bằng + mặt đứng trong `docs/04-build/game-art/`; có thể thay bằng file `.glb` sau.
- Camera góc nhìn thứ ba cố định sau lưng nhân vật, thả tay sau khi xoay thì về sau lưng (user yêu cầu, 2027-01-01); trong gian thờ camera ở dưới xà và trong tường (2027-01-02); máy tính: WASD + kéo chuột xoay; điện thoại: joystick ảo + vuốt xoay.
- Hộp thoại, form upload, modal QR là React (shadcn), dùng lại hooks React Query. Cảnh 3D emit `interact:<pointId>` → React mở modal; mở modal thì dừng điều khiển.
- Load bằng `dynamic(() => import(...), { ssr: false })`. Giới hạn số polygon, texture nhỏ, tắt bóng đổ động trên máy yếu.

**Rationale:** R3F nằm trong hệ React/Next sẵn có; low-poly nhẹ, chạy được trên điện thoại.

### AD-02: Route `/game` ở route group riêng `(game)`

- Không nằm trong `(main)` để không bị verification redirect và không có sidebar (full screen).
- Middleware (`proxy.ts`) cho `/game`:
  1. Chưa đăng nhập → `/game/login` (trang có nút "Đăng nhập bằng Google")
  2. Đăng nhập nhưng `user.app_metadata.providers` không chứa `google` → `/game/login?error=google_required`
  3. `is_suspended = true` → chặn như app chính
  4. Không kiểm tra `is_verified` (D-03)
- Ngược lại, user Google chưa verify vào `(main)` vẫn bị chuyển `/pending-verification` như hiện tại.
- Desktop mode: ẩn link và trả 404 cho `/game` (D-07).

### AD-03: Game đọc dữ liệu qua API server có allowlist, không query trực tiếp

⚠️ **Rủi ro hiện tại:** RLS `"Members can read all people"` chỉ kiểm tra *có profile* (`EXISTS profiles WHERE user_id = auth.uid()`), **không kiểm tra `is_verified`**. Việc chặn user chưa verify hiện chỉ dựa vào middleware (UI). Khi mở Google login, bất kỳ ai có Gmail cũng có profile → có thể gọi Supabase trực tiếp đọc toàn bộ `people` gồm PII (phone/email/zalo/address).

Xử lý (bắt buộc trước khi mở Google login):

- **Siết RLS:** các policy "members can read" của `people`, `families`, `children`, `events`, `clan_documents`… phải yêu cầu `is_verified = true` hoặc role admin/editor. Tạo helper SQL `is_verified_member()` dùng chung.
- **API cho game:** `GET /api/game/content` (server, service role) chỉ trả field đã allowlist:
  - `clan_settings`: tên, năm lập, gốc tích, thủy tổ, mô tả, thông tin donate
  - Thống kê tổng hợp (con số, không có dữ liệu cá nhân)
  - `clan_articles` đã publish, `achievements` (tên + thành tích, không contact)
  - `posts` đã `approved` (ảnh + caption + tên người đăng)
- Game **không** có tính năng tra cứu từng người (tránh lộ dữ liệu cho user chưa verify).

### AD-04: Bảng tin = `posts` (Sprint 13) + trạng thái duyệt

Bổ sung vào spec Sprint 13:

```sql
ALTER TABLE posts ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'approved', 'rejected', 'hidden'));
ALTER TABLE posts ADD COLUMN source TEXT NOT NULL DEFAULT 'app'
  CHECK (source IN ('app', 'game', 'facebook'));
ALTER TABLE posts ADD COLUMN reviewed_by UUID REFERENCES auth.users(id);
ALTER TABLE posts ADD COLUMN reviewed_at TIMESTAMPTZ;
ALTER TABLE posts ADD COLUMN reject_reason TEXT;
```

- RLS SELECT: `status = 'approved'` HOẶC `author_id = auth.uid()` HOẶC admin/editor.
- RLS INSERT: user đăng nhập bất kỳ (kể cả chưa verify), `WITH CHECK (status = 'pending')` — không cho tự set `approved`.
- UPDATE `status`: chỉ admin/editor.
- Upload ảnh dùng validation hiện có (size + MIME allowlist). Giới hạn bài từ game: 1–5 ảnh + caption ≤ 500 ký tự.
- Rate limit: tối đa 10 bài `pending`/user/ngày.
- Bài từ app chính cũng mặc định `pending` (D-04) — thay AD-05 của Sprint 13 ("đăng là hiện ngay"). `source` chỉ để admin lọc/thống kê.

### AD-05: Donate QR tĩnh trong `clan_settings`

```sql
ALTER TABLE clan_settings ADD COLUMN donate_bank_name TEXT;
ALTER TABLE clan_settings ADD COLUMN donate_account_number TEXT;
ALTER TABLE clan_settings ADD COLUMN donate_account_holder TEXT;
ALTER TABLE clan_settings ADD COLUMN donate_qr_url TEXT;
ALTER TABLE clan_settings ADD COLUMN donate_note TEXT;  -- gợi ý nội dung CK
```

- Admin cập nhật ở `/admin/settings` (thêm section "Công đức"), upload ảnh QR vào `media`.
- Cập nhật `ClanSettings` type + `allowedFields` trong data layer (mass assignment).
- Modal trong game: ảnh QR, ngân hàng, STK (nút sao chép), chủ TK, nội dung CK gợi ý, ghi chú "Ban quản lý sẽ ghi nhận vào sổ quỹ".

### AD-06: Điều khiển đa thiết bị

| | Máy tính | Điện thoại |
| --- | --- | --- |
| Di chuyển | WASD / phím mũi tên | Joystick ảo góc trái |
| Tương tác | E | Nút tròn góc phải, đổi theo nơi đang đứng |
| Modal | Dialog giữa màn hình | Bottom sheet |
| Hướng màn hình | — | Ưu tiên ngang, dọc vẫn chơi được |

- Control cảm ứng chỉ hiện khi `pointer: coarse`.
- Mục tiêu tải lần đầu < 3MB (spritesheet nén, 1 map).

---

## 4. Bản đồ & điểm tương tác

Bản đồ MVP: khuôn viên Nhà thờ họ Phan theo sơ đồ tay của user (2026-12-01): cổng ở cạnh trước (lệch phải) → sân rộng; nhà thờ ở giữa-trái, đầu hồi quay ra cổng, mặt tiền (3 gian, 3 cửa đôi) quay sang phải nhìn ra ang nước + bể cá; bếp sát tường sau; lò hóa vàng gần góc tây nam nhà thờ; hàng ghế đá dọc tường hồi; cây lớn + 3 cây cau gần cổng. Ngoài sân **không có lư hương** — thắp hương ở bàn thờ trong nhà.

| ID | Điểm | Nội dung | Nguồn |
| --- | --- | --- | --- |
| `npc-gate` | Cụ từ ở cổng | Lời chào, hướng dẫn điều khiển, chỉ đường vào nhà thờ thắp hương | tĩnh |
| `incense` | Bát hương trên bàn thờ (trong nhà) | Hướng dẫn thắp hương → thắp hương → lời chúc may mắn | tĩnh |
| `joss-furnace` | Lò hóa vàng | Giới thiệu tục hóa vàng (TODO: user duyệt nội dung) | tĩnh |
| `altar` | Bàn thờ | Thủy tổ, lịch sử, gốc tích | `clan_settings`, `clan_articles` |
| `stele` | Bia đá | Thống kê gia phả (số đời, thành viên…) | API stats |
| `honor-board` | Bảng vàng | Thành tích con cháu | `achievements` |
| `donation-box` | Hòm công đức | QR + hướng dẫn CK | `clan_settings.donate_*` |
| `notice-board` | Bảng tin | Xem ảnh đã duyệt + nút "Gửi ảnh kỷ niệm" | `posts` |

### Lời thoại (bản nháp — chờ user duyệt)

Lời thoại để ở file tĩnh `src/game/content/dialogues.ts` (tiếng Việt), dễ sửa không cần đụng logic.

**Cụ từ — lời chào** (`{name}` = tên Google của người chơi):
- "Chào {name}, cháu về thăm nhà thờ họ đấy à. Các cụ vui lắm."
- "Đi lại bằng phím mũi tên, hoặc kéo nút tròn bên trái nếu cháu dùng điện thoại. Đến gần đồ vật thì bấm E hoặc nút bên phải để xem."
- "Trước tiên cháu vào trong nhà thờ thắp nén hương trên bàn thờ tổ nhé."

**Bát hương trên bàn thờ — hướng dẫn thắp hương** (bản nháp ban đầu; game hiện không tự mở bảng hướng dẫn, cách đang chạy xem mục 2027-01-02 trong `GAME-OUTDOOR-EXPANSION-SPEC.md`):
1. "Sửa sang y phục cho chỉnh tề, giữ lòng thanh tịnh."
2. "Thắp hương số lẻ — thường là 1 hoặc 3 nén."
3. "Hai tay cầm hương ngang trán, vái 3 vái."
4. "Khấn tên mình, nơi ở, và điều muốn gửi tới tổ tiên."
5. "Cắm hương ngay ngắn vào bát hương."

→ Nút "Thắp hương": animation khói hương (~2s) → hiện 1 lời chúc ngẫu nhiên.

**Lời chúc may mắn** (random 1 câu):
- "Tổ tiên phù hộ cháu luôn mạnh khỏe, bình an."
- "Chúc cháu học hành tấn tới, công việc hanh thông."
- "Gia đình cháu thuận hòa, ấm no, hạnh phúc."
- "Đi xa nhớ về, lộc tổ đức tông theo cháu khắp nơi."
- "Chúc cháu một năm vạn sự như ý."

TODO: user xác nhận văn khấn/nghi thức đúng phong tục dòng họ; mỗi lượt vào chỉ được thắp 1 lần hay không giới hạn (MVP: không lưu DB, không giới hạn).

---

## 5. Quy trình đồ họa (D-06, D-09)

0. **Vị trí thật:** Nhà thờ họ Phan, Duy Tiên, Ninh Bình — Street View `20.6063881, 105.97789` (https://maps.app.goo.gl/H6KYHHiFLridpLCx8).
1. **Tư liệu đã có:** 6 ảnh Street View (cổng, tường rào, hông nhà thờ), 1 ảnh vệ tinh, 1 sơ đồ mặt bằng vẽ tay. **Còn thiếu:** nội thất (bàn thờ, hoành phi, câu đối, bát hương), mặt tiền nhà thờ, bếp, ang nước, kích thước ước lượng.
2. **Bản nháp 2D** (tham chiếu, không dùng trong game) — `docs/04-build/game-art/`:
   - `khuon-vien-draft-v4` — mặt bằng top-down
   - `mat-dung-draft-v2` — mặt đứng nhìn từ đường
   - `cong-draft-v1` — mặt đứng cổng chi tiết
   - `nhan-vat-draft-v1` — bảng nhân vật (giới tính × độ tuổi × trang phục × màu)
   - Script Python tạo ảnh nằm cùng thư mục, chạy lại được.
3. **Dựng 3D low-poly** từ các bản vẽ trên: khuôn viên → cổng → nhà thờ → bếp, lò hóa vàng, ang nước → cây cối → nội thất (khi có ảnh).
4. **Chỉnh cùng user** theo từng vòng.

TODO: nội dung câu đối thật trên cổng (hiện là nét cách điệu).

---

## 6. Thống kê gia phả

- Data layer `src/lib/supabase-data-stats.ts` + hook `src/hooks/use-stats.ts`.
- Trang `/(main)/stats` (cần verify) — chi tiết đầy đủ:
  - Tổng thành viên, số đời, nam/nữ, còn sống/đã mất
  - Thành viên theo đời (bar chart), theo chi
  - Số thành tích, học bổng, tổng quỹ
- Game (`stele`) chỉ nhận **con số tổng hợp** qua `/api/game/content`.
- TODO: có hiển thị phân bố nơi sinh sống không (cần đủ dữ liệu, chỉ con số tổng).

---

## 7. Google login (D-01, D-02, D-08)

- Google Cloud Console: tạo OAuth Client (Web), redirect URI về Supabase callback. Client ID/secret để trong env của Supabase/hosting — không commit.
- Supabase: bật provider Google (cloud dashboard + `config.toml` cho local).
- Trang `/game/login`: nút "Đăng nhập bằng Google" → `signInWithOAuth({ provider: 'google', options: { redirectTo: '/auth/callback?next=/game' } })`.
- Route `/auth/callback`: `exchangeCodeForSession` → redirect `next` (chỉ cho phép path nội bộ, chống open redirect).
- `handle_new_user()` đã lấy `raw_user_meta_data->>'full_name'` — Google trả `full_name` nên tương thích. Có thể thêm `avatar_url`.
- **D-08 / identity linking:** chấp nhận Supabase tự gộp identity Google vào user có cùng email đã xác thực. Hệ quả: user email cũ đăng nhập Google bằng cùng Gmail sẽ dùng chung tài khoản (giữ role, `is_verified`), `providers` có thêm `google` → vào được game. Không làm UI liên kết thủ công.
- Trang login app chính: **chưa** thêm nút Google (D-02).

---

## 8. Tasks

| ID | Task | Phụ thuộc |
| --- | --- | --- |
| G-01 | Siết RLS `is_verified_member()` cho các bảng "members can read" + test | — |
| G-02 | Google OAuth: config, `/game/login`, `/auth/callback`, middleware `/game` | G-01 |
| G-03 | Sprint 13 `posts` + cột duyệt (AD-04) + tab "Chờ duyệt" admin | — |
| G-04 | `clan_settings.donate_*` + section "Công đức" ở admin settings | — |
| G-05 | Data layer + trang thống kê `/stats` | — |
| G-06 | `/api/game/content` (allowlist) + rate limit | G-03, G-04, G-05 |
| G-07 | R3F scaffold: route `(game)`, khuôn viên khối tạm, nhân vật di chuyển, va chạm, camera thứ ba | — |
| G-08 | Điều khiển mobile (joystick, nút tương tác), responsive | G-07 |
| G-09 | Event bus + 7 modal React (gồm thắp hương + lời chúc), upload ảnh từ game | G-06, G-07 |
| G-10 | Mô hình 3D low-poly: khuôn viên, cổng, nhà thờ, công trình phụ, cây; nhân vật tùy chỉnh (D-10) | song song |
| G-11 | Docs: technical-design, ui-ux-design, USER-GUIDE, help page | cuối |
| G-13 | Đồng bộ Fanpage: cột `fb_*`, job định kỳ, tải ảnh về Storage, nút "Đồng bộ ngay" | G-03 |
| G-12 | `pnpm build` + `pnpm lint` + test, thử trên iOS/Android/desktop browser | cuối |

---

## 9. Verification checklist

- [ ] User Google chưa verify vào được `/game`, **không** vào được `/(main)` (bị chuyển `/pending-verification`)
- [ ] User email/password vào `/game` → yêu cầu đăng nhập Google
- [ ] User chưa verify gọi Supabase trực tiếp `select * from people` → không lấy được record `privacy_level > 0`
- [ ] `/api/game/content` không trả phone/email/zalo/facebook/address
- [ ] User suspended bị chặn khỏi `/game`
- [ ] Ảnh upload từ game có `status = 'pending'`, không hiện trên bảng tin cho người khác
- [ ] User không tự set `status = 'approved'` được (RLS WITH CHECK)
- [ ] Admin duyệt → ảnh hiện trên bảng tin trong game và app
- [ ] Upload file sai MIME / quá dung lượng bị từ chối
- [ ] Modal QR hiện đúng thông tin admin nhập; nút sao chép STK hoạt động
- [ ] Điều khiển phím (máy tính) và joystick (điện thoại) hoạt động; modal mở thì nhân vật dừng
- [ ] `/auth/callback?next=https://evil.com` không redirect ra ngoài
- [ ] Bài đăng từ app chính cũng ở trạng thái `pending` cho tới khi admin duyệt
- [ ] User email cũ đăng nhập Google cùng email → gộp vào tài khoản cũ, giữ role/verify
- [ ] Thắp hương: đi hết các bước hướng dẫn → animation → hiện 1 lời chúc
- [ ] Đồng bộ Fanpage: bài sửa trên Facebook (trong 30 ngày) được cập nhật ở lần kéo sau; bài > 30 ngày không bị thay đổi
- [ ] Bài Fanpage thuộc dạng tự duyệt hiện ngay; dạng khác vào hàng chờ
- [ ] Bài xóa trên Fanpage (trong 30 ngày) bị ẩn trên web ở lần kéo sau; lần kéo lỗi giữa chừng không ẩn bài nào
- [ ] Ảnh bài Fanpage nằm trong Storage `media`, không dùng link CDN Facebook
- [ ] Desktop mode không hiện game
- [ ] `pnpm build` pass

---

## 10. Đồng bộ bài từ Fanpage dòng họ

Groups API của Facebook đã bị gỡ (22/04/2024), không đọc được bài group. User chốt (2026-11-29): dòng họ đăng bài qua **Fanpage**, hệ thống đồng bộ về bảng tin.

### Chuẩn bị phía Meta (user)

- Tạo Fanpage dòng họ; người quản trị là admin Page.
- Tạo Meta App (loại Business) trên developers.facebook.com, admin Page là admin/developer của App.
- Quyền: `pages_show_list`, `pages_read_engagement` (TODO: xác minh có cần App Review không khi chỉ đọc Page của chính mình — app ở Development mode thường đủ cho người có role trên App).
- Lấy **Page access token dài hạn** (đổi từ long-lived user token, hoặc qua System User của Business Manager). Lưu ở env server (`FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN`) — không commit, không log.

### Đồng bộ (dev)

- Job định kỳ (TODO: chọn Vercel Cron hoặc Supabase scheduled function — tùy nơi deploy) mỗi 30–60 phút gọi:
  `GET /{page-id}/posts?fields=id,message,created_time,permalink_url,attachments{media,subattachments}`
- Upsert vào `posts` với `source = 'facebook'`, cột mới `fb_post_id TEXT UNIQUE`, `fb_permalink TEXT`, `fb_synced_at TIMESTAMPTZ`.
- **Ảnh tải về Storage `media`** — URL CDN của Facebook hết hạn sau một thời gian, không hotlink.
- Video: MVP không tải về, chỉ hiện link "Xem trên Facebook".
- Hiển thị: thẻ bài có nhãn "Từ Fanpage" + link về bài gốc; xuất hiện trên bảng tin app và bảng tin trong game.
- Token hết hạn / API lỗi: ghi log + hiện cảnh báo ở admin, không làm hỏng bảng tin.
- Admin có nút "Đồng bộ ngay" trong trang moderation.

### Đã chốt (2026-11-29)

1. **Tự động duyệt theo dạng bài:** một số dạng bài từ Fanpage được tự `approved`, các dạng còn lại vào hàng chờ duyệt. TODO: user chốt danh sách dạng bài được tự duyệt **sau khi có Fanpage** (vd. theo hashtag, loại bài ảnh/text/video, người đăng). Trong lúc chưa chốt: mọi bài Fanpage vào hàng chờ duyệt. Logic phân loại để trong config, dễ sửa.
2. **Cửa sổ đồng bộ 30 ngày:** mỗi lần kéo, lấy toàn bộ bài có `created_time` trong 30 ngày gần nhất (`since = now - 30d`, phân trang đến hết) và upsert theo `fb_post_id`:
   - Bài mới → insert (áp quy tắc tự duyệt ở mục 1).
   - Bài đã có, nội dung/ảnh thay đổi → cập nhật `content`, `images`, thêm `fb_synced_at`. Bài đã `approved` thì giữ nguyên trạng thái; bài `rejected` không bị mở lại.
   - Bài quá 30 ngày → không đụng tới nữa.
   - Bài trong cửa sổ 30 ngày không còn trả về từ API (đã xóa trên Fanpage) → **ẩn** (`status = 'hidden'`), không xóa cứng. Chỉ ẩn khi lần kéo thành công trọn vẹn (không lỗi API/phân trang) để tránh ẩn nhầm.
3. **Lần đầu bật đồng bộ:** chỉ kéo bài trong 30 ngày gần nhất, không backfill bài cũ hơn.
4. **Không** hiển thị bình luận/like từ Facebook — chỉ hiện nội dung bài + link về bài gốc.

## 11. Open questions

1. Có hiển thị phân bố nơi sinh sống trong thống kê không.
2. Văn khấn/nghi thức thắp hương có cần chỉnh theo phong tục riêng của dòng họ không.
3. Nội dung câu đối thật trên cổng và trong nhà thờ.
4. Có cần câu đối/hoành phi đọc được (phiên âm + dịch nghĩa) khi đến gần không.

---

## 12. Prototype đã làm (local, 2026-12-03)

Route `/game` (R3F low-poly). Code: `frontend/src/components/game/`.

| Nhóm | Đã có |
| --- | --- |
| Nhân vật | Tùy chỉnh giới tính/tuổi/trang phục/màu, tên hiển thị (lấy từ tài khoản, cho sửa); hành động nhảy (Space), vẫy tay (1), chào chắp tay (2), ngồi ghế đá (3); chụp ảnh lưu máy (P) |
| Multiplayer | Supabase Realtime channel `game:nha-tho-ho-phan` (presence + broadcast 8 Hz), tên + bong bóng chat trên đầu; chat chung, lưu lịch sử cho user đã đăng nhập (`game_chat_messages`) |
| Tương tác | Cụ từ (5 chủ đề: cư xử, về thăm thật + Google Maps, hướng dẫn, thắp hương, góp ý → `game_feedback`); hóa vàng (5 lễ vật + 6 thẻ truyền thống có nguồn); cho cá ăn; bảng tin; bảng vàng; phòng lưu niệm trong dãy bếp (ảnh + sổ lưu bút → `game_guestbook_entries`, chờ duyệt) |
| Sinh vật | 3 dân làng, chó, mèo, đàn bồ câu, 8 cá koi |
| API | `/api/game/content`, `/api/game/gallery`, `/api/game/guestbook`, `/api/game/feedback` (service role, allowlist, rate limit) |

**Trước khi deploy (TODO bắt buộc):**
- Bỏ `/game`, `/api/game` khỏi `publicPaths` trong `proxy.ts`; gate bằng đăng nhập Google (AD-02).
- Realtime chuyển sang private channel + RLS trên `realtime.messages` (chống giả tên khi chat live).
- Áp migrations 21–24 (chạy thử local trước); thêm UI duyệt sổ lưu bút / góp ý / ẩn chat cho admin.
- Lời thoại cụ từ (`panels/caretaker-content.ts`) và nội dung hóa vàng (`joss-paper-content.ts`) chờ dòng họ duyệt.
