# Dương Môn (13, Kim)

Bản vá cho runtime Ba Lăng, không phải bản game độc lập. Nền runtime có thay đổi riêng so với Git. Không ghi đè toàn bộ thư mục game bằng checkout này. Không chứa kho tài nguyên, tài khoản hoặc save.

## Dựng trong thư mục riêng, trống

Đặt `S` là đường dẫn tuyệt đối tới `scripts/yangmen`. Cần Python 3, Pillow, iconv (TCVN), `../xiaoyao/levels.py`, `../daothuan/spr.py`. Cung cấp `baseline/` từ runtime trước Dương Môn, `sv/settings/` (skills, missles, item/rangeweapon), `cl/` (bảng vũ khí, Lua kỹ năng và `spr/Ui/*/yangmen`), `fx/` đã giải gói (tên đường dẫn gốc dạng hex + đuôi), `obj-bow01.png` từ client được phép sử dụng. Giữ nguyên byte tên file theo quy ước của bộ chuyển đổi.

```sh
python3 "$S/levels.py"
python3 "$S/icons.py" .
python3 "$S/pack.py"
python3 "$S/bow.py"
```

Đầu ra `overlay/` chỉ gồm dữ liệu kỹ năng và vật phẩm. Cần bổ sung riêng `assets/web/jxchar/jxchar.json` có mẫu 350 cùng 392 cặp PNG/JSON ở `assets/web/jxchar/wear/yangmen/`. Không thay bằng tay không. Giữ nguyên tài nguyên cùng thư mục và mount con `closeweapon`.

Tại bản sao riêng của nền runtime, kiểm tra rồi áp 9 thay đổi JS. Dừng khi sai nền, có offset hoặc reject.

```sh
patch --dry-run --batch --forward --fuzz=0 -p1 < "$S/runtime.patch"
patch --batch --forward --fuzz=0 -p1 < "$S/runtime.patch"
```

## Kiểm thử

Chạy ở gốc runtime đã ghép đủ dữ liệu, Node 24, môi trường thử không dùng save thật. Các bài dưới kiểm module, không thay thế kiểm trình duyệt hoặc đăng nhập lại.

```sh
set -e
for t in books loadout purchase pvp tong-kim dai-thanh-90.test; do node --input-type=commonjs - < "$S/$t.cjs"; done
for t in drop party smith; do (cd may-chu && node --input-type=commonjs - < "$S/$t.cjs"); done
for t in combat los resist; do node --input-type=module - < "$S/$t.mjs"; done
```

20 chiêu học được, 16 ID phụ. Không suy ra chiêu cấp 180 hoặc bảng kinh nghiệm mới từ cấp tối đa. Thử bậc 25 của 1787 bằng dữ liệu mô phỏng. Thương dùng `meleeweapon:31..40`, Cung dùng `rangeweapon:41..50`. Shop 37 giữ hai Thương trắng đầu, không thêm Cung vào shop hoặc sửa giá và tỷ lệ rơi.

## Đối chiếu JX-Nim (`jx-nim.patch`)

`src/game/skilltip.js` cập nhật trực tiếp trong repo. Hai tệp nền runtime `src/game/vocong.js` và `src/game/tkbot.js` áp bằng `jx-nim.patch` (dừng khi lệch nền hoặc có reject) và đối chiếu mã băm bằng `jx-nim.sha256`. 7 tệp SPR mới trong `assets/web/vocong/spr/` trích riêng từ bộ nguồn JX-Nim được phép sử dụng, không đưa vào Git.

```sh
patch --dry-run --batch --forward --fuzz=0 -p1 < "$S/jx-nim.patch"
patch --batch --forward --fuzz=0 -p1 < "$S/jx-nim.patch"
node --input-type=module - < "$S/jx-nim.mjs"
```

Giữ mốc cấp Web 10–70 và âm va chạm sẵn có cho `1805`/`1807` do nguồn không có `刀剑刺中声.wav`. Thuộc tính `skill_appendskillrandcomb` của `1786`/`1809` chỉ nạp dữ liệu, chưa có đường học chiến kỹ.

### Sau bản 223a266
Từ runtime 223a266, áp `patch --batch --forward --fuzz=0 -p1 < "$S/cadence.patch"`, lấy `src/game/skilltip.js` từ repo. Chạy `python3 "$S/req.py"` và dùng `overlay/assets/web/skill/skills.json` thay catalog trong bản dựng. Kiểm `sha256sum -c "$S/cadence.sha256"` và `node "$S/check.mjs"` từ thư mục bản dựng.

14 chiêu dùng ReqLevel để tính trần cộng điểm; tier nhận chiêu vẫn 10–70. Năm trạng thái dùng interval SPR theo mili giây, không đổi tick chiến đấu. Chưa có đối chứng thời gian từ client chạy thật.
