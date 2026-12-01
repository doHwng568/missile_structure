# PROMPT: Web công cụ thiết kế & tính toán mô hình RC hình tên lửa (RC Rocket Designer)

Bạn là một kỹ sư phần mềm full-stack kiêm người am hiểu khí động học mô hình bay RC. Hãy xây dựng cho tôi một ứng dụng web tĩnh (không backend) giúp người chơi mô hình RC thiết kế một chiếc **máy bay RC hình tên lửa** (thân trụ tròn + mũi nón, cánh delta ở đuôi, motor đẩy ở đuôi), bay giải trí trong tầm nhìn. Người dùng nhập thông số, web tính toán các đại lượng cân bằng/bay, vẽ bản vẽ 2D, dựng mô hình 3D và xuất bản vẽ để cắt xốp.

Hãy đọc toàn bộ prompt trước khi bắt đầu, lập kế hoạch, rồi làm **tuần tự theo 3 giai đoạn**. Hoàn thành, chạy test và kiểm tra thật kỹ từng giai đoạn trước khi sang giai đoạn kế tiếp. Cuối mỗi giai đoạn, tóm tắt ngắn: đã làm gì, chạy thế nào, còn hạn chế gì.

---

## 1. Bối cảnh người dùng

- Người dùng là người chơi mô hình RC, đã tự làm và bay được một chiếc Su-27 dạng "flat" (cánh tấm xốp). Giờ muốn đổi sang hình dạng tên lửa.
- Đồ điện có sẵn: tay điều khiển + thu 6 kênh (MC6C), mạch cân bằng (gyro stabilizer), motor/ESC/servo/pin tự chọn.
- Khó khăn: có rất nhiều thông số ảnh hưởng lẫn nhau (chiều dài thân, khối lượng pin, vị trí linh kiện, trọng tâm CG, diện tích cánh...). Người dùng muốn một công cụ để thử nhanh các phương án trước khi cắt xốp.
- Người dùng là lập trình viên backend Java, đọc code tốt, nhưng không rành frontend/Three.js. Hãy viết code **sạch, có chú thích, dễ đọc**, cấu trúc rõ ràng để họ tự sửa được.
- **Giao diện bằng tiếng Việt** (tách chuỗi văn bản ra file riêng để dễ thêm ngôn ngữ sau). Thuật ngữ kỹ thuật có thể kèm tiếng Anh trong ngoặc, ví dụ: "Trọng tâm (CG)", "Dây cung khí động trung bình (MAC)".

## 2. Công nghệ & ràng buộc

- **Vite + TypeScript + vanilla (không framework nặng)**. Nếu thấy cần UI framework nhẹ (ví dụ Preact/Lit) thì được, nhưng giải thích lý do ngắn gọn.
- 3D: **Three.js** (+ OrbitControls). Bản vẽ 2D: **SVG** sinh bằng code. PDF: dùng thư viện nhẹ (jsPDF hoặc pdf-lib) hoặc in qua `window.print()` với CSS `@page` — chọn cách đáng tin cậy nhất về kích thước thật (mm).
- **Không backend, không đăng nhập, không gọi API ngoài** khi chạy. Build ra thư mục tĩnh, mở được trên máy cá nhân hoặc deploy GitHub Pages.
- Dữ liệu lưu bằng `localStorage` (tự lưu nháp) và cho phép **xuất/nhập file JSON** của dự án.
- Đơn vị nội bộ: **mm, gram, độ (°), mét/giây**. Hiển thị cho người dùng bằng mm/g/cm/dm² tùy ngữ cảnh. Ghi rõ đơn vị ở mọi ô nhập.
- Tính toán phải nằm trong các **hàm thuần (pure functions)** tách riêng khỏi UI (`src/calc/`), có type rõ ràng, có unit test (Vitest). UI chỉ gọi hàm và hiển thị.
- Chạy tốt trên desktop và điện thoại (responsive). Giao diện tối (dark theme) dễ nhìn, nhưng có thể chuyển sáng.

## 3. Hệ tọa độ & quy ước (bắt buộc thống nhất toàn dự án)

- Trục **x**: dọc thân, **gốc x = 0 tại đỉnh mũi tên lửa**, dương về phía đuôi (mm).
- Trục **y**: sải cánh (dương sang cánh phải khi nhìn từ phía sau), gốc tại đường tâm thân.
- Trục **z**: hướng lên.
- Vị trí của mọi linh kiện là **x của tâm khối lượng linh kiện, tính từ đỉnh mũi** (mm).
- Tài liệu hóa quy ước này ở README và hiển thị tooltip/ghi chú trên UI.

## 4. Giai đoạn 1 — Nhập liệu & tính toán (làm trước, phải thật chắc)

### 4.1. Thông số đầu vào

**Thân (fuselage)**

