# SKILLS.md — Bộ Kỹ Năng Thiết Kế & Nghệ Thuật Thị Giác Chuẩn Studio cho Web Game 3D

Tài liệu này tổng hợp đầy đủ các nhóm kỹ năng **Art Direction, 3D Look-Dev, Shader/VFX, UI/UX Game Shell và Motion Craft** cần thiết để nâng tầm giao diện và đồ họa 3D từ mức "chạy được / lập trình viên tự vẽ" lên đẳng cấp **Game Studio AAA / Apple Design Award**.

---

## 1. Tự Kiểm Điểm: Tại Sao Bản Hiện Tại Trông Chưa Đẹp?

Trước khi liệt kê kỹ năng, cần nhìn thẳng vào các điểm yếu thị giác hiện tại:
1. **Bề mặt 3D còn "nhựa" và phẳng**: Tường gỗ Hinoki, đèn lồng Kyoto, và vỏ trái cây mới chỉ dùng `CanvasTexture` màu cơ bản, thiếu bản đồ **Normal Map, Roughness Map, Ambient Occlusion (AO)** và chiều sâu chạm khắc thực sự.
2. **Hình khối trái cây & đạo cụ còn gần hình cầu/hộp cơ bản**: Dưa hấu, lựu, kiwi, đèn lồng chưa có biến dạng hữu cơ (sculpted silhouette), chưa có tán lá/cuống/nếp múi gồ ghề tạo bóng đổ thật.
3. **Thiếu Post-Processing Điện Ảnh**: Không có **Selective Bloom** (phát sáng mềm cho vệt kiếm, tia lửa, đèn lồng, neon Cyber), thiếu **Vignette / Color Grading / Rim Fresnel** nên ánh sáng bị bẹt, thiếu chiều sâu không khí (*atmospheric depth*).
4. **Vệt kiếm & nước ép chưa đạt độ "đã mắt"**: Dải lụa kiếm hiện tại chỉ là `MeshBasicMaterial` màu trơn thay vì **Custom GLSL Shader** có lõi nóng trắng, viền plasma/lửa nhiễu động (Perlin/Simplex noise) và hiệu ứng méo không gian (*heat distortion*).
5. **UI còn mang dáng dấp "thẻ web đóng khung"**: Hộp chọn chế độ và modal kho kiếm vẫn giống card SaaS bo góc đặt đè lên canvas, chưa thực sự hòa vào mỹ thuật **Nhật Bản / Kiếm Đạo** (cuộn giấy thư pháp, khung gỗ sơn mài chạm khắc, dấu triện đỏ, bố cục bất đối xứng giàu không gian thở).

---

## 2. Danh Sách Các Skill Cốt Lõi Cần Có Để Thiết Kế Đẹp Vượt Trội

### Nhóm A — Art Direction & Mỹ Thuật Thị Giác (Visual Direction)
- **Color Script & Value Hierarchy (Kịch bản màu & phân cấp sáng–tối)**
  - Kiểm soát độ tương phản **Figure–Ground**: Nền Võ Đường phải có độ bão hòa (saturation) và độ tương phản thấp hơn hẳn trái cây & vệt kiếm để vật thể bay luôn bật sáng rõ ràng ở mọi khung hình.
  - Phối màu theo nguyên tắc **60–30–10** và nhiệt độ màu đối lập (Warm Key Light vs. Cool Shadow Fill) thay vì chiếu sáng đều làm phẳng khối.
- **Japanese Aesthetic & Diegetic Framing (Mỹ thuật Nhật Bản & Bố cục nhập vai)**
  - Am hiểu **Ma (間 — khoảng trống có chủ đích)**, bố cục bất đối xứng, họa tiết gỗ Hinoki, giấy Washi, sơn mài Urushi, dấu triện Hanko, tranh thủy mặc Sumi-e và ánh sáng đèn lồng Chochin.
  - Thiết kế HUD & Menu mang **chất liệu của chính thế giới game** (gỗ tối, giấy dó, đường cắt katana, mực tàu) thay vì card UI đại trà.
- **Typography & Editorial Hierarchy (Nghệ thuật chữ cho Game)**
  - Phân cấp tỷ lệ rõ rệt (tối thiểu `3:1` giữa tiêu đề/điểm số chính và nhãn phụ), kiểm soát kerning, stroke/shadow tinh tế, dùng số `tabular-nums` cho điểm và đồng hồ để không rung giật khung chữ.
  - Biết cách vẽ **Custom SVG Title Emblem** sắc nét (chữ thư pháp/kiếm khí hòa làm một) thay vì chỉ gõ chữ mặc định.

---

### Nhóm B — 3D Look-Dev, Modeling & Procedural PBR Materials
- **Organic 3D Silhouette & Sculpted Geometry (Tạo hình 3D hữu cơ)**
  - Thay thế các khối cầu/hộp đơn giản bằng `LatheGeometry`, `ExtrudeGeometry` có bevel, biến dạng đỉnh (*vertex displacement* bằng simplex noise) để tạo độ lồi lõm thật cho vỏ cam, múi lựu, gai thanh long, sợi vỏ dừa, và nếp gấp giấy của đèn lồng Kyoto.
  - Kiến trúc Võ Đường phải có **chiều sâu đa lớp (Parallax Depth)**: sàn tatami/gỗ phía trước, khung cửa shoji lớp giữa, cảnh vườn anh đào / trăng đêm Kyoto / thành phố Cyber ở lớp xa phía sau — tuyệt đối không để một mặt phẳng duy nhất chắn ngay sau lưng.
- **Full Procedural PBR Texture Pipeline (Chuỗi vật liệu PBR đầy đủ)**
  - Tạo đồng bộ 4 kênh cho mọi bề mặt chủ đạo:
    1. `Albedo / Color Map` (sRGB, có biến thiên vi mô & vết xước/vân tự nhiên)
    2. `Normal Map` (tính từ heightmap bằng bộ lọc Sobel trên Canvas/DataTexture để ánh sáng bắt gờ nổi thật)
    3. `Roughness Map` (phân tách rõ vỏ nhám `0.75` vs. mặt cắt thịt quả ướt bóng `0.12` và kim loại `0.22`)
    4. `Ambient Occlusion (AO) Map` (tạo bóng kẽ tại rãnh gỗ, khung cửa, cuống quả)
