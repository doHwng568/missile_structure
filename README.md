# RC Rocket Designer

Công cụ web tĩnh (không cần backend) giúp người chơi mô hình RC thiết kế, tính toán cân bằng và kiểm tra thông số bay cho **máy bay RC hình tên lửa** (thân trụ tròn, mũi nón/ogive/parabol, cánh delta ở đuôi, motor đẩy phía sau).

> **Lưu ý an toàn:** Mọi kết quả chỉ là ước lượng hỗ trợ thiết kế. Hãy cân thực tế, kiểm tra trọng tâm (CG) bằng tay và ném thử bản glider không điện trước khi bay chính thức.

---

## 1. Cài đặt & chạy trên máy cá nhân

Yêu cầu: **Node.js >= 20** và **npm**.

```bash
# Cài đặt thư viện
npm install

# Chạy môi trường phát triển (mở link localhost trên trình duyệt)
npm run dev

# Chạy bộ kiểm thử đơn vị (Vitest)
npm test

# Kiểm tra TypeScript & build bản tĩnh (xuất ra thư mục dist/)
npm run build

# Kiểm tra code style (ESLint & Prettier)
npm run lint
npm run format:check
```

Sau khi chạy `npm run build`, thư mục `dist/` chứa toàn bộ mã nguồn tĩnh (HTML/JS/CSS) có thể chạy offline hoặc deploy trực tiếp lên GitHub Pages.

---

## 2. Quy ước hệ tọa độ & đơn vị

Quy ước thống nhất trong toàn bộ mã nguồn (`src/calc/`, bản vẽ 2D và 3D):

- **Trục $x$ (dọc thân):** gốc **$x = 0$ tại đỉnh mũi tên lửa**, chiều dương hướng về phía đuôi (**mm**).
- **Trục $y$ (sải cánh):** gốc tại đường tâm thân, chiều dương hướng sang **cánh phải** khi nhìn từ phía sau tới mũi (**mm**).
- **Trục $z$ (chiều cao):** gốc tại đường tâm thân, chiều dương **hướng lên** (**mm**).
- **Tâm khối lượng linh kiện:** vị trí `x` nhập cho mỗi linh kiện là tọa độ **tâm khối lượng** của linh kiện đó tính từ đỉnh mũi (mm).
- **Đơn vị nội bộ:** `mm`, `gram (g)`, `độ (°)`, `m/s`, `kg/m³`. Lực đẩy có thể nhập bằng `g` hoặc `N`.

---

## 3. Cấu trúc dự án

```text
rc-rocket-designer/
├─ docs/
│  └─ FORMULAS.md          # Toàn bộ công thức khí động học, CG, SM và giả thiết
├─ src/
│  ├─ config.ts            # Hằng số vật lý, mặc định và ngưỡng cảnh báo
│  ├─ model/               # Kiểu dữ liệu, preset mẫu 500 mm, kiểm tra hợp lệ
│  ├─ calc/                # Hàm thuần tính toán cánh, khối lượng, CG, SM, gợi ý
│  ├─ drawing/             # SVG 2D (nhìn bên/trên), mẫu cắt xốp 1:1, chia trang & PDF
│  ├─ view3d/              # Mô hình 3D Three.js, OrbitControls, elevon, chụp PNG & STL
│  ├─ storage/             # Lưu nháp localStorage + xuất/nhập JSON
│  ├─ ui/                  # Giao diện thuần TypeScript + tách chuỗi i18n tiếng Việt
│  ├─ styles/              # Giao diện tối/sáng responsive
│  └─ main.ts              # Điểm khởi chạy ứng dụng
└─ tests/                  # Unit test Vitest kiểm chứng công thức tính tay & biên
```

---

## 4. Hướng dẫn đọc các kết quả (Giai đoạn 1)

| Đại lượng                                         | Ý nghĩa                                                                                                          | Cách đọc nhanh                                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Tổng khối lượng ($M$)**                         | Tổng cân nặng của vỏ thân, cánh, vây, đồ điện và đối trọng (g).                                                  | Dùng để tính tải cánh và tỉ số lực đẩy/trọng lượng.                                                  |
| **Trọng tâm ($x\_{\text{CG}}$ & `% MAC`)**        | Điểm cân bằng của toàn bộ mô hình tính từ mũi (mm) và theo `% MAC`.                                              | Nên nằm trong vùng khuyến nghị (mặc định `15% – 25% MAC`) và luôn ở **phía trước NP**.               |
| **Điểm trung hòa (NP)** _(ước lượng)_             | Ranh giới ổn định khí động, mặc định ~25% MAC trừ đi hiệu chỉnh thân.                                            | Thân càng to dài phía trước cánh thì nên tăng `Hiệu chỉnh ảnh hưởng của thân`.                       |
| **Biên ổn định tĩnh (SM)** _(ước lượng)_          | Khoảng cách từ CG đến NP chia cho MAC.                                                                           | **> 5% MAC**: ổn định (xanh); **0–5%**: nhạy lái (vàng); **< 0**: mất ổn định (đỏ).                  |
| **Tải cánh (g/dm²)**                              | Trọng lượng trên mỗi $10\times 10\text{ cm}$ diện tích cánh.                                                     | **< 30**: rất dễ bay; **30–50**: bình thường; **50–80**: bay nhanh; **> 80**: khó cho người mới.     |
| **Tỉ số lực đẩy / trọng lượng ($T/M$)**           | Lực đẩy tĩnh tối đa chia cho tổng khối lượng.                                                                    | **< 0.6**: không ném tay được; **0.8–1.0**: ném tay được; **> 1.0**: rất tốt.                        |
| **Tốc độ chúi $V\_{\text{stall}}$** _(ước lượng)_ | Tốc độ tối thiểu trước khi cánh mất nâng.                                                                        | Dùng để ước lượng tốc độ ném tay tối thiểu và hạ cánh.                                               |
| **Gợi ý cân bằng**                                | Tính tự động quãng đường $\Delta x$ cần dời với từng đồ có cờ `Có thể dời` (hoặc khối lượng đối trọng cần thêm). | Kiểm tra trạng thái **Đủ chỗ / Không đủ chỗ** và bấm **Áp dụng gợi ý** (có nút **Hoàn tác** 1 bước). |

---

## 5. Lộ trình tiếp theo

- **Giai đoạn 1 (Hoàn thành):** Lõi tính toán thuần + unit test Vitest + giao diện nhập/kiểm tra/gợi ý cân bằng + lưu nháp & xuất/nhập JSON.
- **Giai đoạn 2 (Hoàn thành):** Bản vẽ kỹ thuật 2D SVG (nhìn bên/trên, đường kích thước, zoom/pan) và xuất mẫu cắt xốp tỉ lệ 1:1 (cánh, trải phẳng thân trụ & mũi nón, vây đứng, chia trang A4/Letter có dấu căn góc & thước kiểm chuẩn 100 mm, xuất PDF/SVG/PNG). Lưu ý: khi in PDF cần chọn **Actual size / 100%** (không Fit to page) và kiểm tra lại thước 100 mm bằng thước thật.
- **Giai đoạn 3 (Hoàn thành):** Mô hình 3D tham số bằng Three.js (`LatheGeometry` thân, `ExtrudeGeometry` cánh có vát mép, vây đứng 0/1/2, đĩa cánh quạt, elevon bẻ góc lái ±25°, vỏ trong suốt, linh kiện kèm nhãn Sprite, quả cầu CG/NP, thanh MAC, lưới sàn 50 mm, 5 góc nhìn mẫu, chụp ảnh PNG và xuất STL vỏ ngoài để in 3D).
