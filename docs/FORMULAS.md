# Công thức tính toán & quy ước kỹ thuật (RC Rocket Designer)

Tài liệu này mô tả toàn bộ hệ tọa độ, đơn vị, công thức khí động học/cân bằng và các giả thiết được sử dụng trong `src/calc/`.

---

## 1. Hệ tọa độ & đơn vị chuẩn

- **Đơn vị nội bộ trong lõi tính toán (`src/calc/`)**:
  - Chiều dài, tọa độ, kích thước: **mm**
  - Khối lượng: **gram (g)**
  - Góc: **độ (°)**
  - Mật độ không khí $\rho$: **kg/m³** (mặc định $1.225\text{ kg/m}^3$ tại mực nước biển, $15^\circ\text{C}$)
  - Vận tốc: **m/s**
  - Lực đẩy nhập theo **g** (gram-lực) hoặc **N** (Newton), quy đổi qua $g = 9.80665\text{ m/s}^2$.
- **Hệ trục tọa độ thân (gắn cố định theo tên lửa)**:
  - Trục **$x$**: dọc thân, gốc **$x = 0$ tại đỉnh mũi tên lửa**, chiều dương hướng về phía đuôi (mm).
  - Trục **$y$**: dọc sải cánh, gốc tại đường tâm thân, chiều dương hướng sang **cánh phải** khi nhìn từ phía sau tới mũi (mm).
  - Trục **$z$**: vuông góc mặt phẳng cánh, chiều dương **hướng lên** (mm).
- **Vị trí linh kiện & bộ phận**: mọi tọa độ `xMm` biểu thị tọa độ $x$ của **tâm khối lượng** phần tử đó, tính từ đỉnh mũi ($x = 0$).

---

## 2. Biên dạng mũi (Nose Profile)

Với phần mũi có chiều dài $L_n$ và bán kính thân trụ $R = D / 2$, tại vị trí $x \in [0, L_n]$:

1. **Mũi nón (`cone`)**:
   $$r(x) = R \cdot \frac{x}{L_n}$$
   Độ dài đường sinh hình nón (dùng cho bản vẽ trải phẳng giai đoạn 2):
   $$s = \sqrt{L_n^2 + R^2}$$

2. **Mũi Tangent Ogive (`ogive`)**:
   Bán kính cung tròn tiếp tuyến thân trụ tại $x = L_n$:
   $$\rho_{\text{ogive}} = \frac{R^2 + L_n^2}{2 R}$$
   $$r(x) = \sqrt{\rho_{\text{ogive}}^2 - (L_n - x)^2} + R - \rho_{\text{ogive}}$$
   _(Giới hạn an toàn: công thức đúng về mặt hình học tiếp tuyến khi $L_n \ge R$; nếu $L_n < R$ chỉ mang tính gần đúng toán học và phần kiểm tra dữ liệu sẽ cảnh báo)._

3. **Mũi Parabolic (`parabolic`)** (dạng $r \propto (x/L_n)^{0.75}$ hoặc parabol chuẩn tiếp tuyến đỉnh/đáy — dùng dạng mũ $0.5$ parabol cổ điển $r(x) = R \sqrt{x / L_n}$ hay parabol $3/4$?):
   Trong mô hình RC/tên lửa, mũi parabol phổ biến có dạng chuẩn (Series power $n = 0.5$ hoặc parabol trơn nối tiếp tuyến tại thân):
   Ở đây dùng dạng **parabol nối mượt tiếp tuyến tại thân trụ** ($K = 1$ trong phương trình Haack/Parabolic Series tiêu chuẩn):
   $$r(x) = R \cdot \left( \frac{2(x/L_n) - (x/L_n)^2}{1} \right) = R \cdot \left(2 u - u^2\right), \quad u = \frac{x}{L_n}$$
   Kiểm tra tính chất: $r(0) = 0$, $r(L_n) = R$, và đạo hàm $dr/dx|_{x=L_n} = 0$ (chuyển tiếp mượt không gãy mép vào thân trụ).

Với $x \in (L_n, L]$ (phần thân trụ): $r(x) = R$.

