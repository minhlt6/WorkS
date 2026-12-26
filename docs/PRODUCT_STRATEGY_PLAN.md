# Định hướng Phát triển Độc đáo & Kế hoạch Tối ưu Micro-UI cho CrewLink VN

*(Bản tổng hợp Khảo sát Mã nguồn + Nghiên cứu Thị trường Tuyển dụng Hàng hải + 2 Lượt Thảo luận Phản biện cùng Codex `gpt-6-astra`)*

> [!IMPORTANT]
> **Lời hứa sản phẩm cốt lõi:**
> *"Biết rõ chuyến tàu sắp nhận, chuẩn bị kịp để xuống tàu, và giữ được bằng chứng về những gì hai bên đã thống nhất."*
> Thay vì biến CrewLink VN thành một "TopCV/LinkedIn đổi màu xanh biển" hay ôm đồm thêm hàng chục phân hệ mới quá sức 1 lập trình viên, lợi thế độc quyền nằm ở những điểm chạm nhỏ nhưng **đúng chất nghề đi biển Việt Nam** và nối liền chu trình dữ liệu sẵn có trong monorepo.

---

## 1. Bức tranh Thị trường & Khoảng trống Cạnh tranh của CrewLink VN

### 1.1. So sánh với các ứng dụng tuyển dụng Hàng hải hiện có

| Nền tảng / Kênh | Điểm mạnh hiện tại | Khoảng trống mà CrewLink VN có thể đánh trúng |
| :--- | :--- | :--- |
| **Martide** (Quốc tế) | Quy trình ATS/Crewing bài bản, kho giấy tờ số, nhắc hạn chứng chỉ. | Thiên về phần mềm quản trị hành chính cho công ty (B2B); lạnh lùng, thiếu công cụ bảo vệ quyền lợi & đời sống gia đình thuyền viên. |
| **Maritime Zone / Crewplanet** | Kho việc làm toàn cầu lớn, lọc sâu theo Rank / Vessel / DWT / Flag. | Giao diện cổng việc làm thập niên 2010; không tối ưu cho mạng vệ tinh yếu trên biển; không giải quyết bài toán kiểm chứng lịch sử thay ca. |
| **OceanCrew** | Thẻ tin gọn theo bộ phận, có chấm điểm CV & mở khóa liên hệ trực tiếp. | Tập trung mạnh Offshore/Yacht quốc tế; không có hệ tuyến **VR-SB (Sông pha biển)** đặc thù Việt Nam và luồng tuyển gấp qua Zalo. |
| **Zalo / Facebook Groups & Web truyền thống VN** (`tuyendungthuyenvien.net`) | Tốc độ đăng tin "thay ca gấp 24–72h" cực nhanh bằng vài dòng viết tắt; lan truyền tự nhiên giữa anh em cùng tàu. | Tin rác / hết hạn không ai gỡ; vấn nạn **"cò tàu" thu phí ngầm**, mập mờ tiền ăn & tỷ giá, ẩn tên tàu "nát", không lưu lại bằng chứng thỏa thuận khi xảy ra tranh chấp lương. |

### 1.2. Bốn đặc thù sống còn của ngành & vị trí tuyển dụng Hàng hải

