# Võ Lâm Idle (Docker Local)

Gói chạy cục bộ bằng Docker cho máy chủ và giao diện Võ Lâm Idle (thuần Node.js built-in, không dùng thư viện ngoài).

## Yêu cầu chuẩn bị

- Docker và Docker Compose v2 (`docker compose`).
- Image đóng gói `assets/` có trong checkout, không cần bind tài nguyên để khởi động. Dùng checkout sạch, đầy đủ (không sparse). Không thêm secret, dữ liệu người chơi hoặc tài nguyên private vào build context.
- Bộ public chưa tương đương live: thiếu các tile training110/119, giá vũ khí, icon, cánh và sprite Hoa Sơn. Để tái dựng đầy đủ cần bộ tài nguyên được phép phân phối. Không publish gói private. Nếu có bộ đầy đủ được cấp quyền, có thể mount riêng vào `/game/assets` chỉ đọc.
- Cờ mặc định: `VOLAM_HOA_SON_PREVIEW=1`, `VL_BOT_LUYEN_CONG=1`, `VOLAM_LIEN_DAU_PREVIEW=1`. Compose dùng admin standalone trên loopback; không mở trực tiếp ra Internet.


## Cài mới bằng mã nguồn hoặc GHCR image

### Build từ checkout

```bash
docker compose up --build
```

Hoặc chạy nền:

```bash
docker compose up -d --build
```

### Chạy GHCR image

Dùng tag `sha-<commit-sha>` đã build thành công sau thay đổi đóng gói tài nguyên (Linux/amd64).


Tạo `compose.image.yaml` trong thư mục mới với nội dung sau (thay `<commit-sha>` bằng commit SHA thực tế sau CI; nếu dùng digest, thay toàn bộ giá trị `image` bằng `ghcr.io/antiantiops/volam-idle@sha256:<digest>`):

```yaml
services:
  game:
    image: ghcr.io/antiantiops/volam-idle:sha-<commit-sha>
    platform: linux/amd64
    ports:
      - "127.0.0.1:8101:8101"
    environment:
      VL_DU_LIEU: /data
      VL_ADMIN_MODE: standalone
      VOLAM_HOA_SON_PREVIEW: "1"
      VL_BOT_LUYEN_CONG: "1"
      VOLAM_LIEN_DAU_PREVIEW: "1"
    volumes:
      - type: bind
        source: ./data
        target: /data
    restart: unless-stopped
```

Chuẩn bị bind directory rỗng, có quyền ghi cho user container UID/GID `1000`. Ví dụ trên Linux:

```bash
mkdir -m 0750 data
sudo chown 1000:1000 data
```

Chạy từ cùng thư mục:

```bash
docker compose -f compose.image.yaml pull
docker compose -f compose.image.yaml up -d
```

Sau khi máy chủ chạy, mở trình duyệt tại:

- `http://localhost:8101`

Cổng mặc định chỉ bind vào `127.0.0.1:8101` trên máy host.

## Tạo tài khoản quản trị đầu tiên

Với Compose standalone mặc định, bootstrap tài khoản quản trị qua portal:

1. Mở `http://localhost:8101/admin/tao-tai-khoan`.
2. Lấy mã dùng một lần từ log dịch vụ `game`: `docker compose logs game` (bản build) hoặc `docker compose -f compose.image.yaml logs game` (bản GHCR). Giữ mã riêng tư.
3. Nhập mã, chọn tên đăng nhập và mật khẩu. Tài khoản đầu tiên tự có quyền `admin`.
4. Đăng nhập game trên cùng origin `http://localhost:8101`, rồi mở lại portal để quản lý tài khoản.

Portal chỉ mở form thiết lập trên bộ cài mới chưa có dữ liệu người chơi. Nếu đã có admin, dùng tài khoản hiện có. Dữ liệu cũ hoặc không đọc được không tự mở lại form.

CLI vẫn có thể dùng như phương án khôi phục thủ công. Lệnh dưới đây dùng Compose mặc định và tạo `admin` mà không lưu mật khẩu vào lịch sử lệnh. Với bản GHCR, thêm `-f compose.image.yaml` ngay sau `docker compose`:

