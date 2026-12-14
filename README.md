# Mastery

[Mastery](https://hapstri.github.io/mastery/) là ứng dụng lớp học trực tuyến cho gia sư, học sinh và phụ huynh. Mã nguồn ứng dụng ở `work/nephoc/`, phông chữ ở `work/fonts/`. Hướng dẫn Supabase ở [work/backend/HUONG-DAN-SUPABASE.md](work/backend/HUONG-DAN-SUPABASE.md).

Chạy `python3 work/build.py` để tạo `output/mastery.html` và `output/mastery.zip`. Khi có commit mới trên GitHub, workflow **Mastery** dựng lại hai tệp. Trong tab **Actions**, mở lần chạy tương ứng và tải artifact **mastery**.

GitHub Pages dùng nguồn **GitHub Actions**. Mỗi lần cập nhật nhánh mặc định, workflow tự triển khai nếu bản dựng thành công. Tệp HTML đã tải về máy là bản tại thời điểm tải.
