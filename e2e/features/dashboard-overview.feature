Feature: Tổng quan bảng điều khiển tài chính
  Là người dùng quản lý chi tiêu cá nhân
  Tôi muốn nhìn thấy các chỉ số tài chính và biểu đồ phân tích ngay khi mở ứng dụng
  Để nắm nhanh tình hình thu chi của mình

  @UC-01
  Scenario: Hiển thị đúng 4 thẻ KPI từ dữ liệu ban đầu
    Given người dùng mở ứng dụng Sổ Thu Chi với dữ liệu giao dịch mẫu
    When trang tổng quan tải xong
    Then khu vực KPI hiển thị đủ 4 thẻ: Số dư thực, Tổng thu nhập, Tổng chi tiêu và Tỷ lệ tiết kiệm
    And các con số khớp với tổng thu, tổng chi và tỷ lệ tiết kiệm tính từ dữ liệu mẫu

  @UC-02
  Scenario: Chuyển đổi tab biểu đồ và xem Top danh mục chi tiêu
    Given người dùng đang ở trang tổng quan có dữ liệu giao dịch
    When người dùng chọn tab "Danh mục" trong phần Phân tích tài chính
    Then biểu đồ danh mục hiển thị kèm danh sách Top danh mục chi tiêu có thanh tỷ lệ phần trăm
    And khi chuyển lại tab "Tổng quan" thì biểu đồ tổng quan được hiển thị

  @UC-03
  Scenario: Chuyển đổi Dark Mode và giữ trạng thái sau khi tải lại trang
    Given người dùng đang dùng giao diện sáng
    When người dùng bấm nút chuyển chế độ tối
    Then giao diện chuyển sang Dark Mode và lựa chọn được lưu vào trình duyệt
    And khi tải lại trang, giao diện vẫn giữ ở Dark Mode

  @UC-04
  Scenario: Bật chế độ ẩn số tiền và giữ trạng thái sau khi tải lại trang
    Given người dùng đang xem số tiền bình thường trên bảng điều khiển
    When người dùng bật chế độ ẩn số tiền
    Then toàn bộ số tiền trên thẻ KPI, biểu đồ và bảng giao dịch được che bằng ký tự bảo mật
    And tỷ lệ tiết kiệm phần trăm vẫn được hiển thị
    And khi tải lại trang, trạng thái ẩn số tiền vẫn được giữ nguyên
