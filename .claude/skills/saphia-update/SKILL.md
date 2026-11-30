---
name: saphia-update
description: Cập nhật dữ liệu website Sun Saphia Residence — bảng hàng (trạng thái, giá), thêm ảnh phối cảnh/mặt bằng/layout mới, chỉnh hotspot căn hộ trên mặt bằng tầng. Dùng khi người dùng đưa file bảng hàng, ảnh mới, hoặc báo hotspot/diện tích sai.
---

# Cập nhật dự án Sun Saphia Residence

Đọc `CLAUDE.md` ở gốc trước. Mọi dữ liệu nằm trong `web/src/data/project.ts`.

## Bảng hàng (trạng thái căn)
1. Đọc file bảng hàng (xlsx/csv) người dùng đưa; ánh xạ mã căn về dạng `SP` + tầng 2 ký tự + số căn (ví dụ `SP0812B`, `SP3A05`, `SP12A19`).
2. Điền vào `STATUS_OVERRIDES` (`available` | `reserved` | `sold`), đặt `DEMO_STATUS = false`.
3. Báo lại các mã căn trong file không khớp với dữ liệu (`ALL_UNITS`).

## Ảnh mới
1. Đặt ảnh gốc vào `source/` (giữ nguyên tên).
2. Thêm dòng ánh xạ trong `web/scripts/optimize-images.mjs` rồi chạy `node scripts/optimize-images.mjs` trong `web/`.
3. Layout căn: gán `layout` (tên file không đuôi trong `units/`) cho các dòng tương ứng trong `TYPICAL` / `FLOOR30`…
4. Phối cảnh: chép ảnh vào `4. Phối cảnh/` (đúng thư mục con: Nội thất căn hộ, Sảnh, Tiện ích…), chạy `node scripts/optimize-renders.mjs` trong `web/`. Nhóm tự nhận theo đường dẫn (`categorize` trong script); đặt tên đẹp trong `TITLES` của `src/data/renders.ts`. Ảnh tầm nhìn đặt tên `Tang <số>_...` để tự gắn vào chế độ xem từ căn.

## Hotspot sai vị trí
- Toạ độ `x0, y0, x1, y1` là pixel trên ảnh mặt bằng tầng ở khung 2000×1415. Mở ảnh `web/public/assets/floors/*.webp` (2400 px rộng → nhân 2000/2400) để đo lại.
- Sau khi sửa, chạy dev server và kiểm tra cả mặt bằng 2D lẫn khối 3D (dùng chung toạ độ).

## Kiểm tra
- `npx tsc -b` và `npm run build` trong `web/` phải sạch lỗi.
- Mở trang, chọn tầng vừa sửa, chọn một căn, bấm "Xem tầm nhìn từ căn này".
