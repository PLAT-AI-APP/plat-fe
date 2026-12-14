import { findCompleteBlockEnds } from "./platParse";

/** 블록 사이 간격. 첫 시나리오(scenes.css 의 scenario-intro)와 같다. */
const BLOCK_INTERVAL_MS = 450;
/** 블록 하나가 나타나는 시간. scenes.css 의 scenario-line 과 맞춘다. */
const BLOCK_ANIMATION_MS = 600;
/** 밀린 블록 × 간격이 이 시간을 넘으면 간격을 줄인다. 블록이 한꺼번에 몰려 와도 오래 끌지 않게 한다. */
const MAX_LAG_MS = 2000;

/**
 * 스트림으로 받는 응답을 블록 단위로 차례로 내보내는 도우미.
 *
 * 덜 온 블록은 내보내지 않고, 다 온 블록만 간격을 두고 하나씩 붙인다. 화면은 새로 붙은 블록만 나타나는
 * 연출을 한다. onReveal 의 두 번째 값은 받은 답을 모두 내보냈는지다.
 */
export const createBlockReveal = (
  onReveal: (text: string, isComplete: boolean) => void,
) => {
  let target = "";
  let shownLength = 0;
  let lastRevealAt = -Infinity;
  let isFinished = false;
  let isCompleteReported = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let resolveDrained: (() => void) | null = null;

  const clearTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const settle = () => {
    clearTimer();
    resolveDrained?.();
    resolveDrained = null;
  };

  /** 지금 내보낼 수 있는 블록들의 끝 위치 */
  const pendingEnds = () => {
    const ends = findCompleteBlockEnds(target).filter(
      (end) => target.slice(shownLength, end).trim() !== "",
    );
    if (!isFinished) return ends;

    // 응답이 끝났으면 남은 글이 마지막 블록이다. 공백만 남았으면 앞 블록에 붙인다.
    const lastEnd = ends.at(-1) ?? shownLength;
    if (target.slice(lastEnd).trim() !== "") ends.push(target.length);
    else if (ends.length > 0) ends[ends.length - 1] = target.length;
    return ends;
  };

  const reveal = (length: number) => {
    const isComplete = isFinished && length >= target.length;
    shownLength = length;
    isCompleteReported = isComplete;
    onReveal(target.slice(0, length), isComplete);
  };

  const run = () => {
    if (timer !== null) return;

    const backlog = pendingEnds().length;
    if (backlog === 0) {
      if (!isFinished) return;

      if (!isCompleteReported) reveal(target.length);
      // 마지막 블록이 다 나타난 뒤에 끝났다고 알린다.
      const remaining = lastRevealAt + BLOCK_ANIMATION_MS - performance.now();
      if (remaining > 0) timer = setTimeout(settle, remaining);
      else settle();
      return;
    }

    const interval = Math.min(BLOCK_INTERVAL_MS, MAX_LAG_MS / backlog);
    timer = setTimeout(
      () => {
        timer = null;
        const [end] = pendingEnds();
        if (end !== undefined) {
          lastRevealAt = performance.now();
          reveal(end);
        }
        run();
      },
      Math.max(0, lastRevealAt + interval - performance.now()),
    );
  };

  return {
    push(token: string) {
      target += token;
      run();
    },

    /** 받을 글자가 끝났음을 알리고, 마지막 블록이 다 나타날 때까지 기다린다. */
    finish() {
      isFinished = true;

      // 안 보이는 탭에서는 연출할 이유가 없고 타이머도 느려지므로 남은 글을 바로 내보낸다.
      if (typeof document !== "undefined" && document.hidden) {
        clearTimer();
        reveal(target.length);
        return Promise.resolve();
      }

      return new Promise<void>((resolve) => {
        resolveDrained = resolve;
        run();
      });
    },

    cancel() {
      settle();
    },
  };
};