1. **Phân tầng vị trí rất khác nhau về mối quan tâm**:
   - **Sĩ quan (Officers — Capt, C/O, 2/O, 3/O, C/E, 2/E, 3/E, ETO)**: Soi kỹ đời tàu, hãng máy chính (`MAN B&W`, `Wärtsilä`...), lịch sử lưu giữ PSC (Equasis/Tokyo MoU), cơ chế tỷ giá/chuyển tiền về nhà và điều kiện giữ nguyên thỏa thuận trước khi ký SEA.
   - **Thuyền viên phổ thông (Ratings — Bosun, AB, OS, Oiler, Fitter, Chief Cook)**: Cần ngôn ngữ bình dân ít viết tắt, rõ lương thực nhận + OT + định mức ăn, không bị thu phí môi giới trái Công ước MLC 2006 (Standard A1.4).
   - **Thực tập sinh (Cadets) vs. Người mới lên chức (First-in-Rank)**: Hai nhóm hoàn toàn khác nhau (hiện [`apps/api/src/database/schema.ts`](../apps/api/src/database/schema.ts) đang gộp chung trong `acceptsNewOrCadet`). Cadet cần biết có sĩ quan hướng dẫn và đóng dấu xác nhận thực tập không; người mới lên chức cần biết chủ tàu có chấp nhận "lần đầu đảm nhiệm chức danh" không.
   - **Lộ trình kép VR-SB ↔ STCW Quốc tế**: Đặc thù rất lớn tại Việt Nam (cập nhật theo Thông tư `77/2026/TT-BXD` hiệu lực từ `01/12/2026`), nơi thuyền viên tích lũy tháng đi biển để nâng hạng GCNKNCM hoặc chuyển tuyến.
2. **Môi trường mở App khắc nghiệt**: Mở máy trong ca trực đêm / giờ nghỉ trong cabin tối (dễ chói mắt với nền trắng `#F4F6F8` duy nhất hiện tại trong [`apps/mobile/src/ui/theme.ts`](../apps/mobile/src/ui/theme.ts)) và dùng gói Wi-Fi vệ tinh trên tàu tính từng MB dung lượng.
3. **Quyết định đi tàu là quyết định của cả gia đình**: Đi biển 6–9 tháng xa nhà, thuyền viên Việt Nam luôn bàn với vợ/bố mẹ trước khi chốt Offer và cần để lại đầu mối liên lạc bờ rõ ràng cho người thân.

---

## 2. Phát hiện Kỹ thuật & Nghiệp vụ Quan trọng từ Phiên Rà soát Code cùng Codex

Khi đối chiếu trực tiếp mã nguồn, có **4 điểm lệch tinh tế** cần ưu tiên xử lý sớm để nâng độ tin cậy chuyên môn của sản phẩm:

1. **Hiểu lầm "Tiền ăn cộng vào lương" trên thẻ tin ([`apps/mobile/src/features/jobs/JobRow.tsx`](../apps/mobile/src/features/jobs/JobRow.tsx))**:
   - Hiện giao diện hiển thị dấu `+` trước khoản `victuallingAllowance` ngay cạnh mức lương tháng (ví dụ `+ 10 USD/ngày`), dễ khiến thuyền viên hiểu nhầm là tiền mặt cộng thêm vào lương. Cần phân biệt rõ **`Định mức ăn trên tàu` (Victualling cấp bếp)** với **`Phụ cấp ăn trả tiền mặt`**.
2. **Tự động tải bản cập nhật OTA ngốn dung lượng vệ tinh ([`apps/mobile/src/services/ota-updater.ts`](../apps/mobile/src/services/ota-updater.ts))**:
   - Khi phát hiện bản OTA mới, hàm kiểm tra hiện tải xuống ngay lập tức. Nếu thuyền viên đang dùng Wi-Fi tàu biển (VSAT / Starlink giới hạn dung lượng mỗi ngày), cần chặn tự động tải khi bật **Chế độ Mạng Biển**.
3. **Bốn điểm lỏng trong thuật toán chấm điểm 100đ ([`packages/maritime-constants/src/matching.ts`](../packages/maritime-constants/src/matching.ts))**:
   - Cộng dồn `monthsServed` theo loại tàu & DWT/kW nhưng **chưa lọc theo `rankCode`** (dẫn tới kinh nghiệm Thủy thủ OS vẫn cộng đủ vào yêu cầu kinh nghiệm chức danh Đại phó trên cùng loại tàu).
   - Trường `minVesselTypeExperienceMonths` đã có trong interface nhưng chưa được tính riêng trong hàm chấm điểm.
   - Ứng viên sẵn sàng muộn hơn ngày nhập tàu tới **13–14 ngày** vẫn nhận tối đa `10/10` điểm sẵn sàng — chưa sát thực tế tuyển thay ca gấp 24–72h.
   - Mã khái quát `COC_STCW_OFFICER` đang dùng để thỏa mãn nhiều bằng cụ thể; khi thiếu thông tin bậc/giới hạn cần trả trạng thái `"Cần kiểm tra thêm"` thay vì kết luận đủ điều kiện màu xanh.

