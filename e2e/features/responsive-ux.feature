Feature: Trải nghiệm responsive, phím tắt và trạng thái rỗng
  Là người dùng Sổ Thu Chi
  Tôi muốn sử dụng ứng dụng mượt mà trên mobile, bàn phím và khi chưa có dữ liệu
  Để mọi thao tác đều dễ dàng và rõ ràng

  @mobile @UC-19
  Scenario: Hiển thị dạng thẻ và thao tác Sửa/Xóa trên mobile
    Given người dùng mở ứng dụng trên màn hình mobile 390x844
    When trang tổng quan tải xong
    Then danh sách giao dịch hiển thị dạng thẻ thay vì bảng
    And mỗi thẻ có nút Sửa và Xóa hoạt động trực tiếp
    And người dùng có thể sửa hoặc xóa giao dịch ngay từ thẻ

  @UC-20
  Scenario: Sử dụng phím tắt bàn phím để tìm kiếm và thêm giao dịch
    Given người dùng đang ở trang tổng quan và không có hộp thoại nào mở
    When người dùng nhấn phím "/"
    Then ô tìm kiếm được focus
    And khi người dùng nhấn phím "n" thì hộp thoại thêm giao dịch mở ra
    And khi nhấn "Esc" thì hộp thoại đóng lại

  @UC-21
  Scenario: Hiển thị trạng thái rỗng phù hợp
    Given người dùng mở ứng dụng khi chưa có giao dịch nào
    Then bảng hiển thị thông báo "Chưa có giao dịch nào" kèm nút thêm giao dịch đầu tiên
    And khi có dữ liệu nhưng bộ lọc không khớp giao dịch nào thì hiển thị thông báo không tìm thấy kèm nút "Xóa bộ lọc"
