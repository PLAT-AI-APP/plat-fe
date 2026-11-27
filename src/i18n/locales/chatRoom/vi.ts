import type ko from "./ko";

const vi: typeof ko = {
  chatRoom: {
    closedNotice:
      "Nhân vật đã bị xóa nên bạn không thể trò chuyện tiếp. Bạn vẫn xem được cuộc trò chuyện trước đó.",
    reviewPendingNotice: "Nhân vật đang được kiểm duyệt nên hiện chưa thể trò chuyện. Sau khi được duyệt, bạn có thể trò chuyện tiếp.",
    moderatedNotice: "Nhân vật bị hạn chế hoặc không được duyệt nên hiện chưa thể trò chuyện. Bạn vẫn xem được cuộc trò chuyện trước đó.",
    handoverPendingLabel: "Đang kiểm duyệt",
    handoverPendingNotice: "Bạn vẫn có thể tiếp tục trò chuyện",
    generatedNotice: "Cuộc trò chuyện do AI tạo ra và có thể không đúng với người thật hoặc sự thật.",
    sidebar: {
      title: "Cài đặt phòng chat",
      back: "Quay lại",
      openSettings: "Mở cài đặt phòng chat",
      close: "Đóng cài đặt phòng chat",
      backToSettings: "Quay lại cài đặt phòng chat",
      ownedNotes: "Note sở hữu",
      userSettings: "Cài đặt người dùng",
      memoryLog: "Nhật ký trí nhớ",
      chatSettings: "Cài đặt môi trường chat",
      memory: "Cuộc trò chuyện đã qua",
      pastConversations: "Cuộc trò chuyện đã qua",
      memoryDescription:
        "Cuộc trò chuyện được tự động tóm tắt để nhân vật có thể ghi nhớ lâu hơn.",
      memoryPlaceholder:
        "Hãy viết những điều bạn muốn nhân vật ghi nhớ từ các cuộc trò chuyện trước đây",
      memorySaveButton: "Lưu",
      memorySavedToast: "Đã lưu trí nhớ dài hạn",
      memoryTurn: "Lượt {turn}",
      memoryTurnRange: "Lượt {start}–{end}",
      editMemory: "Sửa trí nhớ dài hạn",
      memoryCancelButton: "Hủy",
      memoryEmpty: "Chưa có cuộc trò chuyện nào được ghi nhớ",
      persona: "Persona",
      userNote: "Ghi chú người dùng",
      assetGallery: "Thư viện asset",
      assetGalleryEmpty: "Chưa có asset nào",
      assetTotal: "Tổng  {count}",
      suggestedReply: "Trả lời gợi ý",
      novelView: "Xem dạng tiểu thuyết",
      assetView: "Hiển thị asset",
      assetLocked: "Tài nguyên đang khóa",
      backToAssetGallery: "Quay lại thư viện tài nguyên",
      responseFormat: "Kiểu trả lời",
      responseFormatNotice: "Note được trừ theo lượng thực tế sử dụng. Số hiển thị là ước tính cho một lượt trò chuyện thông thường.",
      responseLength: "Độ dài câu trả lời",
      responseLengthShort: "Ngắn",
      responseLengthMedium: "Vừa",
      responseLengthLong: "Dài",
      responseLengthNotice: "Câu trả lời càng dài, chi phí có thể càng tăng",
      restartChat: "Bắt đầu lại cuộc trò chuyện",
      leaveChat: "Rời phòng chat",
    },
  },
};

export default vi;