---

## 3. Năm Điểm Nhấn Giao diện (Micro-UI) & Tính năng Độc đáo Thu hút Người dùng

### 3.1. Thanh "Tìm Chuyến Hợp Với Tôi" (3 Chạm — Không bắt Đăng ký)
Xóa rào cản người mới vào sàn thấy danh sách chung chung hoặc ngại phải tạo tài khoản & nhập 15 chứng chỉ mới xem được độ hợp:

```text
┌──────────────────────────────────────────────────────────────┐
│ ⚓ TÌM CHUYẾN HỢP VỚI TÔI (Không cần đăng nhập)               │
│                                                              │
│ [ Chức danh: Đại phó ▾ ] [ Tàu quen: Hàng rời ▾ ] [ Từ: 08/02 ] │
│   (có mục: Chưa đi tàu / Thực tập)       (có mục: Chưa chốt) │
│                                                              │
│               [ Xem chuyến phù hợp ]   Xóa lựa chọn          │
└──────────────────────────────────────────────────────────────┘
  ℹ️ Sắp xếp theo chức danh, loại tàu & lịch dự kiến (chưa xét chứng chỉ).
```

- Không chấm điểm `%` ảo khi chưa có bằng cấp; chỉ gắn nhãn trung thực trên thẻ như **`Đúng chức danh • Kịp lịch nhận tàu`**.
- Khi người dùng bấm **Lưu tin** lần đầu mới mời đăng ký để giữ lại bộ lọc.

### 3.2. Thiết kế lại `JobRow` thành "Phiếu Nhận Tàu" Đọc trong 3 Giây
Đưa đúng thứ tự ra quyết định của thuyền viên lên đầu và thêm **nhịp xác nhận tin còn tuyển**:

```text
┌──────────────────────────────────────────────────────────────┐
│ ĐẠI PHÓ (C/O) · TÀU HÀNG RỜI · 28.000 DWT               [🔖] │
│ Đông Hải Shipping ✔ · Cờ Panama · Máy MAN B&W 6.480 kW       │
│                                                              │
│ 3.200 – 3.500 USD/tháng  ·  Hợp đồng 6 (±1) tháng            │
│ Định mức ăn trên tàu: 10 USD/ngày · Starlink (200MB/ngày)    │
│                                                              │
│ 📍 Nhập tàu: Hải Phòng · Dự kiến 05/01/2027                  │
│ 🟢 Còn tuyển — Công ty vừa xác nhận 2 giờ trước              │
│                                                              │
│ [Hợp hồ sơ: 86/100] [Lịch: Kịp nhận] [Giấy tờ: 1 mục cần xem]│
│                                     [Chi tiết]  [Gửi anh em] │
└──────────────────────────────────────────────────────────────┘
```

### 3.3. "Phiếu Thông Tin Chuyến Đi gửi Người Nhà" (Độc quyền Cảm xúc)
Một chạm từ màn hình `Offer` hoặc `Sổ chuyến` tạo tấm thẻ tiếng Việt ấm áp, bỏ hết thuật ngữ kỹ thuật để gửi Zalo cho vợ / bố mẹ (mặc định **tắt mức lương**, người dùng tự bật nếu muốn):

