"use client";

import { useEffect, useRef, type RefObject } from "react";

/** 펼쳤을 때 위에 남기는 틈(px). 뒤 화면이 살짝 보여 시트라는 걸 알 수 있다. */
const EXPANDED_TOP_GAP = 12;
/** 이만큼(px 또는 시트 높이의 비율 중 작은 쪽) 내리고 놓으면 닫는다. */
const CLOSE_DISTANCE = 120;
const CLOSE_RATIO = 0.3;
/** 짧게 튕겨도 이 속도(px/ms)를 넘으면 그 방향으로 넘긴다. */
const FLICK_SPEED = 0.5;
/** 튕겨서 닫으려면 적어도 이만큼(px)은 내려가야 한다. 손이 살짝 떨린 것으로 닫히지 않게 한다. */
const FLICK_CLOSE_MIN = 24;
/** 이만큼 올리고 놓으면 펼친다. */
const EXPAND_DISTANCE = 60;
/** 더 갈 곳이 없는 방향으로 끌면 이만큼만 따라온다. */
const RUBBER = 0.15;
/** 본문을 끌 때 이만큼 움직이기 전에는 방향을 정하지 않는다. */
const SLOP = 6;
const SETTLE_MS = 250;
const SETTLE_TRANSITION = `translate ${SETTLE_MS}ms cubic-bezier(0.32,0.72,0,1), height ${SETTLE_MS}ms cubic-bezier(0.32,0.72,0,1)`;

const isScrollable = (element: Element) => {
  if (element.scrollHeight <= element.clientHeight + 1) return false;
  const { overflowY } = getComputedStyle(element);
  return overflowY === "auto" || overflowY === "scroll";
};

/** 펼치면 더 보이는 내용이 있는가. 짧은 확인 창은 펼쳐도 빈자리만 늘어난다. */
const hasHiddenContent = (sheet: HTMLElement) =>
  isScrollable(sheet) ||
  Array.from(sheet.querySelectorAll("*")).some(isScrollable);

/**
 * 본문을 끌기 시작해도 시트를 움직이면 안 되는 자리인가.
 * 스크롤이 맨 위가 아니면 손가락은 스크롤에 쓰이고, touch-action:none(이미지 자르기)·끌어 옮기는 항목·
 * 글 입력칸은 자기가 손가락을 쓴다.
 */
const ownsGesture = (target: Element, sheet: HTMLElement) => {
  for (
    let element: Element | null = target;
    element;
    element = element.parentElement
  ) {
    if (element.scrollTop > 0) return true;
    if (element === sheet) return false;
    if (
      element.matches(
        'textarea, input[type="range"], [data-rfd-drag-handle-draggable-id]',
      ) ||
      getComputedStyle(element).touchAction === "none"
    ) {
      return true;
    }
  }
  return false;
};

interface UseBottomSheetDragOptions {
  sheetRef: RefObject<HTMLElement | null>;
  handleRef: RefObject<HTMLElement | null>;
  /** 시트가 화면에 있고 좁은 화면일 때만 켠다. */
  enabled: boolean;
  onClose: () => void;
}

/**
 * 바텀시트를 손가락으로 올리고 내린다. 손잡이는 언제나, 본문은 맨 위에서 아래로 끌 때만 시트를 움직인다.
 *
 * 위치는 CSS translate 로 옮긴다. 등장·퇴장은 framer 가 transform 으로 하므로 서로 덮어쓰지 않는다.
 * 끄는 동안 렌더가 돌지 않도록 상태 대신 스타일을 직접 바꾼다.
 */