- **Subsurface Scattering (SSS) & Wet Flesh Look-Dev (Độ mọng nước của trái cây)**
  - Áp dụng **Clearcoat (`clearcoat: 1.0`)**, **Rim Fresnel**, và hiệu ứng xuyên sáng nhẹ (**Fake SSS / translucency** trong `onBeforeCompile`) cho mặt cắt cam, dưa hấu, dâu tây, hạt lựu để trái cây trông **mọng nước và ăn được**, không bị khô đục như bóng nhựa.
- **Environment Lighting & IBL (Ánh sáng môi trường & phản xạ)**
  - Thiết kế HDRI/PMREM riêng cho từng Võ Đường (nắng xiên qua cửa Shoji ở Hinoki, ánh đỏ đèn lồng + trăng xanh ở Kyoto, ánh cyan/magenta ở Cyber, ánh sáng tản khuếch tán mềm ở Thủy Mặc).
  - Thêm **God Rays (tia nắng bụi xiên)** nhẹ ở Võ Đường Hinoki và sương mù chiều sâu (*volumetric fog planes*).

---

### Nhóm C — Custom GLSL Shaders, VFX & Game Juice
- **GLSL Blade Ribbon Shader (Shader vệt kiếm điện ảnh)**
  - Viết `ShaderMaterial` riêng cho từng lưỡi kiếm:
    - *Thép Ánh Bạc*: Lõi thép trắng sắc cạnh + viền phản quang sắc độ lạnh + vệt chém sắc như dao cạo.
    - *Lửa Rồng*: FBM/Simplex noise cuộn xoáy theo UV dọc chiều dài vệt kiếm, chuyển sắc từ lõi trắng vàng → cam → đỏ than → tan thành khói & tàn lửa.
    - *Plasma Cyan*: Tia sét phân nhánh (*procedural lightning arcs*) chạy dọc dải ribbon + hào quang điện từ.
    - *Bút Lông Thư Pháp*: Hiệu ứng lông bút tưa mực (*dry-brush alpha mask*) ở đuôi nét vuốt và viền mực loang tự nhiên trên giấy dó.
- **Post-Processing Pipeline (Hậu kỳ hình ảnh)**
  - Tích hợp `EffectComposer` (bật tự động trên GPU thật, tự tắt trên software WebGL):
    - **UnrealBloomPass** có ngưỡng luminance chọn lọc (chỉ phát sáng vệt kiếm, tia lửa, đèn lồng, Lựu Hoàng Kim, neon Cyber — không làm cháy sáng toàn màn hình).
    - **Chromatic Aberration** chớp nhẹ khi chém Chí Mạng hoặc Bom nổ.
    - **Vignette & Subtle Film Grain / Washi Paper Overlay** tạo cảm giác điện ảnh và liền mạch thị giác.
- **Liquid Splash & Decal Artistry (Nước ép 3D & vết loang nghệ thuật)**
  - Thay các giọt nước hình đa giác đều bằng giọt nước co giãn theo vận tốc kết hợp **sprite màn sương nước ép (juice mist)** bùng tỏa trong 180ms đầu.
  - Vết bám tường dùng **normal-lit wet gloss decal** (có độ bóng ướt phản chiếu ánh sáng đèn Dojo và giọt chảy rỉ xuống theo trọng lực) thay vì hình phẳng đơn sắc.
- **Hitstop, Impact Flash & Camera Choreography (Nhịp va chạm & đạo diễn máy quay)**
  - Tạo **Slash Flash Line** (vệt lóe sáng mảnh ngang vết cắt trong 90ms) ngay tại tâm trái cây bị chém.
  - Phối hợp **Hitstop 35–60ms**, **FOV kick** khi kích hoạt Slow-Mo Lựu Hoàng Kim, và **camera trauma decay** có trọng lượng.

---

### Nhóm D — UI/UX Craft, Motion Design & Responsive Polish
- **Diegetic & Minimal Game UI Design (Thiết kế giao diện game tinh gọn)**
  - Loại bỏ cảm giác "hộp chữ nhật web"; dùng đường kẻ chỉ mảnh, dấu ấn đỏ, nền bán trong suốt có phân lớp ánh sáng tinh tế, nút bấm có trạng thái hover/press sắc sảo và âm thanh phản hồi (UI foley).
  - Bố cục **Title Screen mang tính điện ảnh**: đặt tiêu đề, nút chơi và 3D centerpiece theo tỷ lệ vàng (Rule of Thirds) để màn hình đầu tiên trông như poster game thật sự.
- **Choreographed Micro-Interactions (Chuyển động tinh tế với Framer Motion)**
  - Sử dụng đường cong giảm tốc tự nhiên (`spring` vật lý hoặc `cubic-bezier(0.16, 1, 0.3, 1)`), chuyển cảnh mượt giữa Title → Playing → Pause → Game Over không giật cục.
  - Popup Combo/Blitz có hiệu ứng **brush-stroke banner** (quét mực / vệt kiếm ngang) và bật nảy có lực thay vì chỉ hiện chữ nổi đơn thuần.
- **Asset Generation & Visual Reference Discipline (Tạo tài nguyên nghệ thuật & kiểm chuẩn bằng mắt)**
  - Biết khi nào nên dùng **ảnh kết cấu độ phân giải cao (seamless wood/washi/stone textures, key art)** kết hợp với 3D PBR thay vì cố vẽ mọi thứ bằng hàm `ctx.fillRect` thô sơ.
  - Thiết lập quy trình **Visual Critique Loop**: chụp màn hình từng trạng thái (Desktop & Mobile, 4 Võ Đường, lúc đang chém), soi trực tiếp từng lỗi về tương phản, ánh sáng, bố cục, độ sâu và sửa triệt để thay vì dừng ở mức "không lỗi code".

---

### Nhóm E — Audio-Visual Synchronization (Đồng bộ Âm Thanh – Thị Giác)
- **Layered Foley Design**: Kết hợp âm thanh kim loại rút kiếm (*katana unsheathe*), tiếng gió cắt không khí theo vận tốc, tiếng mọng nước giòn tan khi bổ đôi quả, tiếng trống Taiko / chuông gió Furin khi vào chuỗi Blitz và tiếng nhịp tim trầm ấm khi Slow-Mo Lựu Hoàng Kim.
- **Visual-Audio Sync**: Mọi sự kiện âm thanh lớn (Chí mạng, Combo, Lựu nổ, Bom nổ) đều khớp chính xác từng khung hình với hiệu ứng ánh sáng, rung máy và rung haptic.

---

## 3. Lộ Trình Nâng Cấp Nhanh Cho DOJO FRUIT BLADE 3D

