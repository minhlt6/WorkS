# CrewLink VN — Nền tảng Tuyển dụng & Kết nối Việc làm Hàng hải

Kiến trúc **Monorepo TypeScript (`pnpm` + `Turborepo`)** tối ưu cho 1 lập trình viên Full-stack, bao gồm:
- **`apps/mobile`**: Ứng dụng di động độc lập **React Native (Expo Prebuild + Expo Router)** phục vụ Thuyền viên, Chủ tàu / Công ty cung ứng & Chế độ Admin duyệt nhanh; tích hợp cập nhật nóng không cần tải lại (**`expo-updates` OTA**) và kho lưu trữ riêng Offline (**`expo-sqlite` + Drizzle ORM + Private FileSystem Sandbox + `expo-secure-store`**).
- **`apps/api`**: Máy chủ **NestJS + Drizzle ORM (PostgreSQL)**, xác thực JWT/Refresh Token/Email OTP (kèm interface sẵn sàng cho Zalo ZNS), phân quyền RBAC 3 vai trò, và dịch vụ lưu trữ S3/Cloudflare R2/MinIO tách biệt **Public Bucket** & **Private Vault Bucket** (cấp Presigned URL ngắn hạn + ghi nhận Audit Log).
- **`apps/web-admin`**: Trang quản trị chuyên sâu **Next.js + TailwindCSS** cho Admin.
- **`packages/maritime-constants`**: Bộ từ điển chuẩn Hàng hải (Chức danh thuyền bộ Boong/Máy/Điện/Phục vụ song ngữ Việt-Anh, Loại tàu, Cảng biển, Chứng chỉ STCW/VR-SB và Thuật toán chấm điểm độ khớp bằng cấp `calculateQualificationMatch`).
- **`packages/shared-types`**: Các Zod Schemas & DTO dùng chung xuyên suốt Mobile, Web và Backend.
- **[`docs/PRODUCT_STRATEGY_PLAN.md`](docs/PRODUCT_STRATEGY_PLAN.md)**: Bản khảo sát thị trường, rà soát nghiệp vụ cùng Codex và kế hoạch phát triển các tính năng & Micro-UI độc đáo cho CrewLink VN (kèm hướng dẫn chạy Online trên GitHub Codespaces / Cloud).

---

## 1. Khởi chạy Nhanh trên Máy phát triển (Local Development)

### Bước 1: Cài đặt thư viện
```powershell
pnpm install
pnpm build
```

### Bước 2: Khởi động Hạ tầng Docker (PostgreSQL 16, Redis 7, MinIO S3)
*(Đảm bảo Docker Desktop đang bật)*
```powershell
pnpm docker:up
```
- **PostgreSQL**: `localhost:5432`
- **Redis**: `localhost:6379`
- **MinIO S3 API**: `http://localhost:9000` | **MinIO Console**: `http://localhost:9001` (`minioadmin` / `minioadmin123`) — Tự động khởi tạo 2 kho `crewlink-public-media` và `crewlink-private-vault` (chặn truy cập công khai 100%).

### Bước 3: Khởi tạo Bảng Database & Nạp Dữ liệu gốc Hàng hải
```powershell
pnpm db:push
pnpm db:seed
```
Tài khoản mẫu sau khi chạy `db:seed`:
- **Admin**: `admin@crewlink.vn` / `Admin@123456`
- **Chủ tàu mẫu**: `crewing@donghaishipping.vn` / `Employer@123456`

### Bước 4: Chạy các Phân hệ
```powershell
# Chạy Backend NestJS (http://localhost:4000/api/v1)
pnpm dev:api

# Chạy Web Admin Dashboard (http://localhost:3000)
pnpm dev:web

# Chạy Mobile App React Native Expo
pnpm dev:mobile
```

---

## 2. Đóng gói App Độc lập & Đẩy Bản Cập nhật Không cần tải lại (OTA)

1. **Xuất file `.apk` cài đặt độc lập trên điện thoại Android**:
   ```powershell
   pnpm --filter @crewlink/mobile build:apk
   ```
2. **Xuất bản cài `.aab` (Google Play) & `.ipa` (Apple App Store)**:
   ```powershell
   pnpm --filter @crewlink/mobile build:stores
   ```
3. **Cập nhật phiên bản mới (giao diện, màn hình, logic JS) ngay lập tức qua OTA mà người dùng không cần tải lại App**:
   ```powershell
   pnpm --filter @crewlink/mobile ota:production --message "Cập nhật bộ lọc chứng chỉ STCW mới"
   ```
   *(Khi muốn chuyển sang tự host máy chủ OTA riêng không giới hạn người dùng, chỉ cần cấu hình biến `EXPO_PUBLIC_CUSTOM_OTA_URL` trong `.env` trỏ về endpoint OTA trên Backend).*

---

## 3. Kiểm thử Chất lượng, Triển khai Docker Toàn phần & Sao lưu / Khôi phục

### 3.1. Bộ lệnh Kiểm tra Chất lượng & CI
```powershell
# Chạy ESLint trên toàn bộ 5 workspace packages
pnpm lint

# Kiểm tra kiểu tĩnh TypeScript (không dùng cache)
pnpm turbo run typecheck --force

# Kiểm tra đồng bộ Drizzle SQL Migration
pnpm --filter @crewlink/api exec drizzle-kit check

# Chạy toàn bộ bộ test tích hợp Backend & Nghiệp vụ (Vitest)
pnpm --filter @crewlink/api test
```

### 3.2. Cấu hình Endpoint S3 khi chạy Docker hoặc Điện thoại Thật trong mạng LAN
Khi chạy API trong Docker (`docker compose --profile full up -d`), container `api` giao tiếp nội bộ với MinIO qua `S3_ENDPOINT=http://minio:9000`, trong khi các **Presigned Upload/View URL** trả về cho trình duyệt và điện thoại được ký riêng qua `S3_PUBLIC_ENDPOINT`:
- Chạy trên máy cục bộ (trình duyệt / giả lập): `S3_PUBLIC_ENDPOINT="http://localhost:9000"`
- Chạy trên điện thoại thật kết nối Wi-Fi cùng mạng LAN: đặt `S3_PUBLIC_ENDPOINT="http://<IP_LAN_MAY_TINH>:9000"` (ví dụ `http://192.168.1.50:9000`) để chữ ký AWS SigV4 khớp `Host` khi điện thoại tải ảnh chứng chỉ lên trực tiếp.

### 3.3. Quy trình Sao lưu & Khôi phục Dữ liệu (PostgreSQL + S3 Buckets)
```powershell
# Tạo bản sao lưu PostgreSQL (pg_dump -Fc kèm kiểm tra SHA-256) và đồng bộ 2 bucket S3 vào .\backups\<timestamp>
pnpm ops:backup

# Khôi phục toàn vẹn từ một thư mục bản sao lưu (tự động xác thực chữ ký SHA-256 trước khi pg_restore)
pnpm ops:restore -BackupDir ".\backups\20261226T003000Z"
```
*(Trên môi trường Linux Production, sử dụng trực tiếp `./scripts/ops/backup.sh` và `./scripts/ops/restore.sh`).*
