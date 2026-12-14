import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** 바닥에서 이만큼 안이면 바닥을 보고 있는 것으로 친다. */
const BOTTOM_THRESHOLD_PX = 48;

interface UseStickToBottomParams {
  scrollContainer: HTMLElement | null;
  /** 목록의 전체 높이. 바뀐 높이가 화면에 반영된 뒤 바닥에 다시 맞춘다. */
  contentHeight: number;
  /** 답을 받는 중. 이 동안은 위로 올려도 바닥으로 되돌린다. */
  isForced: boolean;
}

/**
 * 채팅 목록을 바닥에 붙여 둡니다.
 *
 * 가상 목록의 자동 따라가기는 높이가 화면에 반영되기 전에 스크롤을 옮겨 마지막 변화를 놓치고, 임시 말풍선이 서버
 * 메시지로 바뀔 때(키가 바뀜)는 따라가지 않아 아래가 조금 남았습니다. 그래서 높이가 반영된 뒤 직접 맞춥니다.
 * 답을 받는 중이 아닐 때 위로 올리면 풀리고, 바닥까지 내려오면 다시 붙습니다.
 */
export const useStickToBottom = ({
  scrollContainer,
  contentHeight,
  isForced,
}: UseStickToBottomParams) => {
  const isPinnedRef = useRef(true);
  const isForcedRef = useRef(isForced);

  const scrollIfPinned = useCallback(() => {
    if (!scrollContainer) return;
    if (!isPinnedRef.current && !isForcedRef.current) return;

    scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior: "instant" });
  }, [scrollContainer]);

  /** 위로 올려 둔 상태에서도 다시 바닥에 붙인다(내가 말을 보냈을 때). */
  const pinToBottom = useCallback(() => {
    isPinnedRef.current = true;
  }, []);

  useEffect(() => {
    if (!scrollContainer) return;

    let previousTop = scrollContainer.scrollTop;
    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
      const isNearBottom =
        scrollHeight - scrollTop - clientHeight <= BOTTOM_THRESHOLD_PX;

      // 내용이 늘어난 것만으로는 풀지 않는다. 실제로 위로 올라갔을 때만 푼다.
      if (isNearBottom) isPinnedRef.current = true;
      else if (scrollTop < previousTop) isPinnedRef.current = false;
      previousTop = scrollTop;
    };

    scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
    // 입력창이 커지거나 모바일 키보드가 올라와 목록 창이 줄어도 마지막 말이 가려지지 않게 한다.
    const resizeObserver = new ResizeObserver(scrollIfPinned);
    resizeObserver.observe(scrollContainer);

    return () => {
      scrollContainer.removeEventListener("scroll", handleScroll);
      resizeObserver.disconnect();
    };
  }, [scrollContainer, scrollIfPinned]);

  useLayoutEffect(() => {
    isForcedRef.current = isForced;
    scrollIfPinned();
  }, [contentHeight, isForced, scrollIfPinned]);

  return { pinToBottom };
};
