---
project: AncestorTree
path: docs/04-build/GAME-OUTDOOR-EXPANSION-SPEC.md
type: feature-spec
version: 0.5.0
updated: 2027-01-02
owner: "@pm"
status: draft
---

# Mở rộng game: ao và sân chơi dân gian

Đã triển khai bản thử frontend/backend theo yêu cầu người dùng: chạy local trước và chuẩn bị deploy Vercel + Supabase. Các quyết định người dùng xác nhận nằm dưới đây; thông số bổ sung của bản thử được ghi riêng trong hướng dẫn bàn giao. Bản đầu đã lên Production ngày 2026-12-10; các cập nhật 2027-01-01 và 2027-01-02 lên Production ngày 2027-01-02. Phần cầm trịch, ba keo thắng hai và âm thanh được đưa vào `main` sau đó trong cùng ngày.

## Đã chốt

- Hướng trái/phải tính khi đứng ở cổng nhìn vào khuôn viên nhà thờ.
- Ao ở bên trái, ngoài khuôn viên; chiều dài từ ngang cổng đến ngang tường sau, không chỉ bằng tòa nhà thờ chính.
- Ao rộng **15 m**, cách tường khuôn viên **5 m**. Dải ở giữa có lối đi, ghế đá, cây xanh và hoa.
- Hoạt động ở ao: **câu cá, bắt vịt, bơi lội, phóng sinh**.
- Sân chơi ở bên phải, rộng **20 m**, dài bằng khuôn viên, cách tường **5 m**.
- Trò chơi dân gian: **kéo co, đánh đu, đẩy gậy**.
- NPC tự chơi khi không có người dùng tham gia; người dùng có thể tham gia cùng.
- **Nhiều người thật có thể vào cùng một ván; NPC bù chỗ còn thiếu.**
- Kết quả thắng/thua **ngẫu nhiên**, không có điểm tích lũy hay bảng xếp hạng. **Không nói cho người chơi biết kết quả là ngẫu nhiên**: họ không cần biết vì sao thắng thua (chốt 2027-01-02).
- Với kéo co và đẩy gậy, người dùng phải **bấm giữ để thực hiện động tác**; kết quả thắng/thua vẫn ngẫu nhiên, không phụ thuộc thao tác.
- Thả nút thì **tạm dừng động tác**, người dùng vẫn trong ván; có nút **“Dừng cuộc chơi”** để rời trò chơi.
- Mỗi keo kéo co và mỗi ván đẩy gậy kéo dài **ngẫu nhiên 20–40 giây**.
- Kéo co **ba keo thắng hai**; có **người cầm trịch phất cờ**, **tiếng trống, tiếng hò** và nút tắt tiếng (chốt 2027-01-02).
- Thắp hương bấm được từ bất kỳ đâu trong gian thờ, nhân vật tự đi tới chiếu (chốt 2027-01-02).
- Camera **không** đứng ngoài hiên nhìn vào khi vừa qua cửa gian thờ (chốt 2027-01-02).
- Khi ván đang diễn ra, người dùng **vào ngay, thay một NPC và chơi phần còn lại**; không bắt đầu lại thời gian ván.
- Kéo co có **3 người mỗi đội**, tổng **6 vị trí**, gồm người thật và NPC.
- Khi tham gia kéo co, hệ thống **tự xếp vào đội ít người thật hơn**, thay một NPC; mỗi đội vẫn đủ 3 vị trí.
- Đánh đu là **đu đôi truyền thống**, hai người đứng chung bàn đu; người thật có thể chơi cùng NPC hoặc người thật khác.
- Điều khiển đánh đu: **giữ nút để nhún lấy đà, thả nút thì đu chậm dần**.
- Mỗi lượt đánh đu kéo dài **60 giây**, hết lượt phải nhường chỗ; muốn tham gia tiếp phải tự chọn **“Chơi lại”**, không tự bắt đầu lượt mới.
- Bắt vịt: người chơi **bơi dưới ao đuổi bắt vịt cùng NPC**.
- Khi bơi đến đủ gần vịt, người chơi **bấm một lần để bắt**.
- Câu cá: **thả câu, đợi cá cắn rồi giữ nút để kéo cá dần vào bờ**.
- Cá câu được **để trong giỏ tạm của lượt chơi**, có thể mang đến điểm phóng sinh để thả.
- Điểm phóng sinh hỗ trợ **cả cá chuẩn bị sẵn cho mọi người lẫn cá tự câu trong giỏ**.
- Bơi lội là **bơi tự do cùng NPC**, không thêm đua bơi.
- Cảnh quan ao: **bờ cỏ tự nhiên, xen bậc đá xuống nước và sàn gỗ nhỏ để câu cá/phóng sinh**.
- Lối tiếp cận hai khu **chỉ qua cổng chính**, rồi theo đường ngoài khuôn viên; **không mở cổng phụ** ở tường hai bên.
- Khi trò chơi kín chỗ người thật, người dùng **đứng xem rồi tự bấm tham gia lại**; không có hàng chờ hoặc lời mời tự động.

