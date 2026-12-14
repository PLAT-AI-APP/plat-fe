"use client";

import { useCallback, useEffect, useRef } from "react";
import { useDialogStore } from "@/store/useDialogStore";
import { useFetchUniverseReview } from "@/api/review/getContentReview";

interface ChatStartParams {
  universeId: string;
  /** 내가 만든 세계관인지. 검수 상태는 만든 사람만 조회할 수 있다. */
  isOwner: boolean;
  onAllowed: () => void;
}

/** "대화하기"를 눌렀을 때 검수 중인 내 세계관이면 시작 창 대신 안내 창을 띄운다. */
export const useChatStartReviewGuard = () => {
  const fetchUniverseReview = useFetchUniverseReview();
  const openDialog = useDialogStore((state) => state.openDialog);
  const isCheckingRef = useRef(false);
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return useCallback(
    async ({ universeId, isOwner, onAllowed }: ChatStartParams) => {
      if (!isOwner) {
        onAllowed();
        return;
      }

      // 확인하는 동안 다시 눌러도 창이 겹쳐 열리지 않게 한다.
      if (isCheckingRef.current) return;
      isCheckingRef.current = true;

      let isPending = false;
      try {
        const review = await fetchUniverseReview(universeId);
        isPending = review.reviewStatus === "PENDING";
      } catch {
        // 확인에 실패했다고 막지는 않는다. 검수 중이면 방을 만들 때 서버가 거절한다.
      } finally {
        isCheckingRef.current = false;
      }

      // 확인하는 사이 화면을 벗어났으면 다른 화면에 창을 띄우지 않는다.
      if (!isMountedRef.current) return;

      if (isPending) {
        openDialog("CHAT_ROOM_REVIEW_PENDING", {});
        return;
      }

      onAllowed();
    },
    [fetchUniverseReview, openDialog],
  );
};