- Chiều dài thân tổng `L` (mm), đường kính `D` (mm).
- Chiều dài phần mũi `Ln` (mm) và kiểu mũi: `cone` (nón), `ogive` (tangent ogive), `parabolic`.
- Khối lượng vỏ thân (g) và vị trí tâm khối lượng của vỏ (mặc định ở giữa thân, cho người dùng chỉnh).

**Cánh delta (trapezoid planform)**

- Sải cánh toàn phần `b` (mm) — tính cả phần đi qua thân.
- Dây cung gốc `cr` (mm), dây cung ngọn `ct` (mm).
- Độ lệch mép trước ở ngọn so với gốc `tipOffset` (mm) — hiển thị thêm góc quét mép trước (độ) được tính ra. Cho người dùng chọn nhập `tipOffset` hoặc nhập góc quét, hai ô đồng bộ với nhau.
- Vị trí mép trước tại gốc cánh `xWingRoot` (mm, tính từ đỉnh mũi).
- Độ dày cánh (mm) — chỉ dùng cho 3D và bản vẽ.
- Khối lượng cánh (g) và vị trí tâm khối lượng của cánh (mặc định tự tính ở khoảng 40% dây cung gốc, cho phép ghi đè).

**Cánh đứng / vây (tùy chọn)**

- Chế độ: không có / 1 vây đứng / 2 vây đứng hai đầu cánh. Kích thước vây (cao, dây cung gốc, dây cung ngọn) và khối lượng.

**Danh sách linh kiện (bảng có thể thêm/xóa dòng)**
Mỗi dòng gồm: tên, khối lượng (g), vị trí x (mm), cờ "có thể dời" (movable), và kích thước hộp (dài × rộng × cao, mm) để vẽ trong 2D/3D.
Preset mặc định (người dùng sửa được): pin LiPo, motor, ESC, mạch cân bằng (gyro), thu (RX), servo trái, servo phải, cánh quạt, dây điện/ốc vít/keo (khối lượng cộng thêm).

**Động lực**

- Lực đẩy tĩnh tối đa của motor+cánh quạt `T` (g hoặc N, cho chọn đơn vị).
- Đường kính cánh quạt (mm) — dùng để vẽ đĩa cánh quạt và cảnh báo cánh quạt chạm đất/đuôi.
- Mật độ không khí `ρ` (mặc định 1.225 kg/m³, cho chỉnh) và hệ số nâng tối đa `CLmax` (mặc định 0.8, cho chỉnh — ghi chú rằng đây là giá trị ước lượng thận trọng cho cánh delta xốp mỏng).

**Mục tiêu cân bằng**

- Vùng CG khuyến nghị theo % MAC: mặc định từ 15% đến 25% (cho chỉnh), và một điểm "CG mục tiêu" mặc định 20%.
- `Hiệu chỉnh ảnh hưởng của thân` (% MAC, mặc định 0): đại lượng người dùng tự chỉnh để dời điểm trung hòa (NP) về phía trước khi thân tròn lớn làm giảm ổn định. Có tooltip giải thích.

### 4.2. Các đại lượng cần tính (đầu ra)

Tất cả công thức phải được ghi trong `docs/FORMULAS.md` kèm giải thích và giả thiết. **Không tự bịa công thức khí động học chưa được kiểm chứng**; nếu một đại lượng chỉ là ước lượng thô, hãy ghi rõ "ước lượng" trên UI.

1. **Tổng khối lượng** `M = Σ mᵢ`.
2. **Trọng tâm CG theo x**: `x_CG = Σ(mᵢ·xᵢ) / M` (tính cả thân, cánh, vây, linh kiện, vật nặng bù nếu có).
3. **Diện tích cánh** (hình thang, tính toàn phần): `S = (cr + ct)/2 · b`.
4. **MAC** (dây cung khí động trung bình): `MAC = (2/3)·(cr + ct − cr·ct/(cr + ct))`.
5. **Vị trí MAC theo sải** (tính từ đường tâm thân): `y_MAC = (b/6)·(cr + 2·ct)/(cr + ct)`.
6. **Vị trí mép trước của MAC theo x**: `x_MAC_LE = xWingRoot + y_MAC · (tipOffset / (b/2))`.
7. **Vị trí CG theo % MAC**: `(x_CG − x_MAC_LE) / MAC · 100`.
8. **Điểm trung hòa của cánh** `NP ≈ 25% MAC` (trừ đi `hiệu chỉnh thân`), và **biên ổn định tĩnh** `SM = (x_NP − x_CG)/MAC`. Hiển thị bằng chữ: ổn định / gần trung hòa / mất ổn định, kèm màu.
9. **Tải cánh** (g/dm²) `= M / S(dm²)`, kèm nhãn mức độ: `< 30` rất dễ bay, `30–50` bình thường, `50–80` bay nhanh/khó, `> 80` rất khó cho người mới.
10. **Tỉ số lực đẩy/trọng lượng** `T/M`, kèm nhãn: `< 0.6` không ném tay được, `0.6–0.8` thiếu, `0.8–1.0` ném tay được, `> 1.0` tốt.
11. **Tốc độ chúi (stall) ước lượng**: `V = sqrt(2·W / (ρ·S·CLmax))` (W = M·g tính bằng N).
12. **Tỉ lệ cánh (aspect ratio)** `AR = b²/S`.
13. **Chỉ số thân**: diện tích mặt bên thân `L·D` so với diện tích cánh `S` — nếu vượt ngưỡng cấu hình thì cảnh báo "thân lớn, điểm trung hòa có thể lùi/ tiến so với ước lượng, hãy bay thử glider".