---

## 3. Hình học cánh chính (Trapezoidal / Delta Wing)

Các thông số đầu vào:

- Sải cánh toàn phần $b$ (mm) — tính xuyên qua thân.
- Dây cung gốc $c_r$ (mm), dây cung ngọn $c_t$ (mm).
- Độ lệch mép trước ở ngọn so với gốc $\Delta x_{\text{tip}}$ (`tipOffset`, mm).
- Vị trí mép trước tại gốc cánh $x_{\text{LE,root}}$ (`xWingRoot`, mm).

Công thức:

1. **Góc quét mép trước** ($\Lambda_{\text{LE}}$, độ):
   $$\Lambda_{\text{LE}} = \arctan\!\left(\frac{\Delta x_{\text{tip}}}{b / 2}\right) \cdot \frac{180}{\pi}$$
   Chuyển đổi ngược khi người dùng nhập góc quét:
   $$\Delta x_{\text{tip}} = \frac{b}{2} \cdot \tan\!\left(\Lambda_{\text{LE}} \cdot \frac{\pi}{180}\right)$$

2. **Diện tích cánh quy chiếu toàn phần ($S$)**:
   $$S_{\text{mm}^2} = \frac{c_r + c_t}{2} \cdot b, \qquad S_{\text{dm}^2} = \frac{S_{\text{mm}^2}}{10\,000}, \qquad S_{\text{m}^2} = \frac{S_{\text{mm}^2}}{1\,000\,000}$$

3. **Tỉ lệ cánh (Aspect Ratio, $AR$)**:
   $$AR = \frac{b^2}{S_{\text{mm}^2}}$$

4. **Dây cung khí động trung bình ($MAC$)**:
   $$MAC = \frac{2}{3}\left(c_r + c_t - \frac{c_r \cdot c_t}{c_r + c_t}\right)$$
   _(Khi $c_r + c_t = 0$, trả về $0$ để tránh chia cho $0$)._

5. **Vị trí $MAC$ theo sải cánh ($y\_{\text{MAC}}$, tính từ đường tâm thân)**:
   $$y_{\text{MAC}} = \frac{b}{6} \cdot \frac{c_r + 2 c_t}{c_r + c_t}$$

6. **Vị trí mép trước của $MAC$ theo trục $x$ ($x\_{\text{MAC,LE}}$)**:
   $$x_{\text{MAC,LE}} = x_{\text{LE,root}} + y_{\text{MAC}} \cdot \frac{\Delta x_{\text{tip}}}{b / 2}$$

---

## 4. Khối lượng & Trọng tâm (Mass & CG)

Tập các phần tử khối lượng gồm:

- Vỏ thân: $m_{\text{shell}}$, mặc định đặt ở $x_{\text{shell}} = L / 2$ (cho phép ghi đè).
- Cánh chính: $m_{\text{wing}}$, mặc định ước lượng tại $40\%$ dây cung gốc:
  $$x_{\text{wing}} = x_{\text{LE,root}} + 0.40 \cdot c_r$$
  (cho phép người dùng ghi đè bằng tay).
- Cánh đứng / vây (`fin.mode`):
  - `none`: $m_{\text{fin}} = 0$.
  - `single` (1 vây đứng ở lưng đuôi) hoặc `twin` (2 vây đứng hai đầu cánh): $m_{\text{fin}}$ là **tổng khối lượng bộ vây**.
  - Nếu chọn tự động vị trí: mép sau của vây căn thẳng hàng với mép sau gốc cánh (`single`: $x_{\text{fin,LE}} = x_{\text{LE,root}} + c_r - c_{r,\text{fin}}$) hoặc mép sau đầu cánh (`twin`: $x_{\text{fin,LE}} = x_{\text{LE,root}} + \Delta x_{\text{tip}} + c_t - c_{r,\text{fin}}$), và tâm khối lượng vây ước lượng tại $x_{\text{fin}} = x_{\text{fin,LE}} + 0.40 \cdot c_{r,\text{fin}}$.
