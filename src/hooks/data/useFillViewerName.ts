"use client";

import { useCallback } from "react";
import { fillUserName } from "@/lib/platParse";
import { useUserDisplayName } from "./useUserDisplayName";

/**
 * 세계관·캐릭터 글처럼 "보는 사람"에게 보여 주는 글의 {{user}} 를 이름으로 바꾼다.
 * 채팅방처럼 쓰는 이름이 따로 정해진 화면은 overrideName 을 넘기고, 없으면 기본 표시 이름을 쓴다.
 * 비로그인은 채울 이름이 없어 원문 그대로 둔다(useUserDisplayName 과 같은 규칙).
 * 입력·수정 칸의 값에는 쓰지 않는다 — 저장하면 {{user}} 가 이름으로 굳는다.
 */
export const useFillViewerName = (overrideName?: string) => {
  const userDisplayName = useUserDisplayName();
  const name = overrideName || userDisplayName;

  return useCallback(
    (text: string) => (text && name ? fillUserName(text, name) : text),
    [name],
  );
};
