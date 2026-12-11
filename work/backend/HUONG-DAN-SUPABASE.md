# Cài đặt lớp học Mastery

Trong SQL Editor của dự án Supabase, chạy `supabase.sql` bằng tài khoản chủ dự án. Có thể chạy lại để cập nhật các hàm và giữ dữ liệu hiện có. Giữ schema `nh_private` ngoài danh sách Exposed schemas.

## Sử dụng lớp Online

1. Gia sư đăng ký hoặc đăng nhập với vai trò **Gia sư**, mở **Quản lý lớp** và chọn **Tạo lớp**.
2. Học sinh và phụ huynh đăng ký theo vai trò. Trong **Học sinh và phụ huynh**, gia sư chọn lớp, thêm học sinh và liên kết tài khoản phụ huynh với từng em.
3. Trong **Kho đề và giao bài**, gia sư tải đề hoặc dán câu hỏi, lưu đề rồi chọn người nhận.
4. Học sinh mở **Bài được giao** để làm bài. Máy chủ lưu đáp án theo từng câu. Gia sư xem **Theo dõi kết quả** và phụ huynh xem **Tiến độ của con**.

Mở [Mastery Online](https://hapstri.github.io/mastery/#lop). Chế độ Offline lưu chuyên đề, hồ sơ, lượt làm và bản sao lưu trên thiết bị.

## Giao Benchmark

Chạy phiên bản `supabase.sql` đi kèm bản dựng để cập nhật các thao tác Benchmark. Trong **Kho đề và giao bài**, chọn tệp JSON có `exam_id`, `duration_seconds` và `clusters`. Tệp mẫu nằm ở `work/examples/benchmark.json` trong gói ZIP. Đoạn đọc hỗ trợ xuống dòng và đánh dấu phần gạch chân bằng `<u>…</u>`.

Học sinh có thể đổi đáp án đến khi nộp hoặc hết giờ. Bản nháp được lưu trong trình duyệt đang làm bài. Khi nộp lúc mất mạng, mở lại Mastery bằng cùng tài khoản và trình duyệt để gửi bài đã chốt. Kết quả học sinh gồm điểm và số câu đúng, sai. Câu bỏ trống tính vào số sai. Trong **Theo dõi kết quả**, gia sư có thể tải hoặc copy báo cáo JSON theo từng lượt.

### Gửi link cho học sinh làm với tư cách khách

Trong **Kho đề và giao bài**, bấm **Tạo link khách** trên một đề Benchmark đã lưu. Sao chép link và gửi cho học sinh. Mỗi học sinh mở link trên trình duyệt của mình, nhập họ tên rồi bấm **Bắt đầu làm bài**. Khi dùng chung thiết bị, chọn **Lượt làm mới** trên màn hình kết quả trước khi chuyển máy cho học sinh tiếp theo.

Sau khi học sinh nộp thành công, mở **Theo dõi kết quả**, chọn lớp và bấm **Làm mới** để xem tên, điểm và tải báo cáo JSON. Tên khách do học sinh tự nhập. **Đóng link** ngừng nhận lượt mới và vẫn cho phép các lượt đã bắt đầu nộp bài.
