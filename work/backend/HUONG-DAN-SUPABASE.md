# Kết nối lớp học

## Cài đặt một lần

1. Trong SQL Editor của dự án Supabase, chạy toàn bộ `supabase.sql`. Cần quyền chủ dự án. Script dùng phần mở rộng pgcrypto trong schema extensions, giữ dữ liệu lớp trong schema nh_private và chỉ mở ba hàm RPC cho Data API. Giữ nh_private ngoài danh sách Exposed schemas. Có thể chạy lại script để cập nhật hàm.
2. Chạy `select nh_private.rotate_owner_key();` và giữ khóa trả về cho riêng bạn. Chạy lại lệnh sẽ vô hiệu hóa khóa quản lý cũ.
3. Mở ứng dụng chủ lớp. Trong **Dữ liệu cá nhân → Quản lý kết nối**, mở khóa bằng PIN rồi nhập Project URL, publishable key (hoặc legacy anon key) và khóa ghép nối. Khóa ghép nối chỉ tồn tại trong bộ nhớ của thẻ. Mỗi lần tải lại trang, nhập lại khóa để quản lý.
4. Tạo hồ sơ học sinh trong **Hồ sơ học**, chọn chuyên đề được giao rồi bấm **Đồng bộ danh mục** trong cửa sổ quản lý kết nối. Mỗi lần xuất bản sẽ thay danh sách hồ sơ và bài đang giao. Các lượt làm trực tuyến giữ bản riêng của đề. Hồ sơ Cá nhân, PIN, bài nháp và lịch sử làm ngoại tuyến ở lại trên thiết bị.
5. Trong **Cấp tài khoản**, nhập username, mật khẩu và chọn hồ sơ. Học sinh gắn một hồ sơ. Phụ huynh có thể gắn nhiều hồ sơ. Phát riêng thông tin đăng nhập cho từng người.
6. Khi sẵn sàng cho gia đình dùng, đặt `index.html` lên một địa chỉ HTTPS mà gia đình có thể truy cập. Mở bản đó và sao chép liên kết lớp trong cửa sổ quản lý. Phần sau `#lop` chỉ mang thông tin kết nối công khai. Nếu đổi địa chỉ của bản gia sư, hãy xuất và khôi phục bản sao cục bộ trước khi đồng bộ danh mục. Bản preview cá nhân của Codex dành cho chủ môi trường.

## Cách dữ liệu di chuyển

- Gia sư chủ động xuất bản đề và giao bài từ một thiết bị. Số phiên bản danh mục ngăn hai thao tác đang chạy đè lên nhau.
- Học sinh chọn vai trò, nhập username và mật khẩu. Máy chủ đối chiếu vai trò đã cấp, băm mật khẩu bằng bcrypt và cấp phiên ngẫu nhiên có hạn 12 giờ. Cơ sở dữ liệu chỉ giữ giá trị băm của mã phiên. Sau năm lần đăng nhập sai liên tiếp trong khoảng mười phút, tài khoản tạm khóa mười phút.
- Máy chủ gửi từng câu, chấm điểm và lưu sau mỗi đáp án. Cùng lượt và vị trí câu chỉ được ghi nhận một lần. Đăng nhập trên thiết bị khác để tiếp tục. Cổng lớp cần mạng để xác nhận đáp án. Có thể thử lại cùng câu khi kết nối trở lại.
- Phụ huynh xem trạng thái bài đang giao và điểm lượt gần nhất của các con được liên kết. Trang cập nhật 20 giây một lần khi đang mở. Gia sư có nút làm mới 100 lượt làm gần đây. Đăng xuất sẽ thu hồi phiên trên máy chủ.
- Sổ lỗi sai trong không gian học sinh lưu các câu sai mới trên trình duyệt theo tài khoản, lớp và hồ sơ. Tiến độ của bài được giao lấy từ Supabase. Sao lưu JSON và báo cáo cục bộ tiếp tục áp dụng cho các lượt làm trong không gian cá nhân. Bản này chưa nhập lịch sử làm ngoại tuyến vào hồ sơ trực tuyến.
