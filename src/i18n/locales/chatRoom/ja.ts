import type ko from "./ko";

const ja: typeof ko = {
  chatRoom: {
    closedNotice:
      "キャラクターが削除されたため、これ以上会話できません。これまでの会話は引き続き見られます。",
    reviewPendingNotice: "キャラクターが審査中のため、今は会話できません。承認されると会話を続けられます。",
    moderatedNotice: "利用制限または審査の差し戻しにより、今は会話できません。これまでの会話は引き続き見られます。",
    handoverPendingLabel: "運営審査中",
    handoverPendingNotice: "会話はそのまま続けられます",
    generatedNotice: "AIが生成した会話です。実在の人物や事実と異なる場合があります。",
    sidebar: {
      title: "チャットルーム設定",
      back: "戻る",
      openSettings: "チャットルーム設定を開く",
      close: "チャットルーム設定を閉じる",
      backToSettings: "チャットルーム設定に戻る",
      ownedNotes: "保有ノート",
      userSettings: "ユーザー設定",
      memoryLog: "メモリーログ",
      chatSettings: "チャット環境設定",
      memory: "過去の会話",
      pastConversations: "過去の会話",
      memoryDescription:
        "会話を自動で要約し、キャラクターがより長く記憶できます。",
      memoryPlaceholder:
        "これまでの会話の中で覚えておいてほしい内容を書いてください",
      memorySaveButton: "保存",
      memorySavedToast: "長期記憶が保存されました",
      memoryTurn: "ターン {turn}",
      memoryTurnRange: "ターン {start}〜{end}",
      editMemory: "長期記憶を編集",
      memoryCancelButton: "キャンセル",
      memoryEmpty: "まだ記憶した会話がありません",
      persona: "ペルソナ",
      userNote: "ユーザーノート",
      assetGallery: "アセットギャラリー",
      assetGalleryEmpty: "まだアセットがありません",
      assetTotal: "合計  {count}件",
      suggestedReply: "おすすめ返信",
      novelView: "小説で見る",
      assetView: "アセット表示",
      assetLocked: "ロックされたアセット",
      backToAssetGallery: "アセットギャラリーに戻る",
      responseFormat: "返信スタイル",
      responseFormatNotice: "ノートは実際に使った分だけ消費されます。表示は一般的な長さの会話の目安で、実際とは少し異なる場合があります。",
      responseLength: "返信の長さ",
      responseLengthShort: "短め",
      responseLengthMedium: "標準",
      responseLengthLong: "長め",
      responseLengthNotice: "返信が長いほど費用が増えることがあります",
      restartChat: "会話を新しく始める",
      leaveChat: "チャットルームを退出",
    },
  },
};

export default ja;