```text
┌──────────────────────────────────────────────────────────────┐
│ 🚢 THÔNG TIN CHUYẾN ĐI CỦA ANH MINH                          │
│ Cập nhật ngày: 27/12/2026                                    │
├──────────────────────────────────────────────────────────────┤
│ • Tàu dự kiến nhận : MV DONG HAI STAR (Tàu chở hàng rời)     │
│ • Khu vực hoạt động: Tuyến Đông Nam Á                        │
│ • Dự kiến lên tàu  : 05/01/2027 tại Cảng Hải Phòng           │
│ • Giờ tiện nhắn về : Khoảng 19:00–21:00 giờ VN (khi có sóng) │
│ • Liên hệ công ty  : Phòng Thuyền viên Đông Hải - 0225.xxx   │
│                      (Giờ tiếp nhận hỗ trợ gia đình: HC)     │
│                                                              │
│ 💬 Lời nhắn: "Tàu có mạng vệ tinh ổn định, tối rảnh anh gọi!" │
└──────────────────────────────────────────────────────────────┘
      [ Bật/Tắt dòng ngày nhận lương ]   [ Xem trước & Gửi Zalo ]
```

### 3.4. Công tắc "Chế độ Mạng Biển & Ánh Sáng Thấp" ngay trên Thanh Đỉnh
Chạm đúng bối cảnh thực tế trên buồng lái/cabin và mạng vệ tinh tính cước:

```text
┌──────────────────────────────────────────────────────────────┐
│ ⚓ CrewLink   [📡 Mạng biển: BẬT (Chỉ tải chữ)]  [🌙 Dịu mắt] │
├──────────────────────────────────────────────────────────────┤
│ Hồ sơ đã lưu trên máy · 1 đơn ứng tuyển chờ gửi khi có sóng  │
│ Trạng thái đơn: [✔ Đã lưu máy] → [⏳ Chờ gửi] → [Máy chủ]     │
│                                                              │
│ 📄 Bản scan GCNKNCM.pdf (4,8 MB) — [Chạm để tải khi cần]     │
│ 🔄 Đã tạm hoãn tự tải bản cập nhật OTA để tiết kiệm data tàu │
└──────────────────────────────────────────────────────────────┘
```

### 3.5. Dải "Sổ Hải Trình" & Khung "So Nhanh 2–3 Ứng Viên" cho Crewing
- **Cho Thuyền viên ([`apps/mobile/src/features/vault/CertVault.tsx`](../apps/mobile/src/features/vault/CertVault.tsx))**: Hiển thị dạng dải chặng tàu rõ ràng, ghi đúng danh tính bên xác nhận (*`"Đông Hải Shipping xác nhận thời gian & chức danh • 20/09/2026"`* thay vì nhãn xác nhận chung chung dễ nhầm với cơ quan nhà nước).
- **Cho Cán bộ Crewing ([`apps/mobile/src/features/employer/Applicants.tsx`](../apps/mobile/src/features/employer/Applicants.tsx))**: So ngang 2–3 ứng viên trên đúng 4 dòng chốt người thay ca trong 15 giây:

```text
┌──────────────────┬─────────────────────┬─────────────────────┐
│ Tiêu chí chốt ca │ Ứng viên Nguyễn A   │ Ứng viên Trần B     │
├──────────────────┼─────────────────────┼─────────────────────┤
│ Lịch nhận tàu    │ Xác nhận từ 03/01   │ Dự kiến từ 10/01    │
│ Giấy tờ chuyến   │ Đủ tới hết HĐ 6th   │ Hộ chiếu còn 5 tháng│
│ Kinh nghiệm đúng │ 18th ĐP tàu 28k DWT │ 8th ĐP tàu 12k DWT  │
│ Nguồn kiểm chứng │ 2 chuyến Cty xác nhận│ Tự khai (kèm scan)  │
└──────────────────┴─────────────────────┴─────────────────────┘
                     [Mời xác nhận lịch]   [Yêu cầu mở giấy tờ]
```

---

## 4. Vòng lặp Tăng trưởng Nối liền Zalo / Facebook & Cơ chế Bảo vệ Niềm tin

> [!TIP]
> **Không bắt Cán bộ Crewing bỏ thói quen Zalo — hãy biến CrewLink thành công cụ tạo thẻ tin Zalo nhanh nhất cho họ!**

