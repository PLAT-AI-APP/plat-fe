"use client";

import { useCallback } from "react";
import { fillUserName } from "@/lib/platParse";
import { useUserDisplayName } from "./useUserDisplayName";

/**
 * 캐릭터 설명처럼 "보는 사람"에게 보여 주는 글의 {{user}} 를 내 닉네임으로 바꾼다.
 * 비로그인은 채울 이름이 없어 원문 그대로 둔다(useUserDisplayName 과 같은 규칙).
 */
export const useFillViewerName = () => {
  const userDisplayName = useUserDisplayName();

  return useCallback(
    (text: string) =>
      text && userDisplayName ? fillUserName(text, userDisplayName) : text,
    [userDisplayName],
  );
};
