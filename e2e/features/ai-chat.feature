Feature: Trợ lý AI nhập giao dịch bằng ngôn ngữ tự nhiên
  Là người dùng Sổ Thu Chi
  Tôi muốn ghi chép giao dịch nhanh bằng cách nhắn tin cho trợ lý AI
  Để tiết kiệm thời gian nhập liệu thủ công

  @UC-15
  Scenario: Gửi giao dịch bằng chip gợi ý nhanh
    Given khung Trợ lý AI đang ở trạng thái chào ban đầu
    When người dùng bấm chip gợi ý "Ăn sáng 35k"
    Then trợ lý phản hồi xác nhận đã thêm giao dịch
    And bảng lịch sử xuất hiện giao dịch mới
    And các thẻ KPI được cập nhật

  @UC-16
  Scenario: Gửi câu lệnh ngôn ngữ tự nhiên từ ô nhập chat
    Given người dùng đang ở trang tổng quan
    When người dùng nhập "Ăn tối 90k" vào ô chat và gửi
    Then trợ lý phản hồi và tạo giao dịch mới trong bảng
    And biểu đồ danh mục và KPI được đồng bộ lại

  @UC-17
  Scenario: Hiển thị lỗi thân thiện khi AI gặp sự cố
    Given người dùng đang ở trang tổng quan
    When người dùng gửi tin nhắn khiến API trợ lý trả về lỗi
    Then khung chat hiển thị thông báo lỗi thân thiện
    And hệ thống hiển thị Toast báo lỗi cho người dùng
    And bảng giao dịch không thay đổi

  @UC-18
  Scenario: Xóa lịch sử hội thoại AI
    Given người dùng đã trò chuyện với trợ lý AI ít nhất một lần
    When người dùng bấm nút "Xóa hội thoại"
    Then lịch sử tin nhắn được xóa hết
    And khung chat trở về trạng thái chào ban đầu với các chip gợi ý