Nếu áp dụng ngay bộ kỹ năng trên vào dự án hiện tại, thứ tự ưu tiên tạo thay đổi thị giác lớn nhất (80/20) sẽ là:
1. **Dựng lại 4 Võ Đường có chiều sâu 3D đa lớp** (khung cửa Shoji mở ra cảnh vườn anh đào / đêm Kyoto có đèn lồng phát sáng thật / sàn gỗ & chiếu Tatami / hậu cảnh núi thủy mặc nhiều tầng) + Normal/Roughness map chi tiết.
2. **Viết Custom GLSL Shader cho 4 lưỡi kiếm** (Lửa Rồng cháy động, Plasma giật tia điện, Bút lông tưa mực, Thép ánh bạc sắc lẹm) + vệt lóe cắt ngang quả (*Slash Flash*).
3. **Nâng cấp 3D trái cây & nước ép**: bổ sung Normal/Roughness/Clearcoat + hiệu ứng thịt quả ướt mọng, sương nước ép và giọt chảy trên tường.
4. **Thiết kế lại Title Screen, Armory & Game Over** theo thẩm mỹ Kiếm Đạo Nhật Bản tinh tế, bỏ cảm giác thẻ web hộp vuông, đồng bộ hoàn hảo với cả 4 chủ đề.

---

## 4. Bộ Kỹ Năng Chuyên Sâu: Thiết Kế Trái Cây 3D Đa Dạng, Chân Thực & Đẹp Chuẩn Studio

### 4.1. Tự Kiểm Điểm Thẳng Thắn: Tại Sao Trái Cây Hiện Tại Vẫn "Xấu & Giả Nhựa"?
Dù bối cảnh và vệt kiếm đã nâng cấp mạnh, trái cây 3D hiện tại vẫn mang cảm giác đồ chơi / clipart vì 5 lỗi cốt tử:
1. **Hình bóng (Silhouette) vẫn là khối cầu cơ bản**: Dù đã gắn Normal Map, đường viền ngoài của Dưa hấu, Cam, Lựu, Kiwi, Thanh long vẫn là hình tròn/elip trơn tuột — thiếu vết lõm cuống (stem cavity), rốn quả (calyx depression), múi gờ bất đối xứng, vảy thanh long uốn cong hay vương miện lá dứa 3D thật.
2. **Texture vỏ vẽ bằng hình học 2D thô sơ (Clipart look)**: Dùng `ctx.arc`, `ctx.lineTo`, đường kẻ lặp lại cho vỏ cam, vảy thanh long, vòng tròn đồng tâm trên lựu tạo cảm giác vẽ bằng Paint, thiếu sắc độ tự nhiên (mottling, nắng táp ửng đỏ, lốm đốm vỏ, lớp phấn mờ tự nhiên, giọt sương đọng).
3. **Lỗi dúm cực UV (UV Pole Pinching)**: Khi dán texture 2D lên `SphereGeometry`, các chi tiết ở đỉnh và đáy quả bị kéo co cụm lại thành điểm xoáy giả tạo.
4. **Mặt cắt ruột phẳng lì như miếng lót ly in ảnh**: `CircleGeometry` dán phẳng ở mặt cắt không có chiều sâu viền vỏ–cùi–thịt, không có **Subsurface Scattering (tán xạ dưới bề mặt — SSS)** nên thịt quả không có độ trong mọng xuyên sáng, hạt không có khối 3D nổi và thiếu viền nước ép đọng.
5. **Chủng loại còn ít và lặp cấu trúc**: Mới có 6 quả thường + 1 lựu + 3 chuối đổi màu — thiếu hẳn các loài quả đặc trưng có hình khối cắt cực đã mắt như **Dứa (Thơm), Khế 5 cánh, Xoài, Đào, Táo, Lê, Măng cụt, Chùm Nho, Chanh xanh/vàng, Bơ, Vải/Chôm chôm, Sầu riêng**.

---

### 4.2. Tất Cả Các Skill Cần Có Để Làm Trái Cây 3D Chân Thực & Đa Dạng

#### Skill F1 — Botanical Anatomy & Organic 3D Sculpting (Giải Phẫu Thực Vật & Điêu Khắc Khối Hữu Cơ)
- **Tạo dáng đường bao phi hình cầu (`LatheGeometry` + Harmonic / Simplex Vertex Displacement)**:
  - **Hõm cuống & rốn quả thực sự**: Luôn khoét lõm đỉnh cuống và đáy hoa cho Táo, Đào, Cam, Lựu, Dừa để ánh sáng tạo bóng đổ tự nhiên thay vì quả cầu trơn.
  - **Bất đối xứng sinh học (Organic Asymmetry)**: Biến dạng đỉnh 3D bằng **3D Simplex Noise tần số thấp** (độ lệch 3–6%) kết hợp gờ dọc (lobing) cho Bí/Lựu/Khế/Cam; dáng cong giọt nước lệch tâm cho **Xoài & Lê**; rãnh chia đôi tự nhiên cho **Đào tiên**.
  - **Cấu trúc đa bộ phận (Multi-Part Botanical Assembly)**:
    - *Dứa (Pineapple)*: Thân bầu dục có lưới mắt quả hình thoi xếp theo xoắn ốc Fibonacci + vương miện 18–24 lá gai cong nhiều tầng tỏa ra từ đỉnh.
    - *Thanh long (Dragonfruit)*: Các tai vảy cong uốn lượn bám sát thân (dùng `ExtrudeGeometry` hoặc `BufferGeometry` uốn cong có đầu chuyển sắc xanh lục–hồng cánh sen), không dùng hình nón cắm thẳng.
    - *Khế (Starfruit)*: Đùn khối theo tiết diện ngôi sao 5 cánh bo tròn (`ExtrudeGeometry` có bevel mượt) để khi chém ngang lập tức lộ mặt cắt ngôi sao vàng óng cực kỳ nhận diện.
    - *Măng cụt (Mangosteen)*: Vỏ tròn bóng tím sẫm + đài hoa 4 cánh dày màu xanh rêu úp ở đỉnh + cuống ngắn.
    - *Chùm Nho / Cherry*: Cụm 10–14 quả nhỏ gắn quanh nhánh cuống mảnh (khi chém sẽ bung tách từng quả bay tán loạn).
    - *Dâu tây & Cà chua*: Đài lá 5–7 cánh cong ôm sát đỉnh quả + thân hình tim thuôn có mắt hạt lõm thực sự.

