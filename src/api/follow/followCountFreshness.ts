import { useUserStore } from "@/store/useUserStore";

/*
 * 서버가 팔로워·팔로잉 수를 브라우저에 30초 캐시시키고, 그 뒤 30초는 옛 응답을 먼저 내줄 수 있다
 * (max-age=30, stale-while-revalidate=30). 그래서 팔로우 직후 다시 받으면 옛 숫자가 와서 화면의 수를 덮었다.
 * 수를 바꾼 사람들만 그동안 주소를 매번 달리해 새로 받는다(내 프로필 조회와 같은 방법).
 */
const BROWSER_CACHE_MS = 65_000;

const changedAt = new Map<string, number>();

/** 팔로우·언팔로우하면 대상의 팔로워 수와 내 팔로잉 수가 함께 바뀐다. */
export const markFollowCountChanged = (targetUserId: string) => {
  const myUserId = useUserStore.getState().user?.id;
  const now = Date.now();

  changedAt.set(targetUserId, now);
  if (myUserId) changedAt.set(myUserId, now);
};

export const isFollowCountRecentlyChanged = (userId: string) => {
  const time = changedAt.get(userId);
  return time !== undefined && Date.now() - time < BROWSER_CACHE_MS;
};
