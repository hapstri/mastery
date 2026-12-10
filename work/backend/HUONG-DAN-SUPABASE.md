# Kết nối lớp học

## Cài đặt một lần

1. Trong SQL Editor của dự án Supabase, chạy toàn bộ `supabase.sql`. Cần quyền chủ dự án. Script dùng phần mở rộng pgcrypto trong schema extensions, giữ dữ liệu lớp trong schema nh_private và chỉ mở các hàm RPC cho Data API. Giữ nh_private ngoài danh sách Exposed schemas. Có thể chạy lại script để cập nhật hàm.
2. Với lớp mới, chạy `select nh_private.rotate_owner_key();` và lưu khóa riêng. Khi nâng cấp lớp đã ghép nối, tiếp tục dùng khóa hiện tại. Script ở bước 1 cập nhật các hàm trên dự án hiện hữu trong một giao dịch.
3. Mở **Database** trên máy gia sư, mở khóa PIN rồi nhập khóa ghép nối. Địa chỉ dự án và publishable key của lớp đã có trong cấu hình triển khai.
4. Tạo hồ sơ trong **Hồ sơ học**, chọn các chuyên đề được giao, mở **Database → Đồng bộ danh mục**.
5. Gia đình mở [cổng lớp](https://hapstri.github.io/mastery/#lop), chọn **Tạo tài khoản**, chọn vai trò, tên đăng nhập và mật khẩu. Tài khoản mới chờ gia sư liên kết.
6. Trong **Database → Làm mới**, chọn **Liên kết** cạnh tên đăng nhập. Chọn một hồ sơ cho học sinh hoặc các hồ sơ con cho phụ huynh. Để thu hồi liên kết, chọn **Chưa liên kết** hoặc bỏ chọn các hồ sơ con. Việc lưu liên kết thu hồi phiên cũ của tài khoản. Gia đình đăng nhập lại để sử dụng quyền mới.

## Cách dữ liệu di chuyển

- Gia sư chủ động xuất bản đề và giao bài từ một thiết bị. Số phiên bản danh mục ngăn hai thao tác đang chạy đè lên nhau.
- Học sinh chọn vai trò, nhập username và mật khẩu. Máy chủ đối chiếu vai trò đã cấp, băm mật khẩu bằng bcrypt và cấp phiên ngẫu nhiên có hạn 30 ngày, được gia hạn khi sử dụng lớp (tối đa một lần mỗi ngày). Cơ sở dữ liệu chỉ giữ giá trị băm của mã phiên. Sau năm lần đăng nhập sai liên tiếp trong khoảng mười phút, tài khoản tạm khóa mười phút.
- Máy chủ gửi từng câu, chấm điểm và lưu sau mỗi đáp án. Cùng lượt và vị trí câu chỉ được ghi nhận một lần. Đăng nhập trên thiết bị khác để tiếp tục. Cổng lớp cần mạng để xác nhận đáp án. Có thể thử lại cùng câu khi kết nối trở lại.
- Phụ huynh xem trạng thái bài đang giao và điểm lượt gần nhất của các con được liên kết. Trang cập nhật 20 giây một lần khi đang mở. Gia sư có nút làm mới 100 lượt làm gần đây. Đăng xuất sẽ thu hồi phiên trên máy chủ.
- Sổ lỗi sai trong không gian học sinh lưu các câu sai mới trên trình duyệt theo tài khoản, lớp và hồ sơ. Tiến độ của bài được giao lấy từ Supabase. Sao lưu JSON và báo cáo cục bộ tiếp tục áp dụng cho các lượt làm trong không gian cá nhân. Bản này chưa nhập lịch sử làm ngoại tuyến vào hồ sơ trực tuyến.