#### Skill F2 — Photorealistic Botanical Texture & Triplanar Mapping (Kỹ Thuật Vật Liệu Vỏ Tự Nhiên, Không Lỗi Cực)
- **Thay hình vẽ vector bằng Thuật toán Nhiễu Tự Nhiên (Multi-Octave FBM + Worley/Voronoi Cellular Noise)**:
  - *Vỏ Cam / Chanh / Bưởi*: Dùng **Worley Noise** tạo hàng nghìn lỗ tinh dầu không đều nhau (không phải chấm tròn đều tăm tắp) + viền xanh vàng chuyển sắc quanh cuống.
  - *Vỏ Táo / Xoài / Đào*: Phối lớp màu nền + lớp ửng nắng (sun-blush gradient) + sọc sắc tố mảnh dọc thân + chấm tàn nhang vỏ (*lenticels*) rải tự nhiên bằng Poisson-disk sampling.
  - *Vỏ Dưa hấu*: Sọc vằn răng cưa nhiều tầng sắc độ (xanh rêu sẫm – xanh ngọc – mảng ánh vàng chỗ nằm tiếp đất *field spot*) + vân lưới sáp mờ.
  - *Thịt quả mọng (Citrus Vesicles / Pulp)*: Dùng **Voronoi / Cellular Normal Map** cho múi cam, bưởi, chanh để nhìn rõ từng tép nước óng ánh khi xoay dưới ánh đèn Dojo.
- **Triplanar Projection / 3D Procedural Shader (Xóa sổ 100% lỗi dúm cực UV)**:
  - Thay vì phụ thuộc UV hình cầu ở hai cực, viết shader chiếu kết cấu 3 chiều (`world/object-space triplanar` hoặc 3D noise trực tiếp trong fragment shader qua `onBeforeCompile`) giúp vân vỏ dưa hấu, lỗ vỏ cam, sợi vỏ dừa liền mạch tuyệt đối ở mọi góc nhìn.
- **Giọt Sương Đọng (Micro Condensation Dewdrops)**:
  - Phủ lớp normal + roughness riêng tạo các giọt nước li ti trong suốt đọng trên vỏ Táo, Nho, Dâu tây, Dưa hấu (tạo cảm giác trái cây vừa rửa lạnh, cực kỳ kích thích vị giác).

#### Skill F3 — Subsurface Scattering (SSS), Fresnel Sheen & Wet-Flesh Look-Dev (Độ Mọng Nước & Xuyên Sáng)
- **Fake Subsurface Scattering (SSS) trong Custom GLSL (`material.onBeforeCompile`)**:
  - Bổ sung thành phần **Wrap Diffuse Lighting** + **Back-Light Translucency** dựa trên bản đồ độ dày (`thicknessMap`): khi ánh sáng Key/Rim chiếu từ phía sau hoặc xiên cạnh, viền thịt quả Cam, Kiwi, Dưa hấu, Đào, Nho, Hạt Lựu sẽ **ửng sáng ấm từ bên trong** — đây là yếu tố #1 phân biệt trái cây thật với bóng nhựa!
- **Phân tách Vật lý Chính xác giữa 4 Lớp Chất liệu**:
  1. *Vỏ nhung / phấn mờ (Đào, Kiwi, Mận, Nho)*: Dùng `MeshPhysicalMaterial` với `sheen: 0.65`, `sheenRoughness: 0.7`, `roughness: 0.85` tạo lớp tơ mịn phát sáng nhẹ ở viền góc nghiêng (grazing angle).
  2. *Vỏ sáp bóng (Táo, Dâu, Anh đào, Ớt/Măng cụt)*: `roughness: 0.28`, `clearcoat: 0.75`, `clearcoatRoughness: 0.18`.
  3. *Vỏ sần xơ (Dừa, Dứa, Sầu riêng)*: `roughness: 0.9`, `normalScale` mạnh + **Ambient Occlusion (AO)** tối sâu trong từng khe gai/sợi.
  4. *Mặt cắt thịt quả tươi ướt*: `roughness: 0.10–0.16`, `clearcoat: 1.0`, `clearcoatRoughness: 0.04` + **viền chuyển sắc cùi trắng** nối liền vào vỏ.

#### Skill F4 — 3D Cross-Section Sculpting & Multi-Axis Slicing (Mặt Cắt 3D Có Chiều Sâu & Hạt Nổi)
- **Mặt cắt có gờ vỏ & độ cong tự nhiên**: Thay đĩa phẳng bằng hình học mặt cắt có viền vỏ vát mép (beveled rim) dày 2–4mm bao quanh lớp thịt hơi phồng mọng.
- **Hạt & Nhân 3D Thực Sự (3D Protruding Seeds & Pits)**:
  - *Bơ (Avocado) / Đào / Xoài*: Khi chém đôi, nửa này giữ **hạt cứng 3D bóng láng** nhô lên, nửa kia có **hốc lõm chứa hạt** có bóng đổ AO! Hoặc hạt tách văng thành vật thể vật lý thứ 3!
  - *Lựu Hoàng Kim*: Hàng chục hạt lựu dạng khối đa diện màu đỏ ruby bán trong suốt (InstancedMesh / bump relief mạnh) óng ánh như đá quý thay vì hình tròn vẽ phẳng.
  - *Dưa hấu / Đu đủ / Kiwi*: Các hạt đen hơi lõm hoặc nhô nhẹ theo bán kính, bắt điểm sáng riêng biệt.
- **Cắt Đa Trục (Longitudinal vs. Equatorial Split)**: Với quả dáng dài (Dứa, Chuối, Xoài, Khế, Đu đủ), so sánh góc vuốt với trục dọc hiện tại của quả để chọn mặt cắt dọc (bổ đôi từ cuống xuống đáy) hoặc mặt cắt ngang (khoanh tròn / ngôi sao) cho đúng vật lý ngoài đời thật.

#### Skill F5 — Quy Trình Hybrid Asset: AI/Photogrammetry PBR & Blender GLTF (Khi Nào Không Nên Vẽ Bằng Code)
- **AI Texture Baking / Photo-Scanned PBR Atlases**:
  - Với các bề mặt siêu phức tạp (vỏ dứa, vỏ sầu riêng, vỏ vải thiều, thịt cam siêu sắc nét, mặt cắt thanh long/măng cụt), sử dụng ảnh kết cấu độ phân giải cao (tạo bằng AI / nguồn PBR sạch, chuẩn hóa seamless + chuyển sang Normal/Roughness/AO map bằng bộ lọc Sobel + height extraction) cho độ chi tiết vượt xa mọi hàm vẽ 2D Canvas.