```bash
(
  read -rsp 'Mật khẩu: ' VL_PASS || exit 1
  printf '\n'
  export VL_PASS
  docker compose exec -e VL_PASS game sh -c 'node quan-tri.js them admin "$VL_PASS"'
)
```

## Lưu trữ dữ liệu (Persistence)

Dữ liệu tài khoản, nhân vật, nhật ký và bản sao lưu hàng ngày lưu tại `/data` trong container qua `VL_DU_LIEU=/data`. Compose build dùng named volume `game_data`; ví dụ GHCR dùng bind directory `./data`. Sao lưu định kỳ, giữ nguyên quyền file.

## Dừng máy chủ

```bash
docker compose down
```

Lệnh này dừng và gỡ container nhưng giữ nguyên named volume `game_data`. Với ví dụ GHCR, `docker compose -f compose.image.yaml down` giữ nguyên `./data`.

## Migration dữ liệu

Ví dụ Linux: chuyển `/data` từ named volume hoặc bind mount cũ sang `./data` của `compose.image.yaml`. Dùng image cùng phiên bản với máy nguồn trước; nâng cấp riêng sau khi kiểm tra. Chạy các lệnh bên dưới với quyền quản trị. Giữ archive ngoài thư mục public vì chứa dữ liệu người chơi.

**Máy nguồn:** thay `ten-container-nguon` bằng đúng container đang gắn dữ liệu cũ. Dừng mọi tiến trình ghi vào dữ liệu. Dùng `docker stop`, không dùng `docker compose down`, vì cần giữ container để chạy `docker cp`.

```bash
(
  set -eu
  umask 077
  container='ten-container-nguon'
  backup=$(mktemp -d)
  docker stop "$container"
  mkdir "$backup/data"
  docker cp -a "$container:/data/." "$backup/data/"
  cd "$backup"
  tar -czf data.tar.gz -C data .
  tar -tzf data.tar.gz >/dev/null
  sha256sum data.tar.gz > data.tar.gz.sha256
  printf 'Backup: %s\n' "$backup"
)
```

**Máy đích:** chuyển an toàn cả hai file backup. Chuẩn bị `compose.image.yaml` và bộ tài nguyên nếu cần nhưng chưa khởi động đích. Trong thư mục chứa `compose.image.yaml`, thay `/path/to/backup` bằng thư mục backup đã nhận:

```bash
(
  set -eu
  backup='/path/to/backup'
  (cd "$backup" && sha256sum -c data.tar.gz.sha256)
  mkdir -m 0750 data  # Dừng nếu data đã tồn tại; không ghi đè.
  tar --same-owner --same-permissions -xzf "$backup/data.tar.gz" -C data
  chown 1000:1000 data
)
```

Trước khi start, xác nhận `data/` có dữ liệu cũ, `assets/` khớp bộ tài nguyên hiệu lực của phiên bản live cần tái dựng và không còn writer nào khác. Sau đó start bằng lệnh GHCR ở trên; đăng nhập bằng tài khoản cũ, kiểm tra nhân vật cũ và tài nguyên trong game. Giữ bản sao lưu/archive tới khi xác minh xong. Nếu nguồn mount riêng `cau-hinh.json`, sao chép file đó qua kênh riêng và thêm bind chỉ đọc vào `/game/cau-hinh.json` trước khi chạy; file này không nằm trong `/data`. Không commit cấu hình riêng hay secret.

Rollback: dừng target trước; khởi động lại nguồn từ dữ liệu cũ chỉ khi chưa có write mới ở target. Nếu target đã nhận write, không chuyển ngược bằng cách chép đè; cần reconcile/restore có kiểm chứng để tránh mất dữ liệu.

## Tùy chỉnh gameplay

Một số tệp chính liên quan tới gameplay và cấu hình cục bộ:

- `cau-hinh.json` — hệ số kinh nghiệm, rơi đồ, nội công, luyện kỹ năng và thông số máy chủ.
- `src/game/vocong.js` — xử lý thi triển và sát thương võ công phía client.
- `may-chu/doi-phai.js` — xử lý đổi môn phái phía máy chủ.

## Ghi nhận

Tác giả gốc / credit: **Heo Búy**.
