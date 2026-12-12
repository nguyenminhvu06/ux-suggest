# HTML prototype từ Figma

Bản HTML/CSS/JavaScript thuần, dựng từ thiết kế được đọc qua Figma MCP Bridge local. `index.html` chuyển tới **Trang chủ** tại `page/trangchu.html`. Các chỉnh sửa hiện tại chỉ áp dụng cho HTML; chưa đồng bộ ngược lên Figma.

## Mở ứng dụng

Chạy server local để JavaScript nạp các component HTML bằng `fetch`. Không mở bằng `file://`:

```sh
python3 -I -m http.server 8080 --bind 127.0.0.1 --directory /Users/nguyenminhvu/Documents/code/ux
```

Truy cập http://127.0.0.1:8080.

Các trang có URL HTML riêng (có thể mở trực tiếp hoặc tải lại):

- `page/trangchu.html` — Trang chủ
- `page/phanhoi.html` — Phản hồi khách hàng
- `page/quanlysanpham.html` — Quản lý sản phẩm
- `page/chitietsanpham.html?product=vina` — Chi tiết sản phẩm
- `page/bando.html` — Bản đồ tổng quan
- `page/bando.html?mode=directions&product=vina` — Chỉ đường tới sản phẩm
- `page/suabando.html` — Chỉnh sửa bản đồ, chỉ dành cho vai trò chủ cửa hàng
- `page/daluu.html` — Đã lưu
- `page/taikhoan.html` — Tài khoản
- `page/dangnhap.html` — Đăng nhập demo

Có 21 trang trong `page/`. Điều hướng nội bộ dùng History API để đổi URL mà không tải lại toàn bộ app, giữ dữ liệu demo trong tab. Query cũ `?screen=reports` vẫn được hỗ trợ.

## Các file

- `index.html`: chỉ chuyển hướng tới `page/trangchu.html` bằng `document.location.href`.
- `page/`: các trang HTML, mỗi trang khai báo `data-page`, tải chung CSS và JS. `<base href="../">` giữ đường dẫn ảnh/component đúng dù URL ở thư mục con.
- `components/shared/`: header, ô tìm kiếm, nút, thẻ sản phẩm/phản hồi, form field, bản đồ, thanh điều hướng dùng chung.
- `components/screens/`: HTML nội dung từng màn hình.
- `components/dialogs/`: HTML hộp thoại phản hồi, xác nhận xóa, quét mã và giọng nói.
- `components/icons/`: các đường vẽ SVG; `components/app-shell.html` chứa khung app.
- `component-manifest.js`: danh sách component cần nạp.
- `components.js`: nạp HTML một lần, cache và ghép template.
- `styles.css`: bố cục, màu và responsive.
- `app.js`: dữ liệu demo, xử lý sự kiện và truyền dữ liệu vào component, không chứa markup HTML.

### Primitive UI dùng chung

- `components/controls/`: `button`, `icon-button`, `link`, `input`, `textarea`, `select`, `option`.
- `components/typography/text.html`: primitive text có tag ngữ nghĩa và variant `heading`, `body`, `description`, `caption`, `label`, `helper`, `error`.
- `ui.js`: API `UI.create(type, props)` trả DOM node; `UI.render(type, props)` trả HTML. `text` được gán qua textContent để escape an toàn.
- `Components.render()` ghép các composed component rồi chuẩn hóa mọi control/text qua các primitive chung; không cần đổi đồng loạt markup của từng card để cập nhật primitive. `data-ui` đánh dấu thành phần đã chuẩn hóa, tránh xử lý lặp.
- Nút `data-action="go"` được đổi thành `<a href="...">` có URL thật. Click bình thường giữ flow trong app; Ctrl/Cmd-click giữ hành vi mở tab của trình duyệt.
- Màu dùng token `primary`, `surface`, `ink`, `muted`, `soft`, `danger`, `white` hoặc mã hex. Không nhận CSS tùy ý. Giao diện hiện tại giữ class ngữ cảnh để bảo toàn bố cục; primitive mới có thể dùng variant mặc định.

```js
UI.render('button', {
  text: 'Lưu thay đổi', variant: 'primary',
  background: 'primary', color: 'white', borderColor: 'primary',
  attributes: {type: 'submit', 'aria-label': 'Lưu thay đổi'}
});
UI.render('text', {tag: 'p', text: 'Thông tin bổ sung', variant: 'description'});
UI.render('input', {attributes: {name: 'phone', type: 'tel', required: true}});
```