### 4.3. Gợi ý cân bằng (tính năng giá trị nhất)

- Với mỗi linh kiện có cờ "movable": tính **cần dời bao nhiêu mm** (và theo hướng nào: về phía mũi/đuôi) để CG đạt mục tiêu: `Δx = (x_CG_mục_tiêu − x_CG_hiện_tại) · M / mᵢ`. Kiểm tra giới hạn trong thân và hiển thị "không đủ chỗ" nếu vượt.
- Nếu không dời được: tính **khối lượng đối trọng** cần thêm tại một vị trí chọn trước (mặc định ở mũi) để CG đạt mục tiêu.
- Nút "Áp dụng gợi ý" để cập nhật vị trí linh kiện; có nút hoàn tác (undo) một bước.

### 4.4. UI giai đoạn 1

- Bố cục hai cột: trái là form nhập (chia nhóm, có thể thu gọn), phải là bảng kết quả + bảng linh kiện. Tính lại tức thời khi nhập (debounce ngắn).
- Mỗi kết quả có tooltip giải thích ý nghĩa, và màu xanh/vàng/đỏ theo ngưỡng.
- Kiểm tra dữ liệu đầu vào (số âm, `ct > cr`, vị trí linh kiện ngoài thân, v.v.) với thông báo lỗi tiếng Việt rõ ràng, không làm crash.
- Có **preset mẫu "Tên lửa delta 500 mm"** (số liệu giả định, đánh dấu rõ là mẫu) để người dùng bấm vào là thấy ngay kết quả.
- Một dòng cảnh báo cố định: "Kết quả chỉ là ước lượng. Hãy cân thực tế, kiểm tra CG bằng tay và ném thử bản glider trước khi gắn đồ điện."

### 4.5. Unit test bắt buộc (Vitest)

Phải có test với giá trị tính tay như sau (sai số cho phép ±0.01):

- Cánh: `cr = 300`, `ct = 100`, `b = 500`, `tipOffset = 200`, `xWingRoot = 0`:
  - `S = 100000 mm² = 10.0 dm²`
  - `MAC = 216.67 mm`
  - `y_MAC = 104.17 mm`
  - `x_MAC_LE = 83.33 mm`
- CG: hai khối lượng `100 g @ x=100` và `200 g @ x=400` → `x_CG = 300`.
- Dời linh kiện: kiểm tra công thức `Δx` bằng một ví dụ tự dựng, và kiểm tra rằng sau khi áp dụng, `x_CG` đúng bằng mục tiêu.
- Các trường hợp biên: chia cho 0 (M = 0), `ct = 0` (cánh tam giác hoàn toàn), `tipOffset = 0`.

## 5. Giai đoạn 2 — Bản vẽ 2D và xuất bản vẽ cắt xốp

- Hai hình SVG đồng bộ với thông số: **nhìn bên** và **nhìn từ trên**, vẽ đúng tỉ lệ. Thể hiện: thân, mũi, cánh, vây, vị trí các linh kiện (hộp màu), đĩa cánh quạt, **điểm CG, MAC, NP, vùng CG khuyến nghị** (dải màu trên MAC).
- Có đường kích thước (dimension lines) cho các số đo chính: L, D, Ln, b, cr, ct, xWingRoot, vị trí CG từ mũi.
- Zoom/pan bằng chuột hoặc cảm ứng; nút "vừa khung".
- **Bản vẽ cắt xốp tỉ lệ 1:1 (đơn vị mm thật)**:
  - Mẫu cánh (nửa cánh hoặc cả cánh) có vị trí servo, đường trục CG, dây cung gốc/ngọn.
  - **Mẫu trải phẳng của thân trụ** (hình chữ nhật cuốn tròn: chiều dài `L`, chiều rộng `π·D`) và **mẫu trải phẳng mũi nón** (hình quạt: bán kính = độ dài đường sinh, góc = `360°·D/(2·đường sinh)`). Có mép dán 8–10 mm tùy chọn.
  - **Chia thành nhiều trang A4** khi vượt khổ, có dấu căn góc (registration marks), số trang (ví dụ "2/6") và thước 100 mm để kiểm tra tỉ lệ in. Hỗ trợ khổ A4 và Letter.
  - Xuất **PDF** (và SVG). Phải kiểm tra bằng thước 100 mm in ra đúng 100 mm khi in ở "kích thước thực / 100%".
