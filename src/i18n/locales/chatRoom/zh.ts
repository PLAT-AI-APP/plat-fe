import type ko from "./ko";

const zh: typeof ko = {
  chatRoom: {
    closedNotice: "角色已被删除，无法继续聊天。之前的对话仍可查看。",
    reviewPendingNotice: "角色正在审核中，暂时无法聊天。审核通过后即可继续聊天。",
    moderatedNotice: "角色已被限制使用或未通过审核，暂时无法聊天。之前的对话仍可查看。",
    handoverPendingLabel: "运营审核中",
    handoverPendingNotice: "可以继续对话",
    generatedNotice: "对话由 AI 生成，可能与真实人物或事实不符。",
    sidebar: {
      title: "聊天室设置",
      back: "返回",
      openSettings: "打开聊天室设置",
      close: "关闭聊天室设置",
      backToSettings: "返回聊天室设置",
      ownedNotes: "持有笔记",
      userSettings: "用户设置",
      memoryLog: "记忆日志",
      chatSettings: "聊天环境设置",
      memory: "过往对话",
      pastConversations: "过往对话",
      memoryDescription:
        "每20条消息会自动总结一次，让角色记得更久。删除或重新生成对话后内容仍会保留，有变化时请直接修改。",
      memoryPlaceholder: "请写下您希望角色记住的以往对话内容",
      memorySaveButton: "保存",
      memorySavedToast: "长期记忆已保存",
      memoryChangedToast:
        "在此期间对话已重新总结。已加载最新内容，请重新修改。",
      persona: "Persona",
      userNote: "用户笔记",
      assetGallery: "素材图库",
      assetGalleryEmpty: "暂无素材",
      assetTotal: "共  {count}个",
      suggestedReply: "推荐回复",
      novelView: "以小说形式查看",
      assetView: "显示素材",
      assetLocked: "未解锁的素材",
      backToAssetGallery: "返回素材图库",
      restartChat: "重新开始对话",
      leaveChat: "退出聊天室",
    },
  },
};

export default zh;
