# D.O.M.I.X.I. — Bilingual Multi-Platform Voice Journal, Voice Garden & Edge-First Screening

**DOMIXI** (*"Một góc nhỏ để lắng nghe mình." / "A quiet corner to listen within."*) là ứng dụng theo dõi giọng nói song ngữ Việt–Anh đa nền tảng (**Flutter**: Web, iOS, Android + **Web OOP Client** + **Python AI Service**) theo kiến trúc **Feature-First Clean Architecture**, **Strict Edge-First Privacy** và **Hệ thống định danh khối UI Semantic ID/Class đồng nhất 1-1 từ Figma tới Source Code (101 khối)**.

- **Figma Design File (6 trang Laptop & iPhone · VI & EN)**: https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2
- **Single Source of Truth Rules**: `AGENTS.md` & `.agents/rules/01..06`
- **Semantic UI Block ID & Class Registry (`v1.1.0`)**: `docs/UI_COMPONENT_ID_REGISTRY.md` & `docs/contracts/ui_block_registry.json`

---

## Kiến trúc 6 Trang & Tính năng Chính (`v0.3.0`)
1. **Xác thực (`Auth`)**: Đăng nhập / Đăng ký + nút trượt ngôn ngữ `VI ⇄ EN` + nút **Dùng thử nhanh (Chế độ Demo)**.
2. **Tổng quan (`Home`)**: Daily Voice Quest CTA (20–30s), thẻ Khu vườn thu gọn & Tree Guard, nút **Nghỉ hôm nay** và lịch sử phiên gần đây.
3. **Ghi âm & Audio Guard (`Recorder`)**: Tách biệt Daily Quest và Voice Postcard, ghi âm Micro thật + tải `.wav` + mẫu Demo, **Audio Guard QC** (thời lượng, im lặng, clipping, SNR), **Nghe lại tức thời** kèm sóng âm, tự báo cáo triệu chứng (cảnh báo y tế khẩn cấp khi chọn khó thở), xóa `RawPcmBuffer` trong `finally`.
4. **Nhật ký & A/B Replay (`Journal`)**: Lịch 14 ngày trung thực, danh sách phiên có phát lại cục bộ & xóa từng bản, **Dual-Waveform A/B Replay** (chỉ ghép cặp cùng nhiệm vụ Daily Quest).
5. **Khu vườn & Tree Guard (`Garden`)**: Cây thực vật 5 giai đoạn (`Hạt giống → Mầm → Cây non → Trưởng thành → Nở hoa`), đổi tên cây, **Khiên Tree Guard** (khởi đầu 2, +1 mỗi 5 ngày streak, tối đa 3), nút **Nghỉ hôm nay** không phạt streak và Tổng kết 7 ngày thực tế.
6. **Nhận xét (`Insight`)**: Thẻ 3 phần trung thực (*Quan sát – Bối cảnh – Gợi ý*), ngăn kéo thông số kỹ thuật thu gọn mặc định, khuyến cáo `isMedicalDiagnosis: false` và **Research Lab Sandbox (`MINH HỌA NGHIÊN CỨU`)**.
7. **Hồ sơ & Quyền riêng tư (`Profile`)**: Tách biệt Chế độ Demo / Cá nhân, Đồng ý 3 tầng, Hàng đợi đồng bộ ngoại tuyến + mô phỏng Offline, **Xuất dữ liệu 1-Click** và **Xóa tận gốc 1-Click (Cascade Hard-Delete)**.

- **Thanh điều hướng thích ứng**: Left Sidebar 6 mục + Topbar trên **Web/Laptop (`≥ 960px`)**; Bottom Tab Bar 5 mục (nút Ghi âm nổi bật ở giữa) + nút tắt Hồ sơ trên Topbar cho **iPhone (`< 960px`)**.

---

## Chạy & Kiểm thử Nhanh

### 1. Chạy Web OOP Client trên trình duyệt (VI ⇄ EN + Laptop/iPhone Preview)
```bash
node scripts/build_web_bundle.mjs
python3 -m http.server 8765 --bind 127.0.0.1 --directory web_client
# Mở http://127.0.0.1:8765 trên trình duyệt
```

### 2. Chạy Toàn bộ Bộ Kiểm thử Tự động
```bash
# Python AI OOP, Contract & Security tests (Anti-IDOR, No-Raw-Audio, NaN/Inf, Log Scrubber)
python3 -m unittest discover -s backend_ai/tests -p "test_*.py" -v

# Web OOP Pipeline, Audio Guard, WavCodec, Tree Guard, Journal A/B & 101-Block Registry tests
node --test web_client/tests/web_oop_and_registry.test.mjs

# Cross-stack UI Block ID & Class Registry parity verifier (101 blocks)
python3 scripts/verify_ui_registry.py
```

### 3. Chạy Flutter Client (khi máy đã cài Flutter SDK >= 3.22 / Dart >= 3.4)
```bash
cd flutter_client
flutter pub get
flutter test
flutter run -d chrome
```