- Toàn bộ linh kiện trong bảng (`components`): mỗi mục có $m_i$ và $x_i$.
- Đối trọng bổ sung (`ballast`, nếu bật): $m_{\text{ballast}}$ tại $x_{\text{ballast}}$.

Công thức:

1. **Tổng khối lượng**:
   $$M = \sum_i m_i \quad (\text{g})$$

2. **Tọa độ trọng tâm ($x\_{\text{CG}}$)**:
   $$x_{\text{CG}} = \frac{\sum_i m_i \cdot x_i}{M} \quad (\text{mm})$$
   _(Nếu $M \le 0$, $x\_{\text{CG}} = 0$ và đánh dấu không xác định)._

3. **Vị trí CG theo % MAC**:
   $$\text{CG}_{\%\text{MAC}} = \frac{x_{\text{CG}} - x_{\text{MAC,LE}}}{MAC} \cdot 100 \quad (\%)$$

---

## 5. Điểm trung hòa & Độ ổn định tĩnh dọc (NP & Static Margin)

- **Giả thiết ước lượng thô**: Với cánh phẳng/delta đơn giản ở chế độ bay cận âm tốc độ thấp, tâm khí động của riêng cánh nằm xấp xỉ $25\%$ $MAC$:
  $$\text{NP}_{\text{wing},\%\text{MAC}} = 25\%$$
- **Hiệu chỉnh ảnh hưởng của thân** ($\Delta_{\text{body}}$, `% MAC`, mặc định $0$):
  Thân tròn đường kính lớn phía trước cánh tạo mô-men làm mất ổn định dọc, tương đương kéo điểm trung hòa (NP) về phía trước:
  $$\text{NP}_{\%\text{MAC}} = 25 - \Delta_{\text{body}}$$
  $$x_{\text{NP}} = x_{\text{MAC,LE}} + \frac{\text{NP}_{\%\text{MAC}}}{100} \cdot MAC \quad (\text{mm})$$
- **Biên ổn định tĩnh (Static Margin, $SM$)**:
  $$SM = \frac{x_{\text{NP}} - x_{\text{CG}}}{MAC} = \frac{\text{NP}_{\%\text{MAC}} - \text{CG}_{\%\text{MAC}}}{100}$$
  - $SM > 0.05$ ($> 5\%\text{ MAC}$): **Ổn định** (xanh).
  - $0 \le SM \le 0.05$ ($0\%\text{–}5\%\text{ MAC}$): **Gần trung hòa / nhạy lái** (vàng).
  - $SM < 0$: **Mất ổn định** (đỏ — dễ ngóc đầu lật ngửa khi bay).

> **Lưu ý quan trọng**: Cánh delta tam giác (tỷ lệ cạnh thấp $AR < 3$) và thân trụ đường kính lớn có dòng xoáy đầu cánh và lực nâng thân phi tuyến khiến $x_{\text{NP}}$ thực tế có thể lệch $2\text{–}8\%\text{ MAC}$ so với mức $25\%\text{ MAC}$ kinh điển. Đây là **giá trị ước lượng ban đầu** để thiết kế; bắt buộc thử ném lướt (glider test) không motor trước khi bay có điện.

---

## 6. Tải cánh, Lực đẩy & Vận tốc chúi (ước lượng)

1. **Tải cánh (Wing Loading)**:
   $$WL = \frac{M}{S_{\text{dm}^2}} \quad (\text{g/dm}^2)$$
   Ngưỡng tham khảo cho mô hình xốp ném tay:
   - $< 30\text{ g/dm}^2$: rất nhẹ, dễ bay.
   - $30\text{–}50\text{ g/dm}^2$: bình thường.
   - $50\text{–}80\text{ g/dm}^2$: bay nhanh, đòi hỏi kỹ năng tốt.
   - $> 80\text{ g/dm}^2$: rất nặng, khó điều khiển cho người mới.

2. **Tỉ số lực đẩy / trọng lượng ($T/M$)**:
   Nếu lực đẩy nhập bằng Newton: $T_{\text{g}} = \frac{T_{\text{N}} \cdot 1000}{9.80665}$.
   $$T/W = \frac{T_{\text{g}}}{M}$$
   Ngưỡng tham khảo:
   - $< 0.6$: không đủ lực ném tay cất cánh.
   - $0.6\text{–}0.8$: thiếu lực, bay chật vật.
   - $0.8\text{–}1.0$: ném tay cất cánh được.
   - $> 1.0$: dư lực, leo tốt.