- **Sculpted 3D GLB/glTF Assets (Blender → Draco/Meshopt + KTX2)**:
  - Biết cách chuẩn bị mô hình 3D điêu khắc tay (1.500–3.500 tam giác/quả, UV sạch không trùng, chia sẵn 2 node `half_top` & `half_bottom` trong cùng file `.glb`), nén bằng **Draco / Meshopt** để tổng dung lượng cả kho 18 loại quả vẫn nhẹ (< 3MB) mà độ chân thực đạt chuẩn phim hoạt hình Pixar / game console.

#### Skill F6 — Species-Specific Juice, Slice Physics & Sensory Identity (Bản Sắc Vật Lý–Cảm Giác Cho Từng Loại Quả)
- **Khối lượng & Âm thanh riêng theo loại vỏ**:
  - *Vỏ cứng (Dừa, Dứa, Dưa hấu đại, Sầu riêng)*: Tiếng tách rắc nặng + hitstop 45ms + văng vỏ/nước dừa trắng đục bắn tia dài.
  - *Quả mọng nước (Cam, Bưởi, Chanh, Dâu, Đào)*: Tiếng cắt ngọt + màn sương nước ép (juice mist) dày + hàng chục giọt nhỏ óng ánh.
  - *Quả chùm (Chùm Nho, Chùm Vải, Chùm Cherry)*: Một nhát chém làm đứt cuống và tung ra 8–12 quả nhỏ xoay văng theo nhiều quỹ đạo.
  - *Quả hạch (Bơ, Xoài, Đào)*: Hạt cứng rơi tách biệt kèm tiếng lạch cạch khi bật ra.

#### Skill F7 — Look-Dev Turntable & Close-Up QA Checklist (Quy Trình Kiểm Chuẩn Cận Cảnh)
- Tuyệt đối không đánh giá độ đẹp trái cây khi chúng đang bay nhỏ ở xa. Mọi loại quả mới phải qua **5 tiêu chuẩn kiểm duyệt cận cảnh (Close-Up Turntable)**:
  1. **Silhouette Test**: Tắt toàn bộ màu (chỉ để bóng đen) — người chơi có nhận ra ngay đó là Dứa, Khế, Xoài, Dâu, Chuối, Lựu, Thanh Long trong 0.2 giây không?
  2. **Pole & Seam Test**: Xoay đủ 360° kiểm tra đỉnh cuống, đáy quả và đường ghép hai nửa xem có bị dúm texture hay hở khe sáng không.
  3. **Wet vs. Dry Contrast Test**: Vỏ ngoài và mặt cắt ruột có chênh lệch độ nhám (`roughness`) và độ bóng (`clearcoat`) rõ rệt dưới ánh đèn key/rim không?
  4. **SSS Appetite Test**: Nhìn mặt cắt trái cây có cảm giác "mọng nước, tươi mát, muốn ăn" hay bị đục như gỗ/nhựa?
  5. **Theme Readability Test**: Kiểm tra quả trên cả 4 Võ Đường (Hinoki ấm, Kyoto tối, Cyber neon, Thủy Mặc giấy sáng) đảm bảo quả luôn nổi khối rõ ràng, không chìm vào nền.

---

### 4.3. Danh Mục 18+ Loại Trái Cây Đề Xuất Cho Phiên Bản Nâng Cấp Lớn
| Nhóm | Loại Trái Cây | Điểm Nhấn Hình Khối & Mặt Cắt 3D | Hiệu Ứng Đặc Trưng |
|---|---|---|---|
| **Kinh Điển** | Dưa Hấu, Cam Vàng, Táo Fuji, Lê Nhật, Chanh Xanh | Hõm cuống + lá cong + vỏ lỗ tinh dầu Worley + sương đọng | Nước ép rực màu, tiếng cắt giòn mọng |
| **Nhiệt Đới Tạo Hình Độc Bản** | **Dứa (Thơm)**, **Khế 5 Cánh**, **Thanh Long (Ruột Đỏ & Trắng)**, **Xoài Cát**, **Đu Đủ** | Vương miện lá dứa 3D, mặt cắt hình sao 5 cánh của Khế, vảy cong Thanh Long | Khế cắt ngang lộ sao vàng; Đu đủ văng chùm hạt đen bóng |
| **Đặc Sản Á Đông** | **Măng Cụt**, **Vải Thiều**, **Dừa Xiêm**, **Đào Tiên**, **Bơ Sáp** | Đài hoa xanh Măng cụt, vỏ gai Vải, hốc hạt & hạt 3D tách rời ở Bơ/Đào | Dừa bắn tia nước trắng đục; Bơ/Đào bật văng hạt 3D |
| **Quả Chùm & Quả Mọng** | **Chùm Nho Tím**, **Dâu Tây**, **Anh Đào (Cherry)** | Nho phủ phấn mờ (`sheen`) & giọt sương, chém vỡ chùm thành 8–12 quả nhỏ | Bung chuỗi mini-combo khi chém trúng chùm |
| **Thưởng & Nguy Hiểm** | **Lựu Hoàng Kim**, **3 Chuối Arcade**, **Sầu Riêng Bọc Thép / Bom Hắc Ám** | Hạt ruby đa diện 3D, vòng hào quang vàng, dây cháy chậm bắn tia lửa | Slow-Mo 0.2x liên hoàn, Đóng Băng, Nhân Đôi, Mưa Quả |

---

## 5. Bộ Kỹ Năng Chuyên Sâu: Thiết Kế Vật Dụng Trong Nhà & Nội Thất 3D Đa Dạng, Chân Thực & Đẹp Chuẩn Studio