export const useBottomSheetDrag = ({
  sheetRef,
  handleRef,
  enabled,
  onClose,
}: UseBottomSheetDragOptions) => {
  // onClose 를 매 렌더 새로 만드는 모달이 있다. 의존성에 두면 부모가 다시 그려질 때마다 펼친 상태가 풀린다.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const sheet = sheetRef.current;
    const handle = handleRef.current;
    if (!enabled || !sheet || !handle) return;

    // 손잡이는 시트의 안쪽 여백(호출부마다 다르다) 위로 올려, 여백이 얼마든 시트 맨 위에 붙인다.
    sheet.style.setProperty(
      "--sheet-padding-top",
      getComputedStyle(sheet).paddingTop,
    );

    let isExpanded = false;
    /** 펼치기 전 높이. 접을 때 여기로 돌아간다. */
    let collapsedHeight = 0;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let drag: {
      startY: number;
      startHeight: number;
      wasExpanded: boolean;
      canExpand: boolean;
      lastY: number;
      lastTime: number;
      speed: number;
    } | null = null;

    const expandedHeight = () => window.innerHeight - EXPANDED_TOP_GAP;

    const setHeight = (height: number | null) => {
      sheet.style.height = height === null ? "" : `${height}px`;
      sheet.style.maxHeight = height === null ? "" : `${height}px`;
    };

    const start = (y: number, time: number) => {
      if (settleTimer !== null) clearTimeout(settleTimer);
      settleTimer = null;
      const height = sheet.offsetHeight;
      if (!isExpanded) collapsedHeight = height;
      drag = {
        startY: y,
        startHeight: height,
        wasExpanded: isExpanded,
        canExpand: isExpanded || hasHiddenContent(sheet),
        lastY: y,
        lastTime: time,
        speed: 0,
      };
      sheet.style.transition = "none";
    };

    const move = (y: number, time: number) => {
      if (!drag) return;
      const elapsed = time - drag.lastTime;
      if (elapsed > 0) drag.speed = (y - drag.lastY) / elapsed;
      drag.lastY = y;
      drag.lastTime = time;

      // 원하는 높이. 접힌 높이보다 작아지는 만큼은 시트를 아래로 내린다.
      const height = drag.startHeight - (y - drag.startY);
      if (height <= collapsedHeight) {
        if (isExpanded) setHeight(collapsedHeight);
        sheet.style.translate = `0 ${collapsedHeight - height}px`;
        return;
      }

      const max = drag.canExpand ? expandedHeight() : collapsedHeight;
      if (drag.canExpand) {
        setHeight(Math.min(height, max));
        sheet.style.translate = "0 0px";
      } else {
        sheet.style.translate = `0 ${-(height - max) * RUBBER}px`;
      }
    };

    const end = () => {
      if (!drag) return;
      const { startY, lastY, speed, canExpand, wasExpanded } = drag;
      const currentHeight = sheet.offsetHeight;
      const dropped =
        Number.parseFloat(sheet.style.translate.split(" ")[1]) || 0;
      const moved = lastY - startY;
      drag = null;
      sheet.style.transition = SETTLE_TRANSITION;

      // 접힌 자리보다 아래로 충분히 내렸거나 아래로 튕기면 닫는다.
      // 펼친 상태에서 튕긴 것은 먼저 접는다. 접힌 자리를 지나 충분히 내려야 한 번에 닫힌다.
      const shouldClose =
        dropped > Math.min(CLOSE_DISTANCE, collapsedHeight * CLOSE_RATIO) ||
        (!wasExpanded && dropped > FLICK_CLOSE_MIN && speed > FLICK_SPEED);

      if (shouldClose) {
        // 닫지 못하는 창(확인을 눌러야 하는 안내)은 그대로 남으므로 제자리로도 돌려놓는다.
        onCloseRef.current();
        isExpanded = false;
      } else if (canExpand) {
        if (moved < -EXPAND_DISTANCE || speed < -FLICK_SPEED) isExpanded = true;
        else if (moved > EXPAND_DISTANCE || speed > FLICK_SPEED)
          isExpanded = false;
        else
          isExpanded = currentHeight > (collapsedHeight + expandedHeight()) / 2;
      }

      sheet.style.translate = "0 0px";
      if (isExpanded) {
        setHeight(expandedHeight());
      } else if (sheet.style.height) {
        // 내용에 맞춘 높이로는 부드럽게 못 줄여, 접힌 높이까지 줄인 뒤 고정값을 걷는다.
        setHeight(collapsedHeight);
        settleTimer = setTimeout(() => setHeight(null), SETTLE_MS);
      }
    };

    // 손잡이: 터치와 마우스를 함께 받는다.
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      handle.setPointerCapture(event.pointerId);
      start(event.clientY, event.timeStamp);
    };
    const onPointerMove = (event: PointerEvent) =>
      move(event.clientY, event.timeStamp);

    // 본문: 스크롤과 겹치므로, 맨 위에서 아래로 끄는 것이 분명해진 뒤에만 시트가 가져간다.
    let touch: { x: number; y: number; target: Element } | null = null;
    const onTouchStart = (event: TouchEvent) => {
      const target = event.target as Element;
      if (event.touches.length !== 1 || handle.contains(target)) {
        touch = null;
        return;
      }
      const { clientX, clientY } = event.touches[0];
      touch = { x: clientX, y: clientY, target };
    };
    const onTouchMove = (event: TouchEvent) => {
      if (handle.contains(event.target as Node)) return;
      const { clientX, clientY } = event.touches[0];
      if (drag) {
        event.preventDefault();
        move(clientY, event.timeStamp);
        return;
      }
      if (!touch) return;

      const dx = clientX - touch.x;
      const dy = clientY - touch.y;
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;

      const { target } = touch;
      touch = null;
      if (dy <= Math.abs(dx) || ownsGesture(target, sheet)) return;

      event.preventDefault();
      start(clientY, event.timeStamp);
    };
    const onTouchEnd = (event: TouchEvent) => {
      touch = null;
      if (!handle.contains(event.target as Node)) end();
    };

    handle.addEventListener("pointerdown", onPointerDown);
    handle.addEventListener("pointermove", onPointerMove);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    sheet.addEventListener("touchstart", onTouchStart, { passive: true });
    // 시트를 끄는 동안 본문이 함께 스크롤되지 않게 막아야 해서 passive 를 끈다.
    sheet.addEventListener("touchmove", onTouchMove, { passive: false });
    sheet.addEventListener("touchend", onTouchEnd);
    sheet.addEventListener("touchcancel", onTouchEnd);

    return () => {
      if (settleTimer !== null) clearTimeout(settleTimer);
      handle.removeEventListener("pointerdown", onPointerDown);
      handle.removeEventListener("pointermove", onPointerMove);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      sheet.removeEventListener("touchstart", onTouchStart);
      sheet.removeEventListener("touchmove", onTouchMove);
      sheet.removeEventListener("touchend", onTouchEnd);
      sheet.removeEventListener("touchcancel", onTouchEnd);
      // 화면이 넓어져 가운데 모달로 돌아갈 때 끌어서 바꾼 값이 남지 않게 한다.
      setHeight(null);
      sheet.style.translate = "";
      sheet.style.transition = "";
    };
  }, [sheetRef, handleRef, enabled]);
};
