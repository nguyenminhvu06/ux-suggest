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
- `page/bando.html?product=vina` — Bản đồ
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

## Giới hạn

- Không có backend, không kết nối dữ liệu Figma sau khi mở trang. Các thay đổi chỉ nằm trong bộ nhớ của tab và mất khi tải lại.
- Đăng nhập/đăng ký không xác thực tài khoản; không nhập mật khẩu thật. OTP demo: `123456`. Không gửi SMS.
- Quét mã chưa dùng camera: nhập `893` để mở sản phẩm mẫu.
- Giọng nói dùng Web Speech API nếu trình duyệt hỗ trợ và người dùng cấp quyền micro; dịch vụ xử lý giọng nói do trình duyệt quyết định.
- Bản đồ là minh họa theo thiết kế, không tính đường đi thực tế; các bước và khoảng cách không dùng để dẫn đường ngoài đời.
- Không có dữ liệu quản lý khách hàng. Nút tương ứng giải thích trạng thái này thay vì hiển thị dữ liệu giả như dữ liệu thật.
- Font Inter tải từ Google Fonts; nếu offline sẽ dùng Arial/sans-serif.

## Kiểm tra

Sau khi tách component, đã chạy lại Chrome headless: **85 kiểm tra đạt**, gồm 13 kiểm tra tương tác cũ, 48 kiểm tra hiển thị (16 màn hình × 320/390/768 px), kiểm tra chuyển hướng và URL, mở trực tiếp 21 trang HTML, kiểm tra cấu trúc nạp script. Không ghi nhận lỗi JavaScript trong lần chạy. Kiểm tra filesystem cũng xác nhận `components/` chỉ chứa HTML fragment, không chứa script hay document skeleton. Chi tiết: `verification/checks.json`.
# ux-suggest