- Xuất ảnh PNG của hai hình nhìn.

## 6. Giai đoạn 3 — Mô hình 3D

- **Three.js**, có OrbitControls (xoay, zoom, pan), ánh sáng dịu, nền trung tính, lưới sàn có chia mm.
- Mô hình tham số, tự cập nhật khi đổi thông số:
  - Thân: `LatheGeometry` từ đường biên (mũi nón/ogive/parabolic + thân trụ). Hỗ trợ vẽ trong suốt (để thấy linh kiện bên trong).
  - Cánh delta: `ExtrudeGeometry` từ hình hình thang với độ dày cấu hình, có vát mép đơn giản.
  - Vây đứng (0/1/2), đĩa cánh quạt (vòng tròn mờ), servo & elevon (vẽ đơn giản, có thể minh họa góc lái ±).
  - Linh kiện là hộp màu có nhãn (CSS2D hoặc sprite), bật/tắt hiển thị.
  - **Điểm CG** (quả cầu đỏ), **NP** (xanh), mặt phẳng/đường MAC, khoảng CG khuyến nghị.
- Các góc nhìn có sẵn: trước, sau, bên, trên, 3/4. Nút chụp ảnh PNG.
- (Tùy chọn, làm nếu còn thời gian) xuất **STL** của vỏ ngoài để in 3D.
- Hiệu năng: giữ mượt trên điện thoại tầm trung; giải phóng geometry/material cũ khi cập nhật để không rò rỉ bộ nhớ.

## 7. Cấu trúc dự án đề xuất

```
rc-rocket-designer/
├─ src/
│  ├─ calc/            # hàm thuần: mass, cg, wing, stability, suggestions
│  ├─ model/           # type, schema, preset, validate
│  ├─ ui/              # form, bảng, tooltip, i18n
│  ├─ drawing/         # SVG 2D, bản vẽ 1:1, tách trang, PDF
│  ├─ view3d/          # Three.js scene, builders, controls
│  ├─ storage/         # localStorage + import/export JSON
│  └─ main.ts
├─ tests/              # Vitest cho calc/ và model/
├─ docs/FORMULAS.md
└─ README.md           # cách chạy, build, quy ước tọa độ, ghi chú giả thiết
```

## 8. Yêu cầu chất lượng

- TypeScript chế độ `strict`, ESLint + Prettier. Không dùng `any` nếu tránh được.
- Mọi hàm tính toán có chú thích công thức và đơn vị đầu vào/đầu ra.
- Không hard-code số "ma thuật": ngưỡng cảnh báo, hệ số, mặc định đều đặt vào một file cấu hình (`config.ts`) có chú thích.
- Xử lý lỗi nhẹ nhàng: dữ liệu sai thì báo ở UI, không crash, không để `NaN`/`Infinity` lộ ra màn hình.
- Truy cập được cơ bản (nhãn cho ô nhập, tương phản đủ, thao tác bằng bàn phím cho form).
- README hướng dẫn: cài đặt, chạy dev, build, chạy test, cách đọc từng kết quả.
- Khi hoàn thành mỗi giai đoạn: chạy `npm run build` và `npm test`, báo kết quả. Nếu có chỗ bạn buộc phải đoán hoặc đơn giản hóa vật lý, **nói thẳng** trong phần tóm tắt thay vì giấu.

## 9. Điều cần tránh

- Không thêm tính năng ngoài phạm vi (không dẫn đường, không mô phỏng chiến đấu, không điều khiển phần cứng thật). Đây chỉ là công cụ thiết kế mô hình bay giải trí.
- Không tải tài nguyên từ CDN lúc chạy; dùng gói npm để build chạy offline được.
- Không làm lại từ đầu giữa các giai đoạn: kiến trúc giai đoạn 1 phải cho phép thêm giai đoạn 2 và 3 mà không phải viết lại phần tính toán.

## 10. Việc đầu tiên cần làm

1. Đọc kỹ prompt, nêu nhanh kế hoạch (cấu trúc thư mục, danh sách file định tạo, thư viện sẽ dùng) rồi bắt đầu.
2. Khởi tạo dự án, viết `docs/FORMULAS.md` và các hàm tính toán cùng unit test trước, **sau đó mới làm UI**.
3. Hoàn tất Giai đoạn 1, demo bằng preset mẫu, rồi hỏi tôi xác nhận trước khi sang Giai đoạn 2 nếu có điểm nào cần quyết định.
