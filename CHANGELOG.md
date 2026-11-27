# Nhật ký thay đổi

File này ghi lại toàn bộ những gì đã làm cho project này, để mở ở session Claude Code khác vẫn hiểu ngay bối cảnh mà không cần đọc lại toàn bộ lịch sử chat. Xem `CLAUDE.md` để biết kiến trúc/lệnh chạy hiện tại — file này chỉ kể lại **quá trình** và **lý do**.

## 1. Đổi thương hiệu + deploy production

- Đổi tên từ "Của riêng hai đứa" sang **TuTu & Love** — đổi title, header, các chỗ hiển thị tên app.
- Thêm `.env` (`DATABASE_URL`, `SETUP_KEY`, `SESSION_SECRET`), chạy thử local.
- Chuyển từ SQLite (dev cũ) sang **Postgres (Neon)** — dùng chung 1 database cho cả local và production, không cần Docker.
- Deploy lên **Vercel**, auto-deploy nhánh `main`.
- **Bug 500 trên production**: schema dùng generator preview mới của Prisma (`prisma-client` + `output` tùy chỉnh) — Next.js không tự loại nó khỏi bundle serverless function như cách nó làm với `@prisma/client` chuẩn, thiếu file engine native khi deploy. Fix: đổi về generator cổ điển `prisma-client-js` (output mặc định `@prisma/client`), nằm trong danh sách `serverExternalPackages` tự động của Next.js.

## 2. Đổi chữ hiển thị: Nam/Nữ → Anh/Em → tên thật

- Ban đầu đổi toàn bộ chữ hiển thị "Nam"/"Nữ"/"Chung" thành "Anh"/"Em"/"Chúng ta" (giữ nguyên id nội bộ `"nam"`/`"nu"` trong DB, không đổi vì là schema đang chạy thật).
- Sau đó nâng cấp tiếp: thay **toàn bộ** "Anh"/"Em" bằng **tên hiển thị thật** của từng người (lấy từ `User.name`), có fallback về "Anh"/"Em" nếu người đó chưa đăng ký/đặt tên. Xem `lib/names.ts` (`nameOf()`).
- Thêm nút đổi tên (✏️ cạnh avatar trên header, `components/NameEditor.tsx`) — `/api/auth/me` có thêm PATCH để tự đổi tên của chính mình.

## 3. Đăng nhập bằng mặt + giọng nói

- Đăng nhập gộp thành **1 bước**: camera theo dõi khuôn mặt liên tục ở nền (không cần bấm chụp), nói/gõ đúng lời yêu thương của mình (`"anh yêu em"` / `"em yêu anh"`) mới được cấp session.
- Đăng nhập thành công **tự động tính là 1 lượt check-in** cho streak (`lib/checkin.ts`).
- Trang `/login` tự khóa tab "Xác thực" cho tới khi cả 2 người đã đăng ký khuôn mặt xong, mặc định hiện tab "Cài đặt lần đầu".
- **Bug đã sửa**: session cookie hợp lệ nhưng user đã bị xóa khỏi DB (VD reset DB) vẫn báo `loggedIn: true` → giờ `/api/auth/me` kiểm tra user còn tồn tại thật không, không thì tự dọn cookie và trả về chưa đăng nhập.
- **Bug đã sửa**: nhận diện giọng nói trên di động (đặc biệt Android) hay trả về câu viết hoa chữ đầu + có dấu câu cuối câu (VD `"Anh yêu em."`) hoặc Unicode ở dạng tổ hợp khác — so sánh chuỗi trực tiếp bị sai dù nghe/nhìn giống hệt. Fix trong `normalizePhrase()` (lib/streak.ts): chuẩn hóa Unicode NFC + bỏ dấu câu cuối câu.
- Tạm thời **mở lại ô gõ tay** song song với giọng nói (ở đăng nhập, check-in, khôi phục streak) vì độ tin cậy giọng nói trên di động vẫn đang theo dõi thêm.
- Thêm trang **`/kiem-tra-thiet-bi`** (không cần đăng nhập) — kiểm tra HTTPS, hỗ trợ camera/mic, hỗ trợ giọng nói, test camera + mic trực tiếp, hiện rõ mã lỗi khi mic không hoạt động.
- Check-in (không chỉ đăng nhập) giờ cũng **bắt buộc soi mặt khớp** với người đang đăng nhập, không chỉ gõ/nói câu.

