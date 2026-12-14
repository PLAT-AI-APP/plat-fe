"use client";

import type { ChatRoomReviewPendingDialogProps } from "@/type/dialog";
import Dialog from "./Dialog";

/** 검수 중인 세계관은 작성자도 대화방을 만들 수 없다. 승인되면 다시 시작할 수 있다는 것만 알린다. */
const ChatRoomReviewPendingDialog = ({ onClose }: ChatRoomReviewPendingDialogProps) => (
  <Dialog
    onClose={onClose}
    label="dialog.chatRoomReviewPending.title"
    description="dialog.chatRoomReviewPending.description"
    confirmFn={onClose}
  />
);

export default ChatRoomReviewPendingDialog;