3. **Tốc độ chúi (Stall Speed) — ước lượng**:
   $$W_{\text{N}} = \frac{M}{1000} \cdot 9.80665 \quad (\text{N})$$
   $$V_{\text{stall}} = \sqrt{\frac{2 \cdot W_{\text{N}}}{\rho \cdot S_{\text{m}^2} \cdot C_{L,\max}}} \quad (\text{m/s})$$
   _(Mặc định $C\_{L,\max} = 0.8$ là ước lượng thận trọng cho cánh delta xốp phẳng mép cắt đơn giản; cánh delta thực tế có thể đạt $C_L$ cao hơn ở góc tấn lớn nhờ xoáy mép trước nhưng kéo theo lực cản rất lớn)._

4. **Chỉ số kích thước thân so với cánh (Fuselage Index)**:
   $$A_{\text{body,side}} = L \cdot D \quad (\text{mm}^2), \qquad I_{\text{body}} = \frac{L \cdot D}{S_{\text{mm}^2}}$$
   Nếu $I_{\text{body}}$ vượt ngưỡng cấu hình (mặc định $0.65$), hiển thị cảnh báo thân lớn có thể làm dịch điểm trung hòa đáng kể; cần bay thử glider và cân nhắc tăng hiệu chỉnh thân.

---

## 7. Gợi ý cân bằng (CG Trim Suggestions)

Với CG mục tiêu theo % MAC là $\text{CG}_{\text{target},\%}$:
$$x_{\text{CG,target}} = x_{\text{MAC,LE}} + \frac{\text{CG}_{\text{target},\%}}{100} \cdot MAC$$

1. **Dời linh kiện có cờ `movable = true`** (khối lượng $m_i > 0$):
   Cần dời một khoảng $\Delta x_i$ để kéo tổng trọng tâm về $x_{\text{CG,target}}$:
   $$\Delta x_i = \frac{(x_{\text{CG,target}} - x_{\text{CG}}) \cdot M}{m_i} \quad (\text{mm})$$
   Vị trí mới đề xuất:
   $$x_{i,\text{new}} = x_i + \Delta x_i$$
   Kiểm chứng:
   $$x_{\text{CG,new}} = \frac{M \cdot x_{\text{CG}} + m_i \cdot \Delta x_i}{M} = x_{\text{CG}} + (x_{\text{CG,target}} - x_{\text{CG}}) = x_{\text{CG,target}}$$
   **Giới hạn chỗ đặt trong thân**:
   Với linh kiện dài $l_i$ (`lengthMm`), tâm khối lượng phải nằm trong khoảng $[l_i / 2,\; L - l_i / 2]$ để không thò ra ngoài thân. Ngoài ra kiểm tra thêm đường kính thân tại vị trí mới $2 \cdot r(x_{i,\text{new}})$ xem có hẹp hơn bề rộng/cao của linh kiện ở vùng đầu mũi hay không.

2. **Thêm đối trọng tại vị trí cố định $x_b$** (mặc định gần mũi, ví dụ $x_b = 25\text{ mm}$):
   Giải phương trình bảo toàn mô-men với đối trọng $m_b$:
   $$\frac{M \cdot x_{\text{CG}} + m_b \cdot x_b}{M + m_b} = x_{\text{CG,target}}$$
   $$\implies m_b = \frac{M \cdot (x_{\text{CG,target}} - x_{\text{CG}})}{x_b - x_{\text{CG,target}}} \quad (\text{g})$$
   - Điều kiện khả thi ($m_b \ge 0$): vị trí đặt đối trọng $x_b$ phải nằm **cùng phía với hướng cần kéo CG**:
     - Nếu đang nặng đuôi ($x_{\text{CG}} > x_{\text{CG,target}}$), phải đặt đối trọng về phía mũi ($x_b < x_{\text{CG,target}}$).
     - Nếu đang nặng mũi ($x_{\text{CG}} < x_{\text{CG,target}}$), phải đặt đối trọng về phía đuôi ($x_b > x_{\text{CG,target}}$).

