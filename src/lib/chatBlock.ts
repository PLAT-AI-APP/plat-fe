import type { ChatBlockedReason } from "@/type/room";

const KNOWN_REASONS: readonly ChatBlockedReason[] = [
  "CLOSED",
  "MODERATED",
  "REVIEW_PENDING",
];

/**
 * 대화가 막힌 방이 막힌 이유. 열린 방이면 null 이다.
 * 서버는 삭제뿐 아니라 검수 대기·운영 제한도 닫힌 방으로 주므로 닫힘 여부만으로 삭제라고 안내하지 않는다.
 * 이유를 주지 않는 이전 서버의 닫힌 방은 지워진 캐릭터다.
 */
export const resolveChatBlockedReason = (
  isClosed: boolean,
  reason?: ChatBlockedReason | null,
): ChatBlockedReason | null => {
  if (!isClosed) return null;

  return reason && KNOWN_REASONS.includes(reason) ? reason : "CLOSED";
};