Chiều dài khuôn viên trong `layout-data.ts` hiện là khoảng **33,1 m** (số đo mô hình, không phải đo đạc thực địa). Khi triển khai, lấy chiều dài theo `COMPOUND` để hai khu khớp khuôn viên.

## Mã đã triển khai

| Phần | Vị trí |
| --- | --- |
| Ao, sân chơi, cảnh quan, NPC, UI giữ/thả nút | `frontend/src/components/game/temple-scene/outdoor/` |
| Luật chung, thời gian và kết quả | `frontend/src/lib/game-outdoor.ts` |
| Câu cá, giỏ tạm và sổ cá trên trình duyệt | `frontend/src/lib/game-local-fishing.ts` |
| Hình dáng và màu từng loài cá | `frontend/src/components/game/temple-scene/outdoor/fish-shapes.ts` |
| Camera sau lưng nhân vật | `frontend/src/components/game/temple-scene/camera-follow.ts` |
| Giới hạn camera trong gian thờ, làm mờ vật che | `frontend/src/components/game/temple-scene/camera-bounds.ts`, `see-through.ts` |
| Nút và luật hành lễ, nén hương đã cắm | `frontend/src/components/game/temple-scene/hud/ritual-controls.tsx`, `ritual/` |
| Nhịp "Hò… dô!", dàn cảnh và thanh thế trận | `frontend/src/components/game/temple-scene/outdoor/folk-rhythm.ts`, `folk-scene.tsx`, `contest-hud.tsx` |
| Nút hành động tròn dùng chung | `frontend/src/components/game/temple-scene/hud/context-button.tsx` |
| API đọc và thao tác chơi chung | `frontend/src/app/api/game/outdoor/route.ts` |
| Bảng/RPC Supabase dùng cập nhật nguyên tử theo version | `frontend/supabase/migrations/20261209000025_game_outdoor.sql` |
| Kiểm thử reducer và API | `frontend/src/lib/__tests__/game-outdoor.test.ts`, `frontend/src/app/api/game/outdoor/route.test.ts` |
| Kiểm thử migration và cạnh tranh ghi trên PostgreSQL tạm | `frontend/scripts/check-outdoor-db.mjs` |

## Kiến trúc bản thử

- Frontend Next.js/R3F trên Vercel; API server xác thực người gọi rồi xử lý lệnh ngắn.
- Supabase giữ một phòng `village`, không lưu ván trong bộ nhớ của riêng một Vercel Function.
- API đọc version + thời gian database, áp luật chung rồi compare-and-swap qua RPC; nếu có người khác ghi trước thì đọc lại để xử lý, không ghi đè mất dữ liệu.
- Chuyển động dùng Realtime hiện có. Snapshot của hoạt động đồng bộ khoảng 1,5 giây/lần; render chuyển động tại client.
- Chế độ chơi chung dùng tài khoản hiện có. Chế độ **Thử với NPC** chạy riêng trên máy, để xem và thử khi chưa có backend.
- Giữ luật không tính điểm; không thêm bảng xếp hạng.

## Task và trạng thái

