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
        "Cứ 20 tin nhắn sẽ được tự động tóm tắt để nhân vật ghi nhớ lâu hơn. Nội dung này vẫn giữ nguyên khi bạn xóa hoặc tạo lại hội thoại, nên hãy tự sửa những gì đã thay đổi.",
      memoryPlaceholder:
        "Hãy viết những điều bạn muốn nhân vật ghi nhớ từ các cuộc trò chuyện trước đây",
      memorySaveButton: "Lưu",
      memorySavedToast: "Đã lưu trí nhớ dài hạn",
      memoryChangedToast:
        "Cuộc trò chuyện vừa được tóm tắt lại. Nội dung mới nhất đã được tải, vui lòng chỉnh sửa lại.",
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
      restartChat: "Bắt đầu lại cuộc trò chuyện",
      leaveChat: "Rời phòng chat",
    },
  },
};

export default vi;
