# Emerald Web

Giao diện Angular cho hệ thống quản lý chung cư Emerald, dựng theo mockup đã chốt. Hiện có: **Đăng nhập**, **Đặt mật khẩu mới** (lần đăng nhập đầu tiên) **Tổng quan** (phía Ban quản lý, kèm thanh bên), **Căn hộ – Danh sách** năm tab của chi tiết căn hộ (**Tổng quan, Cư trú, Phương tiện, Hóa đơn, Sự cố**) ba hộp thoại của căn hộ (**Thêm căn hộ**, **Thêm phương tiện**, **Ghi nhận chuyển đi** dùng chung cho thành viên và chủ hộ), phần **Hóa đơn** (**Thống kê** với số tổng hợp và thống kê theo tháng từ API, **Danh sách hóa đơn**, **Tạo hóa đơn tháng**, **Chi tiết** kèm ghi nhận thanh toán cho cả hóa đơn chưa và đã thanh toán, hộp thoại **Hủy hóa đơn**), phần **Cổng cư dân** (**Trang chủ**, **Hóa đơn**, **Yêu cầu sự cố** kèm thông báo sau khi gửi, **Gửi yêu cầu**, **Chi tiết yêu cầu** cho mọi trạng thái, **Hồ sơ của tôi**, **Thêm thành viên**, **Đổi mật khẩu**), phần **Sự cố** (**Danh sách**, **Chi tiết** cho cả 5 trạng thái, hộp thoại **BQL tạo thay cư dân**), và phần **Cư dân**: **Danh sách**, **Hồ sơ**, hộp thoại **Thêm chủ hộ**, **Chỉnh sửa hồ sơ**, **Đặt lại mật khẩu / Khóa tài khoản**.



## Chạy thử.......

Cần Node.js 22.12 trở lên (Angular 22 yêu cầu).

```bash
npm install
npm start
```

Mở http://localhost:4300.

## Deploy frontend lên Render

Tạo **Static Site** với build command `npm ci && npm run build` và publish directory `dist/emerald-web/browser`. Cấu hình SPA rewrite `/*` về `/index.html`.

Có thể đặt các biến môi trường trước khi deploy:

- `API_BASE_URL`: URL gốc của backend, ví dụ `https://emerald-api.onrender.com`. Để trống nếu backend được reverse proxy cùng origin.
- `WS_BASE_URL`: URL WebSocket tùy chọn, ví dụ `wss://emerald-api.onrender.com/ws`. Nếu để trống, frontend tự dùng `/ws` trên backend đã cấu hình hoặc trên cùng origin.

Build sẽ ghi các giá trị này vào `runtime-config.json`; thay đổi biến môi trường cần build/deploy lại frontend. Không đặt thông tin bí mật trong các biến này vì cấu hình được gửi tới trình duyệt.

## Dữ liệu mẫu (chỉ khi bật mock)

Mặc định `USE_MOCK_API = false`, frontend gọi backend. Có thể đặt thành `true` trong `src/app/core/api-mode.ts` để bật `mock-api.interceptor.ts` khi cần dựng giao diện độc lập.

Dữ liệu mẫu có 200 căn hộ ở 3 tòa (186 đang ở, 10 trống, 4 đang sửa chữa). Căn A-1205 (Nguyễn Văn A) có đủ lịch sử cư trú như mockup.

Tài khoản thử, mật khẩu `123456`:

- `quanly`: Ban quản lý, vào màn Tổng quan.
- `taikhoanmoi`: Ban quản lý, bị buộc đổi mật khẩu lần đầu (mật khẩu được cấp là `123456`).
- `cudan`: cư dân căn A-1205, vào cổng cư dân.
- `khoa`: báo tài khoản bị khóa.

`/api` được chuyển tiếp tới `http://localhost:3333`, theo cổng trong `emerald-management-system/src/main/resources/application.yaml`.

## API đang dùng