| ID | Task | Trạng thái |
| --- | --- | --- |
| EX-01 | Luật chơi, hợp đồng dữ liệu frontend/backend | Đã có; các mặc định bổ sung ghi trong hướng dẫn |
| EX-02 | Ao, sân chơi, đường qua cổng chính, cây/hoa/ghế và giới hạn bản đồ | Đã có |
| EX-03 | Migrations, quyền, giữ chỗ/xếp đội/vòng đời ván nguyên tử | Đã có; kiểm thử database tạm đạt |
| EX-04 | Đồng bộ hoạt động, nhân vật, giữ/thả nút và vào/rời | Đã có; cần kiểm tra hai tài khoản trên project đích sau migration |
| EX-05 | Kéo co và đẩy gậy | Đã có; đã thử trên trình duyệt local |
| EX-06 | Đu đôi, lấy đà, 60 giây và chơi lại | Đã có; luật thời gian được kiểm thử tự động |
| EX-07 | Bơi, NPC bơi/bắt vịt, bắt vịt một lần | Đã có; đã kiểm tra trình duyệt local |
| EX-08 | Câu cá, giỏ tạm, hai nguồn cá phóng sinh | Đã có; đã kiểm tra trình duyệt local |
| EX-09 | Kiểm tra types, lint phần thay đổi, test luật/API, build và responsive | Đạt types, lint phần thay đổi, 98 tests, build và kiểm tra trình duyệt |
| EX-10 | Chuẩn bị Vercel/Supabase | Bản đầu và bản 2027-01-02 đã lên Production |

## Việc cần xác minh trước khi công bố production

- Project/môi trường Vercel và Supabase đích; migration nào đã được áp dụng.
- Chính sách đăng nhập: bản này dùng tài khoản hiện có, spec mini-game cũ từng yêu cầu Google-only. Chưa tự thay đổi quyết định sản phẩm này.
- Duyệt thông số mặc định bổ sung: số chỗ câu/cá/vịt, giỏ tạm, timeout, luật nhường chỗ chi tiết.
- Kiểm thử hai tài khoản với Supabase đích, tải thực tế và thiết bị iOS/Android thật.
- Xử lý 6 lỗi lint cũ và cấu hình test mặc định của toàn repository nếu yêu cầu tất cả check đều đạt.

## Hướng dẫn

- [Chạy thử và chuẩn bị deploy](GAME-OUTDOOR-DEPLOY.md): điều khiển, thông số mặc định, kiểm thử, migration và cấu hình Vercel/Supabase.
- [Spec mini-game trước phần mở rộng](MINI-GAME-SPEC.md).

## Cập nhật đã chốt: tập trung tham quan và hành lễ

- Chỉ hiện bảng/hướng dẫn ngoài trời khi đến đúng chỗ chơi; không hiện bảng Ao & sân chơi ở cổng hoặc trong khu tham quan.
- Nút hành động bên phải thay theo ngữ cảnh: trò đang tham gia, bơi/bắt vịt, câu cá, phóng sinh hoặc Thắp hương/Vái/Quỳ lạy trong gian thờ. Không giữ nút chào hỏi trong các hoạt động đó.
- Câu cá, kéo cá, giỏ tạm và thả cá chạy riêng trên trình duyệt, không gửi lệnh hay hoạt ảnh câu lên server. Danh sách cá và luật câu hiện tại ở mục cập nhật 2027-01-01; cá mập và cá đuối là cá đặc biệt trong game.
- Kéo cá lên bờ xong bấm **Cho vào giỏ**, có động tác cất cá; dừng trước khi cất thì cá không được thêm vào giỏ. Giỏ mất khi tải lại/đóng game.
- Chỉ một NPC bơi đuổi vịt, dùng bơi ếch; một cụ già câu cá; một nữ trung niên phóng sinh. Giữ khoảng cách thân người với vịt, đặt NPC trên sàn tránh cột biển chỉ dẫn.
- Kéo co/đẩy gậy có chuyển động giằng qua lại; hết ván hiện bong bóng bên thắng và lời chúc mừng, vẫn không tính điểm.
- Thắp hương có châm, nâng, vái, dâng và hạ tay; lời dẫn giải thích lòng biết ơn tổ tiên, sự kính trọng/khiêm nhường và khoảng tĩnh tâm, không hứa hẹn tác dụng tâm linh.
- Mobile: Thoát, Nhân vật, Chụp ảnh chỉ hiện icon, giữ tên truy cập cho trình đọc màn hình. Desktop giữ icon và chữ.