## 4. Giờ giấc: cố định theo giờ Việt Nam

- **Bug nghiêm trọng đã sửa**: `lib/date.ts` cũ dùng giờ hệ thống của server (`new Date().getHours()`). Vercel chạy theo UTC, không phải giờ VN → "check-in cuối ngày chỉ mở sau 18h" thực chất đang gate theo 18h UTC = 1h sáng hôm sau ở VN. Giờ mọi tính toán ngày/giờ nghiệp vụ (streak, check-in, ngày đặc biệt, chu kỳ, lịch) đều cố định theo UTC+7, không phụ thuộc timezone máy chạy.
- Thêm đồng hồ **giờ Việt Nam + Thượng Hải** trên header (`components/HeaderClock.tsx`).

## 5. Streak — chuỗi bug dài nhất, đã sửa tận gốc

Thứ tự các lần sửa (mỗi lần lộ ra thêm 1 lớp bug):
1. Khôi phục streak chỉ sửa số đếm ở bảng `Streak`, không cập nhật bảng `CheckIn` → lịch check-in vẫn hiện ngày bị đứt là trống/một phần dù streak nói đã liền mạch. Fix: backfill `CheckIn` cho các ngày trong khoảng bị đứt khi khôi phục thành công.
2. Con số khôi phục chỉ trả về đúng số **trước khi đứt**, không cộng thêm những ngày trong khoảng bị đứt (dù đã backfill). Fix: cộng thêm số ngày trong khoảng đó vào streak.
3. **Bug gốc**: `brokenAt` (cờ "đang đứt") không bao giờ được xóa khi người dùng tự check-in lại bình thường sau khi lỡ 1 ngày — chỉ bấm "Khôi phục" mới xóa. Nên dù đã check-in đều đặn nhiều ngày sau đó, app vẫn cứ hiện "chuỗi bị đứt" mãi, khiến người dùng bấm khôi phục dựa trên số liệu cũ đã lỗi thời, ra kết quả sai.
4. **Fix tận gốc**: bỏ hẳn cách cộng dồn từng bước, streak giờ được **tính lại từ toàn bộ lịch sử `CheckIn` thật** mỗi lần đọc (`lib/streak.ts`'s `recompute()`) — không thể lệch vì luôn bám sát dữ liệu gốc. Việc này tự sửa luôn dữ liệu thật đang sai của cả 2 người ngay khi deploy (không cần script fix riêng).

## 6. Tính năng mới

- **Chu kỳ** (`/chu-ky`): cả Anh và Em đều ghi/sửa được ngày đến kỳ (trước đây chỉ Em), thêm nhập hàng loạt từ file (`YYYY-MM-DD,độDàiChuKỳ,sốNgàyHànhKinh` mỗi dòng).
- **Ngày yêu nhau**: sửa được nhiều lần (trước chỉ đặt được 1 lần), có ở cả trang chủ và trang Kỷ niệm (`components/RelationshipStartEditor.tsx`).
- **Ý tưởng** (`/y-tuong`): board kiểu Padlet — tạo chủ đề, mỗi chủ đề chứa nhiều ý tưởng, mỗi ý tưởng gắn tên người đưa ra (chọn tay lúc tạo, không suy từ session).
- **Ai là người chủ động** (`/chu-dong`): quay ngẫu nhiên có trọng số (Anh 2/3, Em 1/3), có hiệu ứng đảo tên trước khi dừng, **lưu lịch sử** kết quả (tên + ngày quay) hiển thị bên dưới.
- **Việc chưa làm** trên trang chủ: liệt kê dọc việc chưa xong của từng người riêng (chỉ xem, không sửa được ở đây — phải sang `/viec` mới chỉnh sửa).

## 7. Hiệu năng + UX vặt

- **Bug hiệu năng đã sửa**: `useMe()` trước đây bị gọi độc lập ở 6+ nơi (Header, layout, từng page, CheckInCard...), mỗi lần chuyển trang bắn lại cả loạt request `/api/auth/me` giống nhau. Giờ gộp thành 1 React context (`MeProvider` ở root layout) — chỉ fetch đúng 1 lần, share dùng chung.
- Nút bấm giờ có `cursor: pointer` (Tailwind mặc định đặt `cursor: default` cho `<button>`, trông như không bấm được).

## 8. Trợ lý hỏi-đáp trong app (agent)

- Nhập lịch sử chu kỳ **thật** của Em (từ export Apple Health, 9/10/2025–16/9/2026, 9 chu kỳ) vào `PeriodLog` — trước đó bảng này chỉ có 1 dòng dùng số mặc định (chu kỳ 28 ngày, hành kinh 5 ngày).
- Thêm bong bóng chat nổi (`components/AgentChat.tsx`, mount ở `app/(app)/layout.tsx`) trả lời câu hỏi tự do về dữ liệu đã có trong app: ngày sinh/kỷ niệm (`SpecialDay`), ngày yêu nhau (`Settings.relationshipStart`), bảng ý tưởng, việc cần làm, và phân tích chu kỳ + gợi ý món ăn theo pha (`lib/period.ts`).
- `lib/agentData.ts` gom 1 lần các query Prisma cần cho agent; `lib/agentContext.ts` format thành context tiếng Việt cho LLM (`app/api/agent/route.ts`, model `claude-haiku-4-5-20251001`, cần `ANTHROPIC_API_KEY`).
- **Có bản dự phòng miễn phí không gọi API**: nếu chưa cấu hình `ANTHROPIC_API_KEY`, route tự chuyển sang `lib/agentRules.ts` — so khớp từ khoá tiếng Việt (bỏ dấu) trên ~6 mẫu câu hỏi cố định, dùng để test luồng widget → route → DB mà không tốn phí, trước khi quyết định trả tiền dùng LLM thật. Widget hiện badge "bản dùng thử · chưa dùng AI" khi đang ở chế độ này.
- Không cần thêm field `User.birthDate` — ngày sinh vốn đã được lưu như `SpecialDay` lặp hàng năm ("Sinh nhật Tuấn", "Sinh nhật Tú"), agent đọc thẳng từ đó.

## 9. Nhà 3D (`/nha`)

- Thế giới 3D riêng của 2 người bằng three.js + React Three Fiber (`components/house/`), không cần file model/ảnh — mọi thứ dựng từ khối cơ bản + texture vẽ bằng canvas.
- Lâu đài trắng 2 tầng, mái ngói nâu đậm, 4 tháp tròn mái nhọn; sân có vườn rau (bắp cải, cà rốt, cà chua, xà lách + bù nhìn), ao sen, cổng vòm hoa, hàng rào.
- Tầng 1: bếp rộng (tủ mint, đảo bếp, bàn ăn 6 ghế), phòng khách TV lớn, phòng karaoke (màn hình, quả cầu disco, đèn màu), sảnh + cầu thang. Tầng 2: phòng ngủ chung, phòng làm việc của Em (tông hồng), phòng làm việc của Anh (xám/xanh).
- 2 nhân vật chibi (nữ áo hồng váy trắng, nam áo xanh quần đen) có bảng tên lấy từ `User.name`. Người đăng nhập điều khiển nhân vật của mình (đổi được), người kia tự đi theo dấu chân (qua cửa, lên cầu thang).
- Điều khiển: WASD/mũi tên, Shift chạy, Q/E hoặc kéo để xoay camera, cuộn/nút để zoom; điện thoại có joystick.
- Kỹ thuật đáng nhớ: tường nằm giữa camera và người chơi tự mờ (kiểu The Sims) để thấy cả phòng; mesh tĩnh được gộp theo vật liệu (`StaticMerge`) để giảm draw call từ ~1.800 xuống ~250–450. Bỏ `@react-three/drei` vì `Html` của nó lỗi unmount với React 19 StrictMode (mất bảng tên) — bảng tên giờ là thẻ DOM tự chiếu toạ độ.

## 10. Nhà 3D — bản lớn thứ 2

- **2 người online cùng lúc**: bảng `HousePresence` + `POST /api/house/presence` (polling, vì Vercel không giữ websocket). HUD hiện "🟢 … đang ở nhà · phòng nào". Khi người kia offline, nhân vật của họ tự đi theo như cũ.
- **Tương tác** (nút theo ngữ cảnh / phím F): ngồi sofa, nằm giường (3 giường), ngâm bồn tắm, cầm mic hát karaoke (có tim bay), tưới rau, ngồi xích đu, uống trà ở chòi, ngồi bàn làm việc, ăn uống + ngắm pháo hoa trên ban công, ngồi vào xe. Người kia (khi chưa online) ngồi/nằm cùng ở chỗ bên cạnh.
- **Ngày/đêm theo giờ VN** (`vnHourNow()`), có nút chuyển Giờ VN / Ngày / Đêm. Ban đêm: trăng, sao, đèn sân + cửa sổ sáng, **pháo hoa** (có pháo hình trái tim); ngồi ghế ngắm / xích đu / chòi trà thì camera ngước lên trời, hoặc bấm "🎆 Ngắm trời".
- **Ảnh kỷ niệm thật treo tường**: 14 khung (phòng khách, hành lang ảnh tầng 2, phòng ngủ). Ảnh cắt 4:3 + nén JPEG trên máy rồi lưu bảng `WallPhoto` (data URL); máy kia tự tải lại khi có ảnh mới.
- **Nhà to hơn** (32×20m): thêm phòng ngủ khách, phòng ngủ xanh, phòng tắm (thông phòng ngủ chính), phòng thay đồ, phòng sinh hoạt, sảnh có đàn piano, **ban công 18×6m** (bàn ăn 10 ghế, BBQ, ghế ngắm pháo hoa, dây đèn).
- **Ngoài sân**: đài phun nước có tia nước, chòi uống trà, xích đu 2 chỗ, 2 chú chó (Mochi, Bông) tự đi dạo/chạy theo, vuốt ve được; **gara + xe mui trần màu hồng**; cổng xe riêng.
- Kiểm tra: mô phỏng đi bộ khắp nhà + thử mọi tương tác (ALL OK); test thật 2 trình duyệt đăng nhập 2 tài khoản trên `/nha` (thấy nhau ngồi sofa, ảnh treo bên này hiện bên kia, rời tab thì bên kia thấy offline).

## 11. Nhà 3D — chỉnh theo góp ý

- **Mỗi nhân vật di chuyển riêng** (mặc định): đổi người điều khiển (🔄 / phím C) thì người kia đứng yên tại chỗ, kể cả đang ngồi/nằm. Nút **👫 Đi cùng nhau** (phím T) bật chế độ chung: người kia đi theo và ngồi/nằm cùng ở chỗ bên cạnh, đứng dậy cùng lúc.
- **Ngói xanh biển** cho mái nhà, mái tháp, chòi trà, gara.
- **2 chú chó đổi giống**: Mochi là Golden Retriever, Bông là Alaskan Malamute.

## 12. Nhà 3D — 2 phòng làm việc cạnh nhau

- Phòng làm việc của Anh dời sang ngay cạnh phòng của Em (tầng 2), có **cửa thông** giữa 2 phòng; phòng ngủ xanh dời sang chỗ cũ của phòng Anh.
- Mỗi phòng làm việc có **1 giường đơn nhỏ** nằm nghỉ được (hồng cho Em, xám xanh cho Anh). Bật "Đi cùng nhau" thì người kia nằm/ngồi ở giường/bàn phòng bên cạnh.

## Ghi chú vận hành

- **1 database Neon dùng chung** cho cả local dev và production — dữ liệu là thật (2 người dùng thật: "Tuấn" và tên hiện tại của người còn lại), không phải dữ liệu test. Bất kỳ session nào làm việc tiếp cũng phải cẩn thận không xóa/ghi đè dữ liệu thật khi test.
- Có 1 memory riêng (`powershell_utf8_bug.md`) ghi lại việc Windows PowerShell's `Invoke-RestMethod` làm hỏng encoding UTF-8 khi round-trip tiếng Việt — dùng `curl`/Node cho mọi test có chữ tiếng Việt, không dùng PowerShell.
