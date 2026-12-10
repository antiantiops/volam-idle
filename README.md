# Võ Lâm Idle (Docker Local)

Gói chạy cục bộ bằng Docker cho máy chủ và giao diện Võ Lâm Idle (thuần Node.js built-in, không dùng thư viện ngoài).

## Yêu cầu chuẩn bị

- Docker và Docker Compose v2 (`docker compose`).
- Thư mục `assets/` được lấy cùng mã nguồn khi checkout repository. Docker image riêng lẻ không chứa tài nguyên này.

## Cấu trúc thư mục `assets`

Sau khi checkout repository, thư mục `assets/` đã nằm cạnh `compose.yaml`. Nếu bạn chỉ có Docker image, hãy lấy thư mục `assets/` từ một checkout hợp lệ và đặt cạnh `compose.yaml` trước khi khởi động:

```text
.
├── assets/          # Tài nguyên đi kèm checkout; không nằm trong Docker image
├── cau-hinh.json
├── chay-game.js
├── compose.yaml
├── Dockerfile
├── game.html
├── may-chu/
├── quan-tri.js
└── src/
```

`compose.yaml` mount `./assets` vào `/game/assets` ở chế độ chỉ đọc (`read_only: true`) với `create_host_path: false`, vì vậy checkout phải có `./assets` trên máy host trước khi chạy.

## Khởi động

```bash
docker compose up --build
```

Hoặc chạy nền:

```bash
docker compose up -d --build
```

Sau khi máy chủ chạy, mở trình duyệt tại:

- `http://localhost:8101`

Cổng mặc định chỉ bind vào `127.0.0.1:8101` trên máy host.

## Tạo tài khoản quản trị đầu tiên

Với Compose standalone mặc định, bootstrap tài khoản quản trị qua portal:

1. Mở `http://localhost:8101/admin/tao-tai-khoan`.
2. Lấy mã dùng một lần từ log dịch vụ `game` bằng `docker compose logs game`; giữ mã riêng tư và không chia sẻ.
3. Nhập mã, chọn tên đăng nhập và mật khẩu. Tài khoản đầu tiên tự có quyền `admin`.
4. Đăng nhập game trên cùng origin `http://localhost:8101`, rồi mở lại portal để quản lý tài khoản.

Portal chỉ mở form thiết lập trên bộ cài mới chưa có dữ liệu người chơi. Nếu đã có admin, dùng tài khoản hiện có. Dữ liệu cũ hoặc không đọc được không tự mở lại form.

CLI vẫn có thể dùng như phương án khôi phục thủ công. Lệnh dưới đây tạo `admin` mà không lưu mật khẩu vào lịch sử lệnh:

```bash
(
  read -rsp 'Mật khẩu: ' VL_PASS || exit 1
  printf '\n'
  export VL_PASS
  docker compose exec -e VL_PASS game sh -c 'node quan-tri.js them admin "$VL_PASS"'
)
```

## Lưu trữ dữ liệu (Persistence)

Dữ liệu tài khoản, nhân vật, nhật ký và bản sao lưu hàng ngày được lưu tại `/data` trong container thông qua biến môi trường `VL_DU_LIEU=/data` gắn với named volume `game_data`.

## Dừng máy chủ

```bash
docker compose down
```

Lệnh này dừng và gỡ container nhưng giữ nguyên dữ liệu trong named volume `game_data`.

## Cổng quản trị ngoài (tùy chọn)

Với Kong, đặt `VL_ADMIN_MODE=kong` và giới hạn email trên route quản trị ở Kong cho cả GET lẫn POST. App kiểm tra phiên admin của game, không đọc email từ proxy, và không cho thiết lập admin lần đầu qua route public. Route trả `403` nếu thiếu cấu hình bảo vệ:

- `VL_ADMIN_ORIGIN` — origin `https://...` chính xác (không có đường dẫn hay dấu `/` cuối), dùng để kiểm tra header `Origin` ở các yêu cầu `POST`.
- Secret file `/run/secrets/volam-admin-proxy` — mount qua Docker secret hoặc bind chỉ đọc chứa chuỗi khớp với header `x-volam-admin-proxy`.

Kong phải loại bỏ header `x-volam-admin-proxy` do client gửi và tự gắn giá trị nội bộ trên route quản trị. Chế độ `legacy` giữ cơ chế cũ, yêu cầu thêm `VL_ADMIN_EMAIL` và `x-userinfo` đã xác thực, chỉ dùng cho hệ thống đang migrate.

`compose.yaml` truyền sẵn hai biến môi trường với mặc định rỗng để chạy cục bộ luôn an toàn. Có thể đặt cấu hình qua `.env` cục bộ hoặc Docker secret mount; tệp `.env` đã nằm trong `.gitignore` — **không bao giờ** commit cấu hình thật hay secret vào repository.

## Tùy chỉnh gameplay

Một số tệp chính liên quan tới gameplay và cấu hình cục bộ:

- `cau-hinh.json` — hệ số kinh nghiệm, rơi đồ, nội công, luyện kỹ năng và thông số máy chủ.
- `src/game/vocong.js` — xử lý thi triển và sát thương võ công phía client.
- `may-chu/doi-phai.js` — xử lý đổi môn phái phía máy chủ.

## Ghi nhận

Tác giả gốc / credit: **Heo Búy**.