### 5.1. Tự Kiểm Điểm Thẳng Thắn: Tại Sao Nội Thất & Vật Dụng Trong Nhà Hiện Tại Vẫn "Trống Trải & Kém Chân Thực"?
1. **Phụ thuộc gần như hoàn toàn vào ảnh nền 2D tĩnh**: Giá kiếm, chiếu Tatami, bàn trà, cuộn tranh, tủ kệ hiện mới chỉ là tranh vẽ phẳng ở lớp nền xa, thiếu hẳn vật thể 3D thực đặt trong không gian có chiều sâu thị sai (*parallax*) và bắt sáng động theo thời gian thực.
2. **Thiếu hệ vật dụng mang "hơi thở đời sống" (*Lived-in Storytelling*)**: Một ngôi nhà hay võ đường thật không thể trống huơ trống hoác — nó cần có sự hiện diện có chủ đích của bộ trà đạo, đèn giấy Andon, bình hoa Ikebana / Bonsai, lư hương tỏa khói, tủ gỗ Tansu, trống Taiko, chuông gió Furin, ô giấy Wagasa, nghiên mực thư pháp…
3. **Lỗi dựng khối Hard-Surface thô (Cạnh sắc 90° & Thành mỏng tang)**: Dựng bàn ghế, tủ kệ, chén bát bằng `BoxGeometry`/`CylinderGeometry` cơ bản khiến cạnh sắc như dao cắt, không có độ dày thành gốm/gỗ và không bắt được đường viền sáng (*specular edge catch*) — nhìn lập tức ra cảm giác đồ nhựa giá rẻ.
4. **Thiếu độ mòn thời gian (*Patina / Wear*) và bóng tiếp xúc (*Contact AO*)**: Đồ vật mới tinh một màu phẳng lì, đặt xuống sàn gỗ không có vòng bóng tiếp xúc sát chân đế nên tạo ảo giác bay lơ lửng giả tạo.
5. **Đồ vật "chết cứng", vô cảm với thế giới game**: Không có ánh nến lập lòe trong lồng đèn, không có khói trầm bay, không có rèm vải hay chuông gió lay động khi người chơi vung kiếm tạo luồng khí.

---

### 5.2. Tất Cả Các Skill Cần Có Để Thiết Kế Vật Dụng Trong Nhà 3D Đa Dạng & Đẹp Vượt Trội

#### Skill H1 — Real-World Scale, Traditional Joinery & Hard-Surface Beveling (Tỷ Lệ Thực Tế, Kết Cấu Mộc & Nghệ Thuật Vát Cạnh)
- **Kỷ luật Tỷ Lệ Thực (Real-World Metric Proportions)**:
  - Mọi món đồ trong phòng phải tuân thủ tỷ lệ thực tế liên kết với nhau (chiếu Tatami `180×90cm`, bàn trà thấp Chabudai cao `32cm`, giá kiếm Katanakake cao `42–48cm`, ấm trà Tetsubin cao `16cm`, đèn sàn Andon cao `55cm`) — chỉ cần sai tỷ lệ một món là toàn bộ căn phòng mất cảm giác chân thực ngay lập tức.
- **Quy Tắc Không Cạnh Sắc Tuyệt Đối (*Zero Sharp-Edge Rule*)**:
  - Ngoài đời thật không có vật dụng nào sắc tuyệt đối 90°. Mọi mặt bàn, khung gỗ, ngăn kéo tủ Tansu, bệ giá kiếm, bậc cửa phải có **vát mép / bo cạnh (`bevel` 2–5mm)** bằng `ExtrudeGeometry` có bevel hoặc `RoundedBoxGeometry` để ánh sáng trượt dọc viền tạo vệt highlight sắc sảo, sang trọng.
- **Tạo Hình Khối Rỗng Có Độ Dày Thành Thật (*Wall-Thickness & Lathe Interior*)**:
  - Chén trà, bình gốm, bát gỗ, lư hương, chậu Bonsai, lồng đèn phải dựng bằng `LatheGeometry` chạy khép kín cả **thành ngoài → miệng dày bo tròn → lòng trong**, kèm quai cầm uốn cong (`TubeGeometry`), nắp đậy khớp rãnh và chân đế (*foot ring*) riêng biệt.
- **Kết Cấu Chi Tiết Ghép Mộng & Phụ Kiện Kim Loại (*Sub-Part Detailing*)**:
  - Tủ gỗ Tansu phải có bản lề góc, tay nắm vòng kéo bằng sắt rèn tối màu; cửa trượt Shoji có khung nan gỗ Kumiko nhiều tầng độ sâu; trống Taiko có hàng đinh tán đồng (*byou*) chạy quanh viền da căng; giá kiếm có khe đệm lót vải nỉ đỏ.

#### Skill H2 — Interior PBR Material Library (Thư Viện Vật Liệu Nội Thất Chuẩn Vật Lý)
Mỗi nhóm chất liệu trong nhà cần công thức PBR (Albedo + Sobel Normal + Roughness + AO + Clearcoat/Sheen) tách biệt rõ ràng:
1. **Gỗ Kiến Trúc & Nội Thất (Hinoki sáng, Gỗ Tuyết Tùng ấm, Gỗ Mun / Sơn Mài Đen)**:
   - Vân gỗ chạy **đúng chiều thớ mộc** theo từng thanh ngang/dọc (không kéo giãn texture bừa bãi); kết hợp bản đồ độ nhám phân biệt vân sẫm bóng nhẹ (`0.42`) với thớ mềm nhám (`0.68`) và rãnh mộng đổ bóng AO.
2. **Gốm Sứ, Đất Nung & Sơn Mài Nhật (Raku, Celadon, Urushi & Kintsugi)**:
   - Thân bình gốm phủ men bóng sâu (`clearcoat: 0.95`, `roughness: 0.14`, có đường rạn men siêu mảnh) tương phản rõ với phần chân đế đất nung mộc không tráng men (`roughness: 0.92`).
   - Đồ sơn mài Urushi đen bóng/đỏ son điểm họa tiết nhũ vàng Maki-e hoặc vết hàn vàng Kintsugi (`metalness: 0.92`, `roughness: 0.22`).
3. **Kim Loại Rèn & Đồng Cổ (Gang Đúc Nambu Tekki, Đồng Thau, Thép Katana)**:
   - Ấm trà gang đúc dùng **Worley bump map** tạo hàng trăm nốt chấm hạt nổi (*Arare*) đặc trưng; lư hương đồng cổ có lớp tối màu oxy hóa ở khe chạm khắc (*cavity darkening*) và sáng ấm tại các gờ nổi (*edge wear*).
4. **Vải Dệt, Chiếu Cói Tatami & Giấy Dó Washi**:
   - Đệm ngồi Zabuton, rèm Noren, viền chiếu Tatami (*heri*) dùng **Normal Map sợi dệt chéo (woven/herringbone)** kết hợp `sheen: 0.55–0.7` để mềm mại như vải thật.
   - Chụp đèn Andon, đèn lồng Chochin, cửa Shoji dùng **giấy Washi có sợi thực vật mảnh + Fake Backlit Translucency** (hửng sáng vàng cam ấm áp từ bóng đèn bên trong xuyên ra).
5. **Thủy Tinh, Đá Cuội & Mặt Nước Tiểu Cảnh**:
   - Chuông gió thủy tinh Furin, bình rượu Sake, lọ hoa dùng `MeshPhysicalMaterial` (`transmission`, `ior: 1.5`, `clearcoat: 1.0`, phản xạ Fresnel trong veo); chậu đá Tsukubai có mặt nước gợn sóng nhẹ.

