# Đao Thuẫn Vũ Hồn — bản offline
Mở sheets/<resId>.png để xem ngay. Cột 1–8 ứng với dir 0–7. Mỗi ảnh lấy một thời điểm, không phải toàn bộ chuyển động. 211/212: 160; 213/214: 161; 215/216: 162; 217/218: 163; 219/220: 164; 246/247: 165yh. Mỗi cặp lần lượt SwordShield và ShieldSword. resId là số dòng TSV trừ 1, không phải mã món đồ.

## Dữ liệu cục bộ (không kèm client)
Trong vuivui_v5.4.zip lấy Client_QSRpec_Ver5/data/{updatejx15.pak,spr.pak}. Dùng trình unpak JX1 hỗ trợ PACK/UCL NRV2B, mở riêng từng gói. Lọc selected.csv theo pack, tra jx_id hex 8 ký tự, xuất nội dung giải nén thành client/<path> đúng chữ hoa thường. Kiểm magic SPR\0 và đối chiếu frames,directions với CSV. Cần 222 tệp từ updatejx15.pak và 22 từ spr.pak; required.txt chỉ gồm 168 tệp vũ khí. Không trộn updatejx16 (10 tệp khác nội dung). Đây là lựa chọn dữ liệu offline, không khẳng định thứ tự nạp của package.ini.

Mở preview.html ở gốc ZIP sau giải nén bằng Chrome/Edge. Chọn thư mục client chứa spr/npcres/man và spr/npcres/woman. Chọn mã, kéo thanh khung, đổi cưỡi đứng/chạy. Trang dùng manifest nhúng cố định; scripts/daothuan/preview.html là mẫu chưa nhúng. Mã web trích từ repo, không phải toàn bộ ứng dụng. Chưa thay luồng mặc đồ V4.

## CLI (từ gốc ZIP, Python 3.10+)
```
python3 -m pip install Pillow
python3 scripts/daothuan/spr.py client/spr/npcres/man/MA_LW_160_ST01.spr out --align-canvas
python3 scripts/daothuan/spr.py client/spr/npcres out-raw
python3 scripts/daothuan/manifest.py client/settings/npcres rebuilt.json --encoding gbk
python3 scripts/daothuan/check.py daothuan_manifest.json
```
Dùng thư mục đầu ra mới. PNG RGBA và meta.json giữ tâm, offset, số hướng gốc. Với 56 tệp 162/163 ghi 1 hướng, preview dùng 8 theo 右手武器信息 khi tổng khung trùng. LW=8 khiên trái, RW=9 đao phải, thân=5. Ưu tiên frameOverrides[dir*framesPerDir+frame] trước zOrder[dir]. Các action: stand, walk, run, ride_stand, ride_run, attack. Trang chỉ hiển thị đứng, chạy và cưỡi. Trang phục mẫu: dòng dữ liệu 2, tóc 133, ngựa 1.

## Nguồn đối chiếu (GitHub)
- julianv22/jx-offline @089b033f1c7c1199893134457c2f0dee2928d36f: lấy client/settings/npcres/ cho lệnh manifest. Bảng 男主角 và 女主角: 左手武器, 右手武器, 右手武器信息, 未骑马关联表, 骑马关联表, 贴图顺序表 (.txt), kèm bảng bộ phận. Giữ tên và nội dung GBK.
- mapic91/MpcAsfTool @4b7aa5df0feeac97540ea5f870304d4a61068d42: SprDecode.cpp.
- minhthanh920/jx1-vs2022 @efd5ed3cf79f80cb4f219cddba132bcdcdd81f95: KNpcRes.cpp, KNpcResNode.cpp, XPackFile.cpp, KSprite.cpp.
- phucnb/JXLinux-8.1.11 @ff20fda5a34332b8d4b6c31b1c6c6d7f8227c764: đối chiếu trang bị, không lấy bảng tay từ bản server.
