"use client";

import { m } from "framer-motion";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useClickAway } from "@/hooks/dom/useClickAway";
import { useFocusTrap } from "@/hooks/dom/useFocusTrap";
import { useBottomSheetDrag } from "@/hooks/dom/useBottomSheetDrag";
import { useMediaQuery } from "@/hooks/dom/useMediaQuery";
import { cn } from "@/lib/utils";
import {
  TRANSITION_FAST,
  TRANSITION_SLOW,
  popVariants,
} from "@/constants/motion";

/*
 * 여러 ModalLayout이 스택으로 동시에 떠 있을 때(ModalManager) esc 한 번에
 * 전부 닫히지 않도록, 현재 마운트된 인스턴스 중 stackIndex가 가장 큰(맨 위)
 * 것만 esc에 반응하도록 공유 레지스트리로 추적합니다.
 */
const mountedStackIndexes: number[] = [];

/*
 * 배경을 깐 모달이 떠 있는 동안 뒤 페이지가 스크롤되지 않게 막는다. 페이지는 문서가 스크롤하므로
 * (base.css) 막지 않으면 모달 위에서 휠을 굴릴 때 뒤 목록이 움직인다. 모달이 겹칠 수 있어 센다.
 * html 에 scrollbar-gutter:stable 이 있어 스크롤바가 사라져도 화면이 옆으로 흔들리지 않는다.
 */
let documentScrollLockCount = 0;
const lockDocumentScroll = () => {
  if (documentScrollLockCount === 0) {
    document.documentElement.style.overflow = "hidden";
  }
  documentScrollLockCount += 1;

  return () => {
    documentScrollLockCount -= 1;
    if (documentScrollLockCount === 0) {
      document.documentElement.style.overflow = "";
    }
  };
};

/**
 * ModalManager·DialogManager가 자기가 그리는 레이어의 층 번호를 내려준다.
 *
 * 모달마다 stackIndex prop을 ModalLayout까지 손으로 넘기게 두면, 빠뜨린 모달은 전부
 * 0층이 된다. 그러면 위 모달의 오버레이(z 100)가 아래 모달 본문(z 101)을 덮지 못해
 * 뒤에 있는 모달이 그대로 눌리고, esc 한 번에 겹친 모달이 전부 닫힌다.
 */
export const ModalStackContext = createContext<number | null>(null);

interface ModalProps {
  children: React.ReactNode;
  onClose: () => void;
  className?: string;
  triggerRef?: React.RefObject<HTMLElement | null>;
  hasBackground?: boolean;
  /** 좁은 화면에서도 바텀시트가 되지 않고 가운데에 뜬다. 답을 골라야 하는 짧은 확인 창에 쓴다. */
  isAlwaysCentered?: boolean;
  stackIndex?: number;
}

/** 클라이언트 렌더링 여부 확인 */
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

/** 모달 오버레이 페이드 애니메이션 */
const modalOverlayMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

/** 모달 본문 등장 애니메이션 */
const modalContentMotion = popVariants;

const modalTransition = TRANSITION_FAST;

/** 좁은 화면의 바텀시트. 아래에서 올라오고 아래로 내려간다. */
const sheetMotion = {
  initial: { y: "100%" },
  animate: { y: 0 },
  exit: { y: "100%" },
};

/** tailwind 의 max-sm 과 같은 경계 */
const SHEET_MEDIA_QUERY = "(max-width: 639.98px)";