```mermaid
flowchart LR
    A["Crewing dán tin Zalo viết tắt<br/>'Cần 01 ĐP + 01 M2 hàng 28k HP 05/01'"] --> B["CrewLink tách nháp tự động<br/>& hỏi lại chỗ mơ hồ"]
    B --> C["Xuất Thẻ Tin Tàu + Link Web nhẹ<br/>(Báo trực tiếp: Còn tuyển / Đã đủ)"]
    C --> D["Lan truyền trong nhóm Zalo/FB<br/>Mở xem ngay không bắt cài App"]
    D --> E["Thuyền viên thử '3 Chạm' & Ứng tuyển<br/>Nhận Offer có lưu lịch sử phiên bản"]
    E --> F["Tạo 'Phiếu gửi người nhà'<br/>& Theo dõi 'Sổ chuyến hiện tại'"]
    F --> G["Cuối chuyến tự sinh Nhật ký đi biển<br/>& Checklist giấy tờ cho đợt nghỉ bờ"]
    G --> E
```

1. **Công bố Danh tính Tàu theo Giai đoạn (`Staged Vessel Disclosure`)**:
   - Cho phép chủ tàu bật `hideVesselName` ngoài sàn công khai để bảo mật thương mại, nhưng **trước khi thuyền viên bấm Chấp nhận Offer**, hệ thống bắt buộc mở tên tàu + số IMO/VR kèm nút 1 chạm **`Sao chép IMO → Mở Equasis / Tokyo MoU / ITF`** và hộp chỉ dẫn 4 điểm cần kiểm tra (lịch sử bị giữ tàu PSC, hội bảo hiểm P&I, tranh chấp lương, cờ tàu) mà không vi phạm điều khoản chống cào dữ liệu tự động của Equasis.
2. **Offer có Phiên bản bất biến (`Versioned Offer Diff`)**:
   - Nếu công ty sửa cảng nhập tàu, kéo dài hợp đồng hay đổi định mức ăn sau khi gửi, hệ thống phát hành `Offer Phiên bản mới` và tô sáng đúng dòng thay đổi trước khi thuyền viên đồng ý.
3. **Đầu trang thích ứng theo Nhịp Nghề Biển (`Đang đi tàu` · `Đang nghỉ bờ` · `Sẵn sàng nhận tàu`)**:
   - Tách riêng **Ngày dự kiến rời tàu (Sign-off)** và **Ngày sẵn sàng đi lại** (*`"Dự kiến rời tàu 18/01 → Nghỉ bờ 21 ngày → Nhận tàu mới từ 08/02"`*), đồng thời gom các chứng chỉ sắp hết hạn thành **Checklist việc cần làm gọn trong đợt nghỉ bờ**.

---

## 5. Lộ trình Triển khai Đề xuất cho 1 Lập trình viên

### Đợt 1 — Quick Wins Tạo Khác Biệt Tức Thì (1–3 ngày/mục, dựa trên dữ liệu sẵn có)
- [x] **1.1.** Thanh **"Tìm chuyến hợp với tôi" 3 chạm** trên Hero [`apps/mobile/app/index.tsx`](../apps/mobile/app/index.tsx) (không bắt đăng nhập, lưu cục bộ, hỗ trợ cả Cadet).
- [x] **1.2.** Nút & Thẻ **"Phiếu Thông Tin Chuyến Đi gửi Người Nhà" v1** (từ Offer / Chuyến đi, mặc định ẩn lương, xem trước và chia sẻ ảnh/text qua Zalo).
- [x] **1.3.** Chuẩn hóa **"Phiếu Nhận Tàu"** trên [`apps/mobile/src/features/jobs/JobRow.tsx`](../apps/mobile/src/features/jobs/JobRow.tsx) (bỏ dấu `+` tiền ăn gây hiểu lầm, đưa lịch nhập tàu & mốc *"Công ty xác nhận còn tuyển X giờ trước"* lên đầu, sửa 4 điểm lệch trong [`packages/maritime-constants/src/matching.ts`](../packages/maritime-constants/src/matching.ts)).
- [x] **1.4.** Dải **"Sổ Hải Trình"** trong [`apps/mobile/src/features/vault/CertVault.tsx`](../apps/mobile/src/features/vault/CertVault.tsx) & Khung **"So nhanh 2–3 ứng viên"** cho Crewing.
- [x] **1.5.** Nút 1 chạm **"Sao chép IMO → Tra cứu Equasis / Tokyo MoU / ITF"** kèm Checklist kiểm tra tàu ngay trong [`apps/mobile/src/features/jobs/JobDetail.tsx`](../apps/mobile/src/features/jobs/JobDetail.tsx).