- Bổ sung: ẩn đếm ngược khỏi UI (vẫn giữ thời lượng ván đã chốt); hết lượt nhân vật quay về trò vừa chơi để xem kết quả. Zoom out tối đa 40 m, hỗ trợ chụm hai ngón trên mobile.

- Bỏ bảng hướng dẫn hành lễ tự hiện vì che không gian mobile. Ý nghĩa tưởng nhớ giữ trong nội dung tương tác Thắp hương khi người chơi chủ động mở. Khi nhân vật ở trong gian thờ, camera không vượt tường hoặc mái dù zoom/orbit tối đa.

## Cập nhật 2027-01-01: camera, nút hành động và câu cá

### Người dùng yêu cầu

- Camera cố định sau lưng nhân vật. Vẫn kéo để xoay xem xung quanh, thả tay thì về góc sau lưng. Zoom giữ nguyên.
- Hành động như câu cá, bắt vịt thay vào vị trí nút **Xem** để màn hình thoáng hơn, ưu tiên mobile.
- Thêm loài cá, vẽ cá đẹp hơn, làm game câu cá cuốn hút hơn và học từ các game câu cá khác.

### Cách triển khai (mặc định của bản thử, chưa được duyệt riêng)

**Camera và nút**

- Thả tay thì cả góc ngang và góc dọc đều về chỗ cũ. Xoay nhìn không làm đổi hướng đi.
- Trò dân gian nhìn chếch (kéo co khoảng 23°, đẩy gậy và đánh đu khoảng 35°), ngồi ghế nhìn từ bên cạnh, vì nhìn thẳng từ sau sẽ bị che.
- Cây che tầm nhìn thì mờ đi.
- Một nút tròn đổi theo ngữ cảnh: Xem, Câu cá, Bắt vịt, Kéo co, Phóng sinh… Khách chưa đăng nhập thấy **Thử với NPC** ngay trên nút này ở các trò chơi chung.

**Câu cá**

| Cấp | Loài |
| --- | --- |
| Thường | Cá rô, cá diếc, cá rô phi |
| Ít gặp | Cá mè, cá chép, cá trê |
| Hiếm | Cá trắm, cá quả, cá chép đỏ |
| Đặc biệt | Cá đuối, cá mập, cá chép vàng |

- Chờ 3–8 giây, có 0–2 lần cá rỉa giả. Phao chìm hẳn mới giật cần.
- Giữ nút để kéo; cá vùng thì thả tay cho dây chùng. Cá thường không làm đứt dây.
- Có thể mất cá khi giật sớm, giật muộn, đứt dây hoặc để dây chùng quá lâu. Trước đây cắn câu là chắc chắn bắt được.
- Loài chưa bắt được cắn câu nhiều gấp đôi, để sổ cá đầy dần.
- **Sổ cá** ghi loài, số con và con lớn nhất, lưu trên trình duyệt này. Giỏ cá vẫn mất khi tải lại. Không tính điểm, không bảng xếp hạng, không gửi lên server.
- Cỡ cá là số của game, không phải số liệu sinh học.

