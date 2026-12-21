Feature: Quản lý giao dịch thủ công
  Là người dùng Sổ Thu Chi
  Tôi muốn thêm, sửa, xóa và xuất danh sách giao dịch
  Để kiểm soát đầy đủ lịch sử thu chi của mình

  @UC-05
  Scenario: Thêm giao dịch mới thủ công và đồng bộ toàn bộ bảng điều khiển
    Given người dùng đang ở trang tổng quan
    When người dùng bấm nút "+ Giao dịch" trên thanh tiêu đề
    And điền số tiền, nội dung, danh mục rồi gửi biểu mẫu
    Then hộp thoại đóng lại và hiển thị thông báo Toast thành công
    And giao dịch mới xuất hiện trong bảng lịch sử
    And thẻ KPI Số dư thực và Tổng chi tiêu cập nhật theo giao dịch mới
    And biểu đồ danh mục cập nhật thêm danh mục vừa chi tiêu

  @UC-06
  Scenario: Kiểm tra dữ liệu nhập khi thêm giao dịch không hợp lệ
    Given hộp thoại thêm giao dịch đang mở
    When người dùng gửi biểu mẫu với nội dung trống và số tiền bằng 0
    Then biểu mẫu hiển thị lỗi inline dưới trường số tiền và nội dung
    And hộp thoại không bị đóng

  @UC-07
  Scenario: Chỉnh sửa giao dịch hiện có
    Given người dùng đang xem bảng lịch sử có giao dịch "Ăn sáng phở"
    When người dùng mở nút Sửa của giao dịch đó, cập nhật nội dung, số tiền và danh mục rồi lưu
    Then bảng hiển thị nội dung và danh mục mới
    And thẻ KPI được đồng bộ lại theo giá trị mới

  @UC-08
  Scenario: Xóa một giao dịch qua hộp thoại xác nhận
    Given người dùng đang xem bảng lịch sử có giao dịch "Đổ xăng"
    When người dùng bấm nút Xóa của giao dịch đó
    Then hộp thoại xác nhận xuất hiện
    And nếu người dùng chọn Hủy thì giao dịch vẫn còn
    And nếu người dùng chọn Xóa thì giao dịch biến mất và KPI được cập nhật

  @UC-09
  Scenario: Chọn nhiều giao dịch và xóa hàng loạt
    Given người dùng đang xem bảng lịch sử có nhiều giao dịch
    When người dùng chọn hai giao dịch và bấm "Xóa đã chọn" rồi xác nhận
    Then hai giao dịch biến mất khỏi bảng
    And thẻ KPI Tổng chi tiêu và Số dư thực được cập nhật tương ứng

  @UC-10
  Scenario: Xuất danh sách giao dịch ra file CSV
    Given người dùng đang xem bảng lịch sử có dữ liệu
    When người dùng bấm nút "Xuất CSV"
    Then trình duyệt tải xuống một file có đuôi .csv
    And nội dung file có BOM UTF-8, đúng dòng tiêu đề và chứa dữ liệu tiếng Việt
