# Icon website trên màn hình chính

- Trang có nút **Thêm vào màn hình chính**: `/ho-phan`, dưới các liên kết chính trong phần giới thiệu.
- Icon: ấn chữ **潘**, nền đỏ và chữ vàng theo `ClanSeal` của website.
- Tên dưới icon: **Họ Phan**. Trang mở khi khởi chạy: `/ho-phan`.
- Android / Chrome: dùng hộp cài đặt nếu trình duyệt cung cấp; nếu không, dùng menu **Thêm vào màn hình chính** / **Cài đặt ứng dụng**.
- iPhone / iPad: mở trang trong Safari → **Chia sẻ** → **Thêm vào MH chính** → **Thêm**.
- Trong Zalo / Facebook: mở bằng trình duyệt ngoài trước.
- Chạy dưới dạng website độc lập khi hệ điều hành hỗ trợ; vẫn cần Internet. Không có file APK hoặc khả năng sử dụng ngoại tuyến.

## Triển khai và kiểm tra

Deploy frontend qua quy trình Git/Vercel hiện có. Không cần migration hoặc biến môi trường mới.

1. Mở `/ho-phan` trên domain HTTPS đã deploy và bấm **Thêm vào màn hình chính**.
2. Kiểm tra native install trên Android, hoặc hướng dẫn Safari trên iPhone.
3. Hoàn thành thêm, đóng trình duyệt, bấm icon **潘**: phải vào `/ho-phan`.
4. Kiểm tra link gia phả và nhà thờ ảo vẫn hoạt động. Trong chế độ standalone, nút thêm icon được ẩn.
5. Thử hủy cài đặt: không báo cài thành công; vẫn có thể mở lại hướng dẫn.

Manifest: `frontend/public/ho-phan/manifest.webmanifest`. PNG 192/512, Apple 180 và maskable 512 nằm trong `frontend/public/ho-phan/icons/`. `seal.svg` lưu hình nguồn, dùng font Songti SC hoặc font chữ Hán serif tương thích khi xuất lại PNG. PNG đã xuất sẵn nên điện thoại không cần font chữ Hán này.

TODO: xác minh cài đặt, khởi chạy và bố cục trên Android/iPhone thật sau deploy.