export const ModalLayout = ({
  children,
  onClose,
  className,
  triggerRef,
  hasBackground = false,
  isAlwaysCentered = false,
  stackIndex: stackIndexProp,
}: ModalProps) => {
  const contextStackIndex = useContext(ModalStackContext);
  // 층 번호는 화면 전체를 가리는 레이어에만 준다. 모달 안의 팝오버는 그 모달의
  // 쌓임 맥락 안에서 그려지므로, 같은 층 번호를 받으면 esc에 모달과 함께 닫혀 버린다.
  const stackIndex =
    stackIndexProp ?? (hasBackground ? (contextStackIndex ?? 0) : 0);
  const modalRef = useRef<HTMLDivElement>(null);
  const sheetHandleRef = useRef<HTMLDivElement>(null);
  const isNarrow = useMediaQuery(SHEET_MEDIA_QUERY);
  // 배경 없는 팝오버는 좁은 화면에서도 여는 버튼 옆에 뜬다.
  const isSheet = hasBackground && !isAlwaysCentered && isNarrow;
  const overlayZIndex = 100 + stackIndex * 2;
  const modalZIndex = overlayZIndex + 1;

  // SSR 환경에서는 portal 대상이 없으므로 클라이언트에서만 렌더링
  const isClient = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const handleClose = triggerRef && !hasBackground ? onClose : () => {};

  /*
   * 배경 모달과 팝오버의 기준 위치가 달라 위치 클래스를 분리한다.
   *
   * 배경 모달에는 화면 밖으로 넘치지 않게 하는 계약을 함께 건다. 이게 없어서
   * 모달이 화면보다 크면 위아래가 잘려 나가고, 잘린 부분에 확인 버튼이 있으면
   * 그 모달은 아예 쓸 수 없었다. 모달이 떠 있는 동안은 뒤 페이지 스크롤도 막으므로
   * 페이지를 스크롤해 도달할 수도 없다. 세로 중앙 정렬(top-1/2 + -translate-y-1/2)
   * 이라 넘침이 위아래로 반씩 갈리는 것도 한몫했다.
   *
   * 호출부가 자기 max-w/max-h 를 주면 cn(tailwind-merge)이 그쪽을 살린다.
   * 고정 h-[...] 를 준 모달도 max-height 가 상한으로 작동해 함께 해결된다.
   * dvh 를 쓰는 이유는 모바일 주소창이 접혔다 펴질 때 vh 가 따라오지 않아서다.
   * 모바일 폭(sm 미만)에서는 확인 창(isAlwaysCentered)을 빼면 가운데에 뜨는 대신 아래에 붙는 바텀시트가 된다(아래 max-sm:*).
   */
  const modalPositionClass = hasBackground
    ? cn(
        "fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-h-[90dvh] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain",
        // 모바일 폭에서는 아래에 붙여 폭을 다 쓰고 높이는 내용만큼만 쓴다. 위를 남겨 두어야 손가락으로 올려 펼칠 수 있다.
        // 호출부가 준 위치·w-/max-* 보다 뒤에 와서 이기도록 변형 접두사를 쓴다. 높이를 정한 모달은 max-h 안에서 따른다.
        !isAlwaysCentered &&
          "max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:translate-x-0 max-sm:translate-y-0 max-sm:w-full max-sm:max-w-none max-sm:max-h-[85dvh] max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0",
      )
    : "absolute right-0 top-full translate-y-2.5";

  useClickAway(modalRef, handleClose, triggerRef);

  // 배경을 깐 모달만 화면 전체를 가린다. 그때는 Tab 이 뒤 콘텐츠로 새면 안 되고,
  // 닫힌 뒤에는 열었던 자리로 포커스가 돌아가야 한다.
  // Esc 는 배경 없는 팝오버까지 포함해 아래 효과가 담당하므로 여기서는 넘기지 않는다.
  useFocusTrap({
    containerRef: modalRef,
    enabled: isClient && hasBackground,
  });

  useBottomSheetDrag({
    sheetRef: modalRef,
    handleRef: sheetHandleRef,
    enabled: isClient && isSheet,
    onClose,
  });

  useEffect(() => {
    if (!hasBackground) return;
    return lockDocumentScroll();
  }, [hasBackground]);

  // esc를 누르면 현재 스택에서 가장 위에 있는 모달만 닫습니다.
  useEffect(() => {
    mountedStackIndexes.push(stackIndex);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (stackIndex !== Math.max(...mountedStackIndexes)) return;

      event.stopPropagation();
      onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      mountedStackIndexes.splice(mountedStackIndexes.indexOf(stackIndex), 1);
    };
  }, [onClose, stackIndex]);

  const modalContent = (
    <>
      {hasBackground && (
        <m.div
          {...modalOverlayMotion}
          transition={modalTransition}
          className="fixed inset-0 bg-scrim/50 z-100"
          style={{ zIndex: overlayZIndex }}
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          onMouseDown={(event) => event.stopPropagation()}
          aria-hidden="true"
        />
      )}

      <m.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        {...(isSheet ? sheetMotion : modalContentMotion)}
        transition={isSheet ? TRANSITION_SLOW : modalTransition}
        style={{ zIndex: modalZIndex }}
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        className={cn(
          "z-101 rounded-xl bg-dark",
          // 배경 있는 모달은 테두리로 경계를 준다. 팝오버는 그림자만으로 충분해 겹치지 않게 뺀다.
          hasBackground
            ? "border border-main shadow-card-heavy"
            : "shadow-popover",
          !hasBackground && "px-2 py-3",
          modalPositionClass,
          className,
        )}
      >
        {isSheet && (
          // 높이 0 인 sticky 라 안의 배치를 밀지 않고, 시트를 스크롤해도 맨 위에 남는다.
          <div
            aria-hidden="true"
            className="sticky top-0 z-20 h-0 w-full shrink-0 self-stretch bg-inherit"
          >
            <div
              ref={sheetHandleRef}
              data-sheet-handle=""
              className="absolute inset-x-0 top-[calc(-1*var(--sheet-padding-top,0px))] flex h-5 cursor-grab touch-none items-center justify-center bg-inherit active:cursor-grabbing"
            >
              <span className="h-1 w-10 rounded-full bg-font-disabled/60" />
            </div>
          </div>
        )}
        {children}
      </m.div>
    </>
  );

  if (!isClient) return null;

  if (hasBackground) return createPortal(modalContent, document.body);
  return modalContent;
};