---

## 8. Bản vẽ cắt xốp tỉ lệ 1:1 (Giai đoạn 2)

1. **Trải phẳng thân trụ**:
   - Chiều rộng (chu vi): $C = \pi \cdot D$ (mm).
   - Chiều dài: $L_{\text{cyl}} = L - L_n$ (ghép nối tiếp sau phần mũi, mặc định) hoặc toàn bộ $L$ nếu người dùng chọn cắt liền.
   - Mép dán keo: cộng thêm dải song song rộng $8\text{–}10\text{ mm}$ (tùy chọn).
2. **Trải phẳng mũi nón (`cone`)**:
   - Đường sinh hình nón: $s = \sqrt{L_n^2 + (D/2)^2}$ (mm).
   - Góc ở tâm hình quạt: $\theta = 360^\circ \cdot \frac{D}{2 \cdot s}$ (độ).
   - _(Ghi chú: chỉ hình nón tròn xoay có độ cong Gauss bằng 0 mới trải phẳng chính xác; với mũi Ogive/Parabolic, mẫu quạt này đóng vai trò hình nón tương đương tham khảo)._
3. **Chia trang in A4 / Letter**:
   - Vùng in hữu dụng trừ lề $12\text{ mm}$ mỗi cạnh và phần chân trang $16\text{ mm}$ chứa **thước kiểm chuẩn $100.0\text{ mm}$**, dấu căn góc (`registration marks`) và số trang `i/N`.

---

## 9. Giới hạn an toàn gợi ý cân bằng & Tự đề xuất theo $L, D$

1. **Giới hạn chỗ đặt an toàn cho linh kiện**:
   - Chiều dài thân $[l_i/2,\; L - l_i/2]$ đảm bảo linh kiện dài $l_i$ không thò ra ngoài mũi hay đuôi.
   - Ở phần mũi thuôn $[0, L_n]$, tìm vị trí nhỏ nhất $x_{\min,\text{safe}}$ sao cho đường kính thân tại vùng mép trước linh kiện đạt $2r(x) \ge \max(w_i, h_i)$.
   - Nếu vị trí lý thuyết cho một linh kiện đơn lẻ vượt khỏi $[x_{\min,\text{safe}}, L - l_i/2]$, gợi ý sẽ báo vượt thân và kẹp vị trí áp dụng tối đa vào $[x_{\min,\text{safe}}, L - l_i/2]$, đồng thời tính **Phương án phối hợp nhiều linh kiện** (sắp theo độ ưu tiên mô-men $m_i \cdot \Delta x_{\max}$ giảm dần) rồi cộng phần đối trọng còn thiếu nếu vẫn chưa đủ.
2. **Đề xuất hình học tự động từ $L$ và $D$ (`generateAutoSizedDesign`)**:
   - Mũi: $L_n \approx \text{clamp}(2D,\; 0.16L,\; 0.30L)$.
   - Cánh delta tham khảo: sải $b \approx 0.77L$, dây cung gốc $c_r \approx 0.40L$, dây cung ngọn $c_t \approx 0.30 c_r$, $\text{tipOffset} = c_r - c_t$ (mép sau phẳng), đặt gần đuôi tại $x_{\text{LE,root}} \approx L - c_r - 0.025L$.
   - Vây đứng (nếu bật): $h_{\text{fin}} \approx 0.15 b$, $c_{r,\text{fin}} \approx 0.42 c_r$, $c_{t,\text{fin}} \approx 0.45 c_{r,\text{fin}}$.
   - **Bảo toàn khối lượng**: Toàn bộ khối lượng vỏ thân, cánh, vây, linh kiện và thông số lực đẩy/cánh quạt **do người dùng tự nhập không bị ghi đè**; thuật toán chỉ tính toán lại vị trí linh kiện dọc thân dựa trên chính các khối lượng đó để đưa CG về mục tiêu.