#### Skill H3 — Weathering, Patina & Micro-Imperfections (Dấu Ấn Thời Gian & Sự Tự Nhiên Không Hoàn Hảo)
- **Phá Vỡ Sự "Mới Tinh Giả Tạo"**:
  - Thêm lớp biến thiên vi mô: vết xước cực mảnh trên mặt bàn trà gỗ, phần gỗ bóng sờn nhẹ nơi hay tỳ tay, độ ngả màu hơi vàng ở mép giấy đèn lâu năm, vết gỉ đồng nhẹ ở đinh tán tủ Tansu.
- **Lớp Bụi & Ánh Sáng Hướng Trên (*Upward Dust & Ambient Rim*)**:
  - Trộn nhẹ sắc bụi ấm siêu mảnh theo `dot(worldNormal, up)` trên các bề mặt ngang cao (xà nhà, đỉnh tủ, chao đèn) giúp vật thể ăn khớp hoàn toàn với bầu không khí căn phòng.
- **Biến Thiên Từng Món (*Per-Instance Variation*)**:
  - Khi đặt cặp chén trà, dãy đèn lồng, chồng sách cổ hay đá sỏi vườn, luôn lệch nhẹ góc xoay, sắc độ màu (±4% HSL) và vị trí tự nhiên — tuyệt đối không sắp thẳng hàng tăm tắp như robot.

#### Skill H4 — Interior Set Dressing & Storytelling Vignettes (Nghệ Thuật Bài Trí Có Câu Chuyện)
- **Tổ Chức Đồ Vật Theo Cụm 3 Tầng (*Hero – Secondary – Micro Clutter*)**:
  - *Cụm 1 — Góc Trà Đạo (Tea Vignette)*: Bàn thấp Chabudai + khay gỗ sơn mài + ấm gang Tetsubin + 2 chén gốm đặt hơi lệch + hộp trà gỗ nhỏ + đệm ngồi Zabuton.
  - *Cụm 2 — Góc Kiếm Đạo (Samurai Corner)*: Giá kiếm 2 tầng Katanakake nâng thanh Katana & Wakizashi bọc vỏ sơn mài + bình gốm cắm cành anh đào/tre + cuộn tranh thư pháp Kakejiku + giáp mũ Kabuto trưng bày hoặc trống Taiko.
  - *Cụm 3 — Góc Hiên Nhà & Ánh Sáng (Threshold Vignette)*: Đèn sàn gỗ Andon tỏa sáng ấm + rèm Noren treo cửa + chuông gió thủy tinh Furin có thẻ giấy bay + chậu Bonsai thông cổ thụ + ô giấy dầu Wagasa dựa tường.
- **Kỹ Thuật Đóng Khung Tiền Cảnh Không Cản Lối Chơi (*Peripheral Framing*)**:
  - Đặt các cụm vật dụng 3D ở **biên trái, biên phải, bậu sàn thấp và xà gỗ trên cao** (với độ mờ chiều sâu nhẹ hoặc độ tương phản thấp hơn vùng chơi) để tạo cảm giác đứng trong căn phòng 3D sâu hút mà **vùng chém trung tâm luôn thoáng sạch 100%**.

#### Skill H5 — Grounding, Contact Shadows & Local Bounce Lighting (Kỹ Thuật "Đặt Chạm Đất" & Hắt Sáng Cục Bộ)
- **Bóng Tiếp Xúc (*Contact Shadow Decals / Crevice AO*)**:
  - Mọi món đồ đặt trên sàn/bàn bắt buộc đi kèm một mặt phẳng bóng tiếp xúc siêu mềm (radial AO gradient nhân tối `MultiplyBlending` hoặc `transparent` đen mờ sát mặt sàn) để tạo cảm giác vật thể **có sức nặng và dính chặt mặt gỗ**, xóa sạch cảm giác lơ lửng.
- **Ánh Sáng Đèn Nội Thất Hắt Cục Bộ (*Diegetic Warm Lighting*)**:
  - Các nguồn sáng thực trong nhà (đèn sàn Andon, đèn lồng Chochin, nến trên bàn trà) phải thực sự chiếu sắc sáng ấm lên các đồ vật kế cận (tạo viền sáng cam trên thành ấm trà, bóng dài mềm trên mặt chiếu Tatami).

#### Skill H6 — Living Props & Reactive Micro-Physics (Vật Dụng Có Sự Sống & Phản Ứng Với Nhát Kiếm)
- **Chuyển Động Sống Tự Nhiên (*Ambient Secondary Motion*)**:
  - *Lư hương đồng*: Dải khói trầm mảnh uốn lượn bay lên và tan dần bằng Custom GLSL Ribbon Shader.
  - *Ấm trà nóng*: Làn hơi nước mờ nhẹ bốc lên từ vòi ấm.
  - *Đèn Andon & Chochin*: Ánh nến bên trong dao động cường độ ấm áp tự nhiên (kết hợp 2–3 sóng sin không đồng bộ, không nhấp nháy gắt).
  - *Chuông gió Furin & Rèm vải Noren*: Đung đưa mềm theo nhịp gió sân vườn.
- **Phản Ứng Theo Luồng Kiếm (*Blade-Wake & Shockwave Interaction*)**:
  - Khi người chơi vung nhát chém tốc độ cao, kích hoạt Blitz Combo hoặc Bom nổ, truyền một xung lực gió nhẹ làm đèn lồng treo lắc lư, thẻ chuông gió rung lên và làn khói trầm xoáy nhẹ — giúp đồ vật trong nhà **gắn kết hữu cơ với hành động chơi**.

#### Skill H7 — Theme-Specific Interior Kits & 120FPS Optimization (Bộ Nội Thất Riêng Cho 4 Chủ Đề & Tối Ưu Hiệu Năng)
- **Mỗi Võ Đường Một Không Gian Nội Thất Riêng Biệt**:
  - *Võ Đường Gỗ Hinoki*: Giá kiếm gỗ mộc, bàn trà Chabudai + bộ ấm gang Tetsubin, chậu Bonsai, trống Taiko, chuông gió Furin, bình phong Byobu.
  - *Đêm Đèn Lồng Kyoto*: Chuỗi đèn lồng đỏ Chochin treo lệch độ cao, đèn sàn Andon, bình rượu Sake & chén sơn mài đỏ, ô giấy Wagasa mở nửa, lư hương đồng tỏa khói.
  - *Cyber Dojo Neon*: Giá kiếm từ trường hologram, kệ mô-đun LED viền cyan/magenta, chậu Bonsai sợi quang phát sáng, bàn trà hợp kim đen nhám, bảng hiển thị Kanji số hóa.
  - *Thư Phòng Thủy Mặc*: Bàn thư pháp gỗ sẫm, nghiên mực đá Suzuri, ống tre cắm bút lông, cuộn giấy Washi trải dở + chặn giấy bằng đồng, ấn triện đá đỏ Hanko, bình sứ trắng cắm cành mai đen.