**Nguồn tham khảo luật chơi:** [Animal Crossing](https://play.nintendo.com/news-tips/tips-tricks/fishing-new-horizons-tips-and-tricks/) (rỉa giả, phao chìm, bóng cá), [Genshin Impact](https://genshin-impact.fandom.com/wiki/Fishing) (giữ/thả theo độ căng dây), [Stardew Valley](https://stardewvalleywiki.com/Fishing) (kỷ lục cỡ cá, cá hiếm khó hơn).

## Cập nhật 2027-01-02: gian thờ, hành lễ và trò chơi dân gian

### Người dùng yêu cầu

- Trong nhà thờ bị vướng xà nhà nhiều, cần thoáng hơn.
- Tối ưu các hành động trong nhà thờ.
- Tiếp tục tối ưu các trò chơi dân gian, tham khảo game đã có để chơi hay hơn.

### Cách triển khai (mặc định của bản thử, chưa được duyệt riêng)

**Tầm nhìn trong gian thờ**

- Camera luôn ở dưới xà và trong tường, ra vào đúng ô cửa. Mức zoom của người chơi giữ nguyên, nhưng trong gian thờ camera chỉ lùi tối đa 9 m.
- Cột, hoành phi, câu đối và người đi lễ đứng chắn trước nhân vật thì mờ đi.
- NPC nhường ban thờ người chơi đang đứng, sang ban khác hoặc đi ra.

**Hành lễ**

- Ba nút **Thắp hương**, **Vái**, **Quỳ lạy** ở góc phải dưới, kèm nút nhỏ xem ý nghĩa. Máy tính: phím 1/2/3 và E.
- Bấm là nhân vật tự quay về ban thờ gần nhất. Thắp hương thì đi tới chiếu từ bất kỳ đâu trong gian thờ; vái và quỳ lạy chỉ đi khi cách chiếu dưới 2 m.
- Trong lúc lễ, các nút nhường chỗ cho tên bước đang làm (Châm hương, Vái 1/3, Dâng hương…). Di chuyển để dừng lễ.
- Nén hương đã dâng đứng trong bát hương và cháy khoảng 90 giây.

**Kéo co, đẩy gậy, đánh đu**

- Nhịp "Hò… dô!" 1,6 giây: vòng tròn khép vào nút đúng lúc cần bấm. Bấm đúng nhịp thì động tác mạnh hơn, **không** làm tăng khả năng thắng.
- Thanh thế trận cho thấy dây hoặc gậy đang nghiêng về bên nào. Cuối ván hai bên ghì ở giữa, rồi bên thua bị kéo qua vạch hoặc đẩy khỏi vòng, bên thắng ăn mừng.
- Đánh đu: hai người đứng đối mặt, thay nhau nhún ở điểm thấp nhất; có thước đo độ cao. Đà lên và xuống chậm hơn trước.
- Kết quả vẫn ngẫu nhiên, không hiện đồng hồ.

**Cầm trịch, ba keo thắng hai và âm thanh** (2027-01-02)

- Mỗi sân có một người cầm trịch mặc áo dài, khăn đóng: giơ cờ lúc "Hò…", hạ cờ và đánh trống lúc "dô!", chỉ cờ về bên thắng khi xong.
- Kéo co: bên nào thắng hai keo trước thì thắng ván. Người chơi ngồi nguyên chỗ giữa các keo, hết ván mới rời. Đẩy gậy vẫn một ván một.
- Hai chấm tròn mỗi bên trên thanh thế trận là số keo đã thắng. Người đứng xem thấy tỉ số trong bong bóng kết quả.
- Lời báo chỉ nói ai thắng, không nói lý do và không nhắc tới may rủi.
- Âm thanh tạo bằng Web Audio, không có file âm thanh: trống, gõ tang trống, "Hò… dô!", tiếng vỗ tay. Nghe rõ trong khoảng 4 m, hết ở 17 m, chỉ nghe sân gần hơn.
- Bật sẵn, nút loa ở hàng nút trên cùng để tắt; lựa chọn lưu trên trình duyệt này.
- Ván đang chạy bằng bản cũ trên server không có tỉ số: bản mới coi là ván một keo, không cần migration.

**Nguồn tham khảo:** [Kéo co](https://vi.wikipedia.org/wiki/K%C3%A9o_co), [Đánh đu ngày Tết ở Nghệ An](https://etime.danviet.vn/tu-dong-bang-den-mien-nui-o-nghe-an-danh-du-la-mot-phan-hon-cot-moi-do-tet-den-xuan-ve-d1401165.html), [Tug o' War trong Mario Party](https://www.mariowiki.com/Tug_o'_War). TODO: chưa mở được văn bản luật đẩy gậy để đối chiếu.

### Chờ người dùng quyết định

- Hai ban thờ bên thờ ai: người dùng báo chưa xác định (2027-01-02), nội dung hiện là tạm.