Các props chung: `text`, `className`, `attributes`, `variant`, `background`, `color`, `borderColor`; `tag` chỉ dùng cho text và được kiểm tra theo danh sách cho phép. File HTML chỉ giữ markup, token/style ở CSS, logic ở JS.

### Danh mục sản phẩm

`productCategories` trong `app.js` là nguồn chung cho Trang chủ, bộ lọc và select danh mục ở form sản phẩm: Thực phẩm (hàng ăn thiết yếu/đồ khô), Sữa, Đồ uống (không gồm sữa), Gia vị, Đồ ăn vặt, Giặt giũ & vệ sinh, Chăm sóc cá nhân. Sữa không nằm đồng thời ở Đồ uống để tránh kết quả chồng lấn. Hàng mới chọn danh mục rõ ràng; danh mục chưa có hàng hiện trạng thái trống thay vì bịa dữ liệu. Cần mở rộng taxonomy theo hàng thực tế khi cửa hàng cung cấp danh sách.

Bộ icon gốc tự tạo ở `assets/category-*.svg`, cùng viewBox 64×64, nét 2px, bảng màu và kích thước hiển thị. `assets/create-category-icons.mjs` tái tạo các SVG này. Grid hiển thị tất cả nhóm, không giấu nhóm cuối trong carousel.

### Tái sử dụng component

Mỗi file trong `components/` chỉ chứa HTML fragment, không có `<html>`, `<head>`, JavaScript hay CSS riêng. Ví dụ `components/shared/search-box.html` được sử dụng ở nhiều màn hình.

Trong HTML, `{{value}}` tự escape văn bản; `{{{content}}}` chèn HTML con đã render hoặc dữ liệu đã escape. Không đưa nội dung người dùng trực tiếp vào triple braces.

```js
const html = Components.render('shared/header', {
  className: '',
  backButton: Components.render('shared/back-button', { icon: icon('back') }),
  title: escapeHTML('Chi tiết sản phẩm'),
  spacer: Components.render('shared/header-spacer')
});
```

Muốn thêm component: tạo file `.html`, thêm tên vào `component-manifest.js`, rồi gọi `component('đường/dẫn', dữLiệu)` trong `app.js`. Component được cache cho phiên trang hiện tại; sau khi sửa file, tải lại trình duyệt.
- `assets/`: ảnh sản phẩm và danh mục export từ Figma.
- `reference/`: ảnh thiết kế gốc để đối chiếu.
- `verification/`: kết quả smoke test và ảnh chụp bản dựng.
- `check-browser.mjs`: smoke test bằng Chrome DevTools Protocol; cần một Chrome riêng bật debug ở cổng 9223 và app tại cổng 8080. Script thay đổi dữ liệu của tab kiểm tra, không phải dữ liệu Figma.

## Đã có

- Trang chủ, tìm kiếm không phân biệt dấu, lọc danh mục và trạng thái không có kết quả.
- Chi tiết sản phẩm, bản đồ kệ minh họa, lưu/bỏ lưu sản phẩm.
- Phản hồi khách hàng: chọn phản hồi, mở sửa sản phẩm, cập nhật và chuyển sang Đã xử lý.
- Quản lý sản phẩm: thêm, chỉnh sửa, chọn ảnh local, xác nhận ngừng kinh doanh.
- Tài khoản khách/cửa hàng, bật tắt thông báo giao diện, chỉnh sửa hồ sơ.
- Các màn hình đăng nhập, đăng ký, khôi phục mật khẩu, OTP và đổi mật khẩu dạng demo.

## Bản đồ và vai trò