### Đợt 2 — Vũ khí Tăng trưởng Zalo & Bảo chứng Thỏa thuận
- [x] **2.1.** Ô **"Dán tin tuyển Zalo viết tắt → Tự dựng nháp tin đăng + Xuất thẻ chia sẻ & Link Web nhẹ"** trong [`apps/mobile/src/features/employer/PostJob.tsx`](../apps/mobile/src/features/employer/PostJob.tsx).
- [x] **2.2.** **Offer có lịch sử phiên bản (`Versioned Offer Diff`)** & Mở khóa tên tàu bắt buộc trước khi chốt Offer.
- [x] **2.3.** **Chế độ "Mạng Biển" (At-Sea Data Saver)**: Điều phối tự tải OTA ở [`apps/mobile/src/services/ota-updater.ts`](../apps/mobile/src/services/ota-updater.ts), hiện dung lượng file scan trước khi tải, và thanh trạng thái gửi đơn 4 bước trung thực.

### Đợt 3 — Giữ chân Thuyền viên Trọn Vòng đời & Chế độ Dịu mắt Hoàn chỉnh
- [x] **3.1.** Khối **"Sổ Chuyến Hiện Tại" & Checklist Giấy tờ theo Đợt Nghỉ Bờ** (nối tự động `Offer đã nhận → Chuyến đang đi → Nhật ký đi biển → CV`).
- [x] **3.2.** **Hệ Theme động (`Sáng` / `Tối` / `Ánh sáng thấp trên biển`)** refactor toàn diện hệ token màu tĩnh trong [`apps/mobile/src/ui/theme.ts`](../apps/mobile/src/ui/theme.ts).
- [x] **3.3.** **Nhập nhiều giấy tờ vào hàng đợi nháp (`Batch Certificate Draft Queue`)** kết nối OCR để thuyền viên chỉ cần kiểm tra và bấm xác nhận.

---

## 6. Hướng dẫn Chạy Online & Phát triển trên Cloud (GitHub Codespaces / Codex Cloud / VPS)

### 6.1. Chạy ngay trên GitHub Codespaces hoặc Cloud Sandbox (Không cần Docker)
Dự án đã cấu hình sẵn [`.devcontainer/devcontainer.json`](../.devcontainer/devcontainer.json) và cơ chế tự động khởi tạo cơ sở dữ liệu nhúng **PGlite + Seed dữ liệu mẫu Hàng hải** khi không bật Docker:

```bash
pnpm install --frozen-lockfile
pnpm build

# Terminal 1: Chạy Backend API (tự động dùng PGlite + nạp dữ liệu mẫu khi USE_EMBEDDED_PG=true)
USE_EMBEDDED_PG=true REDIS_DISABLED=true S3_DISABLED=true CORS_ORIGINS="*" pnpm dev:api

# Terminal 2: Chạy Sàn Việc làm CrewLink VN trên trình duyệt (cổng 8081)
# (Trên Codespaces, thay EXPO_PUBLIC_API_URL bằng URL public của cổng 4000 nếu truy cập từ ngoài)
pnpm --filter @crewlink/mobile web

# Terminal 3 (Tùy chọn): Chạy trang Web Admin (cổng 3000)
pnpm dev:web
```

### 6.2. Triển khai Full-Stack Production trên Cloud VPS bằng Docker Compose
```bash
docker compose --profile full up -d --build
```
- **Backend API**: `http://<SERVER_IP>:4000/api/v1`
- **Web Admin**: `http://<SERVER_IP>:3000`
- **MinIO S3 Storage**: `http://<SERVER_IP>:9000` (Console: `:9001`)