- **Kỷ Luật Tối Ưu WebGL (Performance Budget)**:
  - Gom các vật dụng tĩnh dùng chung chất liệu bằng `mergeGeometries` hoặc `InstancedMesh` (nan đèn, đinh tán trống, lá Bonsai, sỏi chậu) để toàn bộ 15–25 món đồ nội thất 3D chỉ tốn dưới **25–35 draw calls** và < 25.000 tam giác, giữ mượt 120fps trên di động.
  - Với đồ vật quá phức tạp về điêu khắc (tượng linh vật, giáp Kabuto, cây Bonsai cổ thụ nhiều cành), ưu tiên quy trình **Hybrid GLB nén Draco/Meshopt + KTX2** thay vì ghép khối primitive thô.

#### Skill H8 — Interior Craft & Visual QA Checklist (Quy Trình Kiểm Chuẩn Nội Thất 3D)
Trước khi đưa bất kỳ bộ vật dụng trong nhà nào vào bản chính thức, bắt buộc kiểm tra bằng mắt qua ảnh chụp màn hình theo 5 tiêu chí:
1. **Bevel & Specular Catch Test**: Zoom sát mép bàn, khung đèn, miệng bình gốm — có thấy vệt sáng cạnh mềm tự nhiên hay bị cứng sắc như khối hộp sơ khai?
2. **Contact Shadow & Grounding Test**: Soi sát điểm tiếp xúc giữa chân đồ vật với sàn/bàn — đồ vật có "đứng vững có trọng lượng" không hay bị trôi nổi?
3. **Material Separation Test**: Gỗ, gốm tráng men, đồng cổ, vải dệt và giấy Washi khi đặt cạnh nhau có phản ứng ánh sáng khác biệt rõ rệt không?
4. **Gameplay Figure–Ground Test**: Khi 5–6 trái cây và vệt kiếm bay qua, đồ nội thất có giữ được vai trò tôn nền (độ sáng & bão hòa thấp hơn trái cây 20–35%) mà không gây rối mắt không?
5. **Responsive Edge-Framing Test**: Trên cả Desktop `16:9` và Mobile dọc `9:16`, đồ nội thất hai bên phải thu gọn tinh tế, không đè lên HUD điểm số, nút bấm hay vùng vuốt chém.

---

### 5.3. Danh Mục 24+ Vật Dụng Trong Nhà Đề Xuất Để Nâng Cấp Không Gian Võ Đường 3D

| Nhóm Không Gian | Danh Sách Vật Dụng 3D | Điểm Nhấn Tạo Hình & Vật Liệu PBR | Chi Tiết Sống / Tương Tác |
|---|---|---|---|
| **1. Kiếm Đạo & Vũ Khí Trưng Bày** | Giá đặt song kiếm (*Katanakake*), Thanh Katana & Wakizashi có vỏ sơn mài (*Saya*), Trống trận *Taiko* có dùi gác, Bảng gỗ thư pháp võ đường (*Dojo Plaque*), Mũ giáp *Kabuto* mini | Gỗ mun vát cạnh + lót nỉ đỏ, vỏ kiếm sơn mài bóng + dây quấn *Tsuka-ito*, mặt trống da căng có đinh đồng *byou* | Trống rung nhẹ mặt da & tỏa sóng âm khi vào chuỗi Blitz / Bom nổ |
| **2. Bàn Ghế & Tủ Kệ Kiến Trúc** | Bàn trà thấp *Chabudai*, Tủ gỗ ngăn kéo *Tansu* bản lề sắt, Bình phong gấp 4 cánh *Byobu*, Kệ trưng bày *Tokonoma*, Đệm ngồi vuông *Zabuton* | Mộng gỗ Hinoki rõ thớ, tay nắm vòng sắt rèn tối màu, vải đệm dệt nổi (`sheen`), tranh sơn thủy mạ vàng nhẹ trên bình phong | Đổ bóng tiếp xúc mềm xuống sàn Tatami; đổi màu chất liệu theo 4 chủ đề |
| **3. Ánh Sáng Nội Thất Truyền Thống** | Đèn sàn gỗ giấy *Andon*, Đèn lồng treo *Chochin* xếp nếp, Đèn đá sân hiên *Toro*, Chân nến sắt rèn *Shokudai*, Đèn ống *Cyber Neon Pillar* | Nếp gấp giấy Washi 3D thực (`LatheGeometry` gợn sóng) + shader xuyên sáng ấm từ lõi đèn | Lửa nến lập lòe dịu; đèn lồng treo đung đưa mềm theo luồng gió vung kiếm |
| **4. Trà Đạo, Gốm Sứ & Thư Pháp** | Ấm trà gang đúc *Tetsubin* chấm hạt *Arare*, Khay trà sơn mài + bộ chén *Yunomi*, Lư hương đồng 3 chân *Koro*, Nghiên mực đá *Suzuri* + bút lông + ấn triện *Hanko*, Bình rượu *Sake* + chén *Ochoko* | Thành gốm có độ dày thật + men bóng rạn + đáy đất nung nhám; gang đúc bump Worley; đồng cổ tối kẽ sáng cạnh | Làn khói trầm hương & hơi trà nóng bốc lên uốn lượn mềm bằng shader |
| **5. Thiên Nhiên Trong Nhà & Đồ Hiên** | Chậu *Bonsai* thông uốn thế, Bình gốm cắm hoa *Ikebana* / cành anh đào, Chuông gió thủy tinh *Furin* có thẻ giấy, Ô giấy dầu *Wagasa* dựa tường, Rèm cửa *Noren*, Guốc gỗ *Geta* xếp ngay ngắn | Thủy tinh khúc xạ (`transmission`), cành cây phân nhánh tự nhiên + tán lá alpha-masked, nan tre ô giấy chi tiết | Rèm Noren & thẻ chuông gió bay nhẹ khi vung kiếm, điểm tiếng chuông gió thanh thoát |


