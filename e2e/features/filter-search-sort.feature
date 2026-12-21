Feature: Lọc, tìm kiếm và sắp xếp giao dịch
  Là người dùng Sổ Thu Chi
  Tôi muốn tìm kiếm, lọc và sắp xếp danh sách giao dịch linh hoạt
  Để nhanh chóng tìm đúng giao dịch cần xem

  @UC-11
  Scenario: Tìm kiếm theo nội dung có debounce
    Given người dùng đang ở trang tổng quan với dữ liệu giao dịch
    When người dùng gõ từ khóa "Đổ xăng" vào ô tìm kiếm
    Then sau thời gian debounce, bảng chỉ hiển thị giao dịch khớp với từ khóa
    And các thẻ KPI được tính lại theo kết quả đã lọc
    And chỉ có một yêu cầu tìm kiếm được gửi sau khi gõ xong

  @UC-12
  Scenario: Lọc theo loại giao dịch và danh mục
    Given người dùng đang ở trang tổng quan với dữ liệu giao dịch
    When người dùng chọn lọc loại "Thu nhập"
    Then bảng chỉ hiển thị giao dịch thu nhập
    And khi chuyển sang lọc loại "Chi tiêu" thì chỉ hiển thị giao dịch chi tiêu
    And khi chọn danh mục "Ăn uống" thì chỉ còn các giao dịch ăn uống

  @UC-13
  Scenario: Lọc theo dòng thời gian và xóa bộ lọc
    Given người dùng đang ở trang tổng quan với dữ liệu giao dịch
    When người dùng chọn "Hôm nay", "Tuần này", "Tháng này" hoặc "Tùy chọn" với khoảng ngày
    Then bảng chỉ hiển thị các giao dịch nằm trong khoảng thời gian đã chọn
    And khi bấm "Xóa bộ lọc" thì danh sách trở về đầy đủ như ban đầu

  @UC-14
  Scenario: Sắp xếp theo số tiền, đổi số dòng mỗi trang và chuyển trang
    Given người dùng đang ở trang tổng quan với dữ liệu giao dịch
    When người dùng chọn sắp xếp "Số tiền giảm dần" rồi "Số tiền tăng dần"
    Then thứ tự giao dịch trên bảng thay đổi tương ứng
    And khi chọn hiển thị 5 dòng mỗi trang thì bảng có phân trang 2 trang
    And người dùng có thể chuyển sang trang sau và quay lại trang trước