- Khởi đầu là khách chưa đăng nhập. Khách và khách đã đăng nhập chỉ xem bản đồ, không được vào màn chỉnh sửa hoặc dùng thao tác thay đổi số hàng/cột.
- Tab **Bản đồ** luôn mở tổng quan, không tự chọn sản phẩm hay hiển thị lộ trình. Chạm kệ để xem sản phẩm tại kệ.
- Nút **Chỉ đường đến sản phẩm** trên chi tiết mở chế độ chỉ đường với sản phẩm đích và URL riêng. Đổi sản phẩm sẽ đổi đường và kệ đích; nút Dừng chỉ đường trở về tổng quan.
- Chủ cửa hàng có nút Chỉnh sửa bản đồ; thay đổi hàng/cột được dùng chung trong tổng quan và chỉ đường của tab hiện tại.
- Để thử chủ cửa hàng: đăng nhập **0300000000 / admin123**. Không có lựa chọn role khi đăng nhập. Tài khoản mới luôn là `customer`.
- `auth.js` tự khởi tạo chủ cửa hàng một lần trong mảng `localStorage.accounts`, không ghi đè mật khẩu sau khi đổi. Nhiều tài khoản khách có số điện thoại riêng; chặn đăng ký trùng số.
- Mật khẩu lưu dạng hash PBKDF2-SHA256 với salt riêng. Phiên đăng nhập giữ ID tài khoản trong sessionStorage, tải lại trang khôi phục đúng hồ sơ/role.
- Quên mật khẩu yêu cầu số đã đăng ký → OTP cố định **111111** → mật khẩu mới. Mật khẩu mới chỉ cập nhật tài khoản vừa xác minh. OTP này chỉ dành cho demo, không gửi SMS.
- Dữ liệu tài khoản chỉ tồn tại trên cùng trình duyệt/origin; đổi localhost sang domain khác sẽ có kho tài khoản khác. Xóa localStorage sẽ xóa các tài khoản local.
- Đây là phân quyền giao diện cho prototype, **không phải cơ chế bảo mật backend**. Khi có backend phải xác thực quyền phía server.
- Giả định vị trí khách đã xác định chính xác để thiết kế flow. Bản HTML vẫn dùng tọa độ mô phỏng, chưa tích hợp cảm biến định vị thật.

## Khung điện thoại

Khung app cao đúng `100dvh`, kể cả khi xem trên desktop. Nội dung `#screen` cuộn độc lập, thanh điều hướng giữ ở đáy, không kéo dài toàn trang. Có tính safe-area phía dưới cho thiết bị hỗ trợ.

## Giới hạn

- Không có backend, không kết nối dữ liệu Figma sau khi mở trang. Sản phẩm, bản đồ, phản hồi vẫn nằm trong bộ nhớ và mất khi tải lại; riêng tài khoản/hồ sơ/mật khẩu đã hash được lưu localStorage.
- Xác thực chỉ ở phía trình duyệt; người có quyền DevTools có thể sửa dữ liệu và role. Không dùng cho production hay dùng mật khẩu thật. Tài khoản chủ và OTP mặc định được công khai cho bản demo.
- Quét mã chưa dùng camera: nhập `893` để mở sản phẩm mẫu.
- Giọng nói dùng Web Speech API nếu trình duyệt hỗ trợ và người dùng cấp quyền micro; dịch vụ xử lý giọng nói do trình duyệt quyết định.
- Bản đồ là minh họa theo thiết kế, không tính đường đi thực tế; các bước và khoảng cách không dùng để dẫn đường ngoài đời.
- Không có dữ liệu quản lý khách hàng. Nút tương ứng giải thích trạng thái này thay vì hiển thị dữ liệu giả như dữ liệu thật.
- Font Inter tải từ Google Fonts; nếu offline sẽ dùng Arial/sans-serif.

## Kiểm tra

Sau khi tách component, đã chạy lại Chrome headless: **109 kiểm tra đạt**, gồm 13 kiểm tra tương tác cũ, 48 kiểm tra hiển thị (16 màn hình × 320/390/768 px), kiểm tra chuyển hướng và URL, mở trực tiếp 21 trang HTML, kiểm tra cấu trúc nạp script. Không ghi nhận lỗi JavaScript trong lần chạy. Kiểm tra filesystem cũng xác nhận `components/` chỉ chứa HTML fragment, không chứa script hay document skeleton. Chi tiết: `verification/checks.json`.
Kiểm tra tài khoản: `check-auth.mjs` chạy 22 trường hợp đăng ký, đăng nhập, khôi phục OTP, đổi mật khẩu và tách biệt tài khoản; kết quả ở `verification/auth-checks.json`. Script dùng kho local tạm và khôi phục tài khoản ban đầu khi kết thúc.

# ux-suggest