- `POST /api/v1/auth/login` nhận `{ username, password }`, trả token Keycloak (`access_token`, `refresh_token`). Frontend gọi tiếp `GET /api/v1/me` để lấy vai trò, tên và trạng thái đổi mật khẩu.
- `POST /api/v1/me/change-password` nhận `{ currentPassword, newPassword }`.
- `GET /api/v1/manager/dashboard` trả dữ liệu màn Tổng quan, kiểu khai báo trong `features/manager/dashboard/dashboard.models.ts`.
- `GET /api/v1/towers` trả danh sách tòa cho ô lọc.
- Frontend tự gắn `Authorization: Bearer <access_token>` vào các request `/api/` sau khi đăng nhập. Interceptor chuẩn hóa `BaseResponse.data` và tham số phân trang `page`/`size` thành hợp đồng backend `pageNumber`/`pageSize`.
- `GET /api/v1/manager/apartments?q=&towerId=&status=&pageNumber=&pageSize=` trả dữ liệu căn hộ; giao diện ánh xạ các DTO lồng nhau của backend sang model hiển thị.
- `GET /api/v1/manager/apartments/{id}` và `GET .../{id}/vehicles` cung cấp thông tin căn và hạn mức xe; frontend ánh xạ các trường `debt`, `quotas`, `parkingFee`, `items` sang model giao diện.
- Hóa đơn: `GET .../billing-periods/available-months`, `.../billing-periods/preview?year=&month=&pageNumber=&pageSize=`, `GET .../fee-tariffs/current`, `POST .../billing-periods`. Backend hiện chưa có API liệt kê kỳ đã phát hành; bộ lọc kỳ được tạo từ các hóa đơn trả về.
- `GET /api/v1/manager/invoices?periodId=&towerId=&status=&q=&pageNumber=&pageSize=` (status: PENDING, PAID, OVERDUE, VOID), `GET .../invoices/summary` (bốn số liệu ở tab Thống kê), `GET .../invoices/monthly-summary?year=` (bảng thống kê theo tháng), `GET .../invoices/export` (CSV), `GET .../invoices/{id}`, `GET .../invoices/{id}/print?type=invoice|receipt` (PDF), `POST .../invoices/{id}/pay` (`{ paidOn, note }`), `POST .../invoices/{id}/void` (`{ reason, note }`).
- Cổng cư dân (`/api/v1/resident/**`, tự giới hạn theo căn của người đăng nhập): `GET .../home`, `GET .../invoices`, `GET .../profile`, `POST .../household-members`, `GET .../incidents`, `GET .../incidents/{id}`, `POST .../incidents` (multipart), `POST .../incidents/{id}/cancel`.
- Sự cố: `GET /api/v1/manager/incidents`, `GET .../incidents/summary`, `GET .../incidents/{id}`, `POST .../incidents` (multipart), và các thao tác `POST .../acknowledge`, `.../start`, `.../complete`, `.../revert`, `.../cancel`.
- Backend hiện chưa có `PATCH /api/v1/manager/incidents/{id}/assignee`, dù tài liệu API mô tả endpoint này; thao tác đổi người phụ trách trên giao diện sẽ cần endpoint backend tương ứng.
- Ảnh sự cố được gửi trực tiếp bằng `multipart/form-data` qua API tạo sự cố, trường file lặp tên `files`. Tối đa 5 ảnh, mỗi ảnh 5 MB.
- `GET /api/v1/manager/residents?q=&page=&size=` danh sách người đang cư trú (tìm theo tên hoặc số điện thoại), trả `{ items, total, page, size }`.
- `GET /api/v1/manager/residents/{id}` hồ sơ cư dân: thông tin cá nhân (CCCD đã che), tài khoản, căn hộ hiện tại, lịch sử cư trú. `PUT` cùng đường dẫn để sửa hồ sơ (`nationalId` bỏ trống nghĩa là giữ nguyên).
- `POST /api/v1/manager/residents/heads` thêm chủ hộ kèm tài khoản (409 khi tên đăng nhập đã tồn tại, 422 khi căn đã có chủ hộ).
- `POST /api/v1/manager/residents/{id}/account/reset-password` trả `{ temporaryPassword }`; `POST .../account/lock` khóa tài khoản. Chưa có mở khóa.
- `GET /api/v1/manager/apartments?hasHead=false&pageNumber=&pageSize=` lấy danh sách căn chưa có chủ hộ cho ô chọn căn.
- `POST /api/v1/manager/apartments` thêm căn hộ (trả 409 khi trùng mã căn).
- `POST /api/v1/manager/apartments/{id}/vehicles` thêm phương tiện (409 khi trùng biển số hoặc số thẻ đang gửi, 422 khi hết hạn mức).
- `POST /api/v1/manager/residencies/{id}/move-out` ghi nhận chuyển đi, body trong `features/manager/residents/residency.models.ts` (409 khi tên đăng nhập chủ hộ mới đã tồn tại, 422 khi thiếu chủ hộ mới hoặc còn thẻ xe chưa xử lý).
- `POST /api/v1/manager/vehicles/{id}/revoke` thu hồi thẻ xe (trả 409 nếu thẻ đã thu hồi).
- `GET /api/v1/manager/invoices?apartmentId=&size=100` và `GET /api/v1/manager/incidents?apartmentId=&size=100` trả `{ items, total, page, size }`. Hai tab Hóa đơn và Sự cố của căn hộ dùng lại danh sách chung này, đếm số liệu đầu tab ngay trên giao diện.
- `GET /api/v1/manager/apartments/{id}/residencies[?current=true]` trả các lượt cư trú (kể cả đã kết thúc khi không có `current`).

## Cấu trúc

- `src/app/core`: `AuthService`, interceptor gắn token, guard chặn khi chưa đăng nhập.
- `src/app/features/auth`: khung hai cột dùng chung, màn Đăng nhập, màn Đặt mật khẩu mới.
- `src/app/features/manager`: khung thanh bên, màn Tổng quan, các màn căn hộ (`apartments/`), và trang tạm cho các mục chưa dựng (Cư dân, Hóa đơn, Sự cố, Thêm căn hộ, Phương tiện, Ghi nhận chuyển đi...).
- `src/app/features/resident`: cổng cư dân (khung điều hướng ngang, trang chủ, hóa đơn, yêu cầu sự cố, hồ sơ).
- `src/app/shared`: thẻ trạng thái dùng chung và `Dialog` (hộp thoại dùng thẻ `<dialog>` gốc, đóng bằng Esc).

Phiên đăng nhập được giữ trong `sessionStorage` để vẫn đăng nhập sau khi tải lại trang trong cùng tab. Khi access token hết hạn, ứng dụng tự refresh nếu người dùng vừa có thao tác trong 5 phút gần nhất; nếu không hoạt động thì đăng xuất và về trang đăng nhập. Request API nhận 401 cũng được thử refresh một lần, các request đồng thời dùng chung một lần refresh. API refresh dùng `POST /api/v1/auth/refresh` với `{ refreshToken }`, trả `access_token` và `refresh_token`.
