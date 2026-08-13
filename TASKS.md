# Task triển khai API Điểm Thưởng Mua Hàng

Mục tiêu: cung cấp ứng dụng tích điểm mua sắm và đổi quà, không rút hoặc quy đổi điểm thành tiền mặt; có WebView chính sách/điều khoản phục vụ App Store.

## 0. Chuẩn bị

- [x] Đọc `AGENTS.md`.
- [x] Đọc Expo SDK v54 docs trước khi viết code.
- [x] Đọc skill `design`.
- [x] Đọc API docs server local.
- [x] Cài dependency Expo cần thiết cho SecureStore, Notifications, Constants, Device và WebView.
- [x] Cấu hình `app.json` cho SecureStore, Notifications và export compliance.

## 1. Nền tảng API và session

- [x] Tách API endpoint map/service theo nhóm chức năng.
- [x] Chuẩn hóa `apiRequest`: method, body, query, Bearer token, response parse, lỗi chuẩn API.
- [x] Chuẩn hóa helpers đọc `data`, `items`, `pagination`, điểm thưởng, ngày giờ, trạng thái.
- [x] Lưu và khôi phục session bằng SecureStore.
- [x] Tự logout/clear session khi API trả `401`.
- [x] Có trạng thái restore session khi mở app.

## 2. Design system React Native

- [x] Xây dựng token layer: màu, spacing, radius, typography, shadows.
- [x] Chuẩn hóa component: Button, IconButton, Field, Card, Badge, EmptyState, ErrorState, LoadingState.
- [x] Chuẩn hóa app shell: header, tabs/menu, safe area, keyboard handling.
- [x] Chuẩn hóa trạng thái màn hình: loading, empty, error, success, disabled.
- [x] Đảm bảo touch target, accessibility label, text không tràn.

## 3. Auth đầy đủ

- [x] Đăng nhập `/auth/login`.
- [x] Đăng ký `/auth/register`.
- [x] Xử lý `challenge_token` bằng màn OTP 2FA `/auth/login/2fa`.
- [x] Gửi lại OTP 2FA `/auth/login/2fa/resend`.
- [x] Xác minh email `/auth/verify-email`.
- [x] Gửi lại mã xác minh email `/auth/verify-email/resend`.
- [x] Quên mật khẩu `/auth/forgot-password`.
- [x] Reset mật khẩu `/auth/reset-password`.

## 4. Chức năng chính

- [x] Config khởi động `/config`.
- [x] Tạo link mua sắm tích điểm `/cashback/link`.
- [x] Tài khoản và tổng điểm `/account`.
- [x] Cập nhật hồ sơ `/account/profile`.
- [x] Đổi mật khẩu `/account/password`.
- [x] Xóa tài khoản `/account/delete`.
- [x] Đơn hàng `/orders` với filter/search/pagination.
- [x] Danh mục quà `GET /gifts`.
- [x] Đổi quà `POST /gifts/redeem`.
- [x] Lịch sử đổi quà `GET /gifts/redemptions`.
- [x] Loại bỏ toàn bộ luồng rút tiền, ngân hàng và ví điện tử khỏi ứng dụng.
- [x] Thông báo `/notifications`.
- [x] Đếm chưa đọc `/notifications/unread-count`.
- [x] Đánh dấu đã đọc `/notifications/{id}/read`.
- [x] Đánh dấu tất cả đã đọc `/notifications/read-all`.
- [x] Nhiệm vụ `/tasks`.
- [x] Sync nhiệm vụ `/tasks/{id}/sync`.
- [x] Nhận thưởng `/tasks/{id}/claim`.

## 5. API mở rộng

- [x] Giới thiệu F1/F2 `/referrals`.
- [x] Lịch sử điểm `/balance-logs`.
- [x] Nhật ký hoạt động `/logs`.
- [x] Thiết bị push `/devices`.
- [x] Đăng ký push token `/devices/register`.
- [x] Hủy push token `/devices/unregister`.
- [x] Bảo mật `/security`.
- [x] Setup/bật/tắt 2FA `/security/2fa/*`.
- [x] Gửi/bật/tắt email OTP `/security/email-otp/*`.
- [x] Phiên đăng nhập `/sessions`.
- [x] Thu hồi phiên `/sessions/{id}/revoke`.
- [x] Thu hồi phiên khác `/sessions/revoke-others`.

## 6. Chính sách và App Store

- [x] Danh sách trang tĩnh `/pages`.
- [x] Chi tiết trang `/pages/{slug}`.
- [x] Màn WebView/HTML viewer cho Chính sách bảo mật, Điều khoản, Giới thiệu.
- [x] Link chính sách bấm được từ màn đăng ký.
- [x] Có fallback khi trang chính sách lỗi hoặc rỗng.
- [x] Có luồng xóa tài khoản để đáp ứng yêu cầu App Store.
- [x] Đăng ký không yêu cầu họ tên hoặc số điện thoại.
- [x] Điểm được mô tả rõ là không thể rút, chuyển nhượng hoặc quy đổi thành tiền mặt.

## 7. QA và release

- [x] Chạy dependency install/update lockfile.
- [x] Chạy kiểm tra cú pháp/build cơ bản.
- [x] Chạy Expo doctor nếu khả dụng.
- [x] Ghi lại phần chưa thể xác minh nếu thiếu tài khoản/API thật.

## Ghi chú QA

- `npx expo install --check`: pass, dependencies đúng SDK 54.
- `npx expo export --platform web --output-dir dist-check`: pass, Metro bundle web thành công.
- `npx expo-doctor`: pass 18/18 checks.
- Chưa xác minh được hành vi thực tế của từng endpoint private vì chưa có tài khoản/API token thật trong phiên làm việc này.
- Push notification cần thiết bị thật và cấu hình push credentials/APNs/FCM ở phía Expo/server để kiểm thử end-to-end.
