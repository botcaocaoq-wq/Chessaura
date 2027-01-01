# Aura Board: Cờ vua và Cờ vây 3D

## Đưa lên GitHub Pages
1. Tạo repository mới, tải toàn bộ thư mục này lên.
2. Settings > Pages > Deploy from a branch > `main`, thư mục `/docs`.
3. Đợi một lúc rồi mở đường link GitHub hiện ra.

## Bật chơi online (Firebase)
1. console.firebase.google.com > tạo dự án > thêm Web app > chép cấu hình vào `docs/firebase-config.js`.
2. Authentication > Sign-in method > bật Email/Password.
3. Realtime Database > Create database > tab Rules > dán nội dung `database.rules.json`.
4. Kiểm tra `databaseURL` đã có trong cấu hình.

## Chạy thử trên máy
`cd docs && python3 -m http.server 8000` rồi mở http://localhost:8000 (mở file trực tiếp sẽ không chạy).

## Sửa code
Sửa trong `src/`, rồi `npm install && npm run build`.

## Lưu ý
- Hạng do trình duyệt người chơi tự ghi, người rành code có thể gian lận. Không có khôi phục mật khẩu.
- Tuổi do người chơi tự khai, không phải xác minh thật. Bộ lọc chat theo tuổi chạy ở phía trình duyệt.
- AI cờ vua là Stockfish (GPLv3, xem `docs/STOCKFISH-LICENSE.txt`).

## Ghi chú
- Cờ vây tính điểm kiểu Nhật: đất + tù binh + komi 6.5. Hai bên bỏ lượt liên tiếp rồi đánh dấu quân chết.
- Nhạc mặc định được tạo bằng code. Chỉ nạp file nhạc mà bạn có quyền dùng; file đó chỉ lưu trên máy bạn.
- Phông chữ Grenze Gotisch (SIL Open Font License).
