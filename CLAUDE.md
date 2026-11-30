# Sun Saphia Residence — website 3D tương tác

- `source/` — ảnh gốc từ chủ đầu tư (mặt bằng tầng, layout căn, tổng mặt bằng). Không sửa.
- `web/` — ứng dụng Vite + React 19 + TypeScript + Three.js (React Three Fiber, drei, postprocessing), Tailwind v4, framer-motion, zustand.

## Lệnh
- `npm --prefix web run dev` — chạy thử ở http://localhost:5173
- `npm --prefix web run build` — build ra `web/dist`
- `npm --prefix web run deploy` — build + đẩy lên nhánh `gh-pages` → https://sunsaphia.sg55ssm.com (GitHub Pages; Actions của tài khoản đang bị chặn do billing nên không dùng workflow)
- `node scripts/optimize-images.mjs` (trong `web/`) — mặt bằng/layout trong `source/` → WebP ở `web/public/assets`
- `node scripts/optimize-renders.mjs` (trong `web/`) — phối cảnh trong `4. Phối cảnh/` → WebP 640/1600/2560 px ở `web/public/assets/renders` + manifest `web/src/data/renders.json` (bỏ qua ảnh đã xử lý; xoá file WebP để làm lại)
- `node scripts/optimize-pano.mjs <file> <id>` (trong `web/`) — ảnh 360° equirectangular → WebP 2K/4K/8K ở `web/public/assets/pano`, rồi khai báo trong `web/src/data/panos.ts` (nhãn theo toạ độ u, v trên ảnh)

## Cấu trúc
- `web/src/data/project.ts` — nguồn dữ liệu duy nhất: tầng, căn hộ, diện tích, hướng, toạ độ hotspot trên mặt bằng (pixel ở khung 2000×1415, phía trên = hướng biển), đường bao khối nhà.
- `web/src/three/facade.ts` — bảng màu theo phối cảnh (`PALETTE`: nhôm xám bạc, ốp đồng, kính xanh xám, LED trắng, khối đế đá trắng) và texture mặt đứng vẽ bằng canvas (cửa sổ sáng ban đêm), offset đường bao cho ban công.
- `web/src/three/` — cảnh 3D: `Building.tsx` (khối nhà dựng từ đường bao mặt bằng, tách tầng), `FloorUnits.tsx` (khối căn hộ tầng đang chọn), `World.tsx` (bầu trời, biển, ảnh tổng mặt bằng làm nền đất, thành phố), `Scene.tsx` (camera, hậu kỳ, điểm nhìn từ căn hộ), `time.ts` (thời điểm trong ngày; mặc định `photo` = ảnh 360° thật làm phông nền: `PhotoBackdrop` trong `World.tsx` chiếu ảnh xuống đất bằng `GroundedSkybox`, hiệu chỉnh `PANO_HEIGHT` 132 m / `PANO_OFFSET` / `PANO_RADIUS` trong `World.tsx` và `PANO_ROAD_FIX` trong `time.ts`, đo bằng `node scripts/pano-topdown.mjs`, mặt trời lấy từ vị trí mặt trời trong ảnh).
- `web/src/data/renders.ts` — nhóm ảnh phối cảnh, tên hiển thị (`TITLES` để đặt tên tay), ảnh nội thất theo loại căn, ảnh tầm nhìn thật theo tầng.
- `web/src/ui/` — trình xem 360° (`PanoViewer.tsx`: canvas riêng, render theo yêu cầu, tải 2K → 4K → 8K khi phóng to trên máy tính), thư viện phối cảnh (`Gallery.tsx`), thanh chọn tầng, panel mặt bằng/căn hộ, lightbox, thanh thời gian.

## Quy ước
- Tầng 4, 13, 14 hiển thị là 3A, 12A, 12B. Mã căn = `SP` + tầng 2 ký tự + số căn (SP0812B, SP3A05).
- Trạng thái căn hiện là dữ liệu minh hoạ (`DEMO_STATUS = true`). Bảng hàng thật điền vào `STATUS_OVERRIDES`.
- 1 m = 21 px trên mặt bằng tầng. Biển nằm phía −Z trong cảnh 3D.

## Hiệu năng (đừng phá)
- Không dùng `backdrop-filter` trên panel nằm đè canvas WebGL (làm giật mỗi khung hình).
- Bóng đổ chỉ vẽ lại khi có chuyển động: gọi `markShadowsDirty()` khi thêm vật thể chuyển động.
- Không tạo `new THREE.Color/Vector3` trong `useFrame`.
- Canvas chính dừng render khi mở thư viện ảnh hoặc 360° (`frameloop="never"`). `PerformanceMonitor` tự hạ độ phân giải/hiệu ứng trên máy yếu.
- Ảnh luôn dùng WebP nhiều cỡ + `loading="lazy"` + placeholder mờ, không đưa ảnh gốc vào `public/`.
- r3f: không đổi qua lại hai phần tử `<meshBasicMaterial>` khác props trong cùng vị trí — r3f tái dùng instance và reset `color` về đen. Dùng một material hoặc đặt `key`.
- Không xoá phần tử DOM do React quản lý khi kiểm thử (làm React crash). Đổi chế độ không được làm Suspense treo: tải trước texture bằng `useTexture.preload`.
- Ảnh lớn (360°) giải mã ở luồng nền qua `loadTexture` (ImageBitmap).
