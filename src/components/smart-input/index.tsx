"use client";

import { ArrowDown, ArrowRight, ArrowUp } from "@/icons";
import { useTranslateText } from "@/hooks/i18n/useTranslateText";
import { cn } from "@/lib/utils";
import React, { forwardRef, useId, useRef, useState } from "react";
import ClearInputButton from "@/components/ui/ClearInputButton";
import {
  CharacterCounter,
  ErrorMessage,
  HelperMessage,
  LabelSection,
} from "./SubComponents";
import { useAutoResizeTextarea } from "@/hooks/form/useAutoResizeTextarea";
import { useLeftPadding, useRightPadding } from "./hooks";
import { SmartInputProps } from "./types";

const SmartInput = forwardRef<
  HTMLInputElement | HTMLTextAreaElement,
  SmartInputProps
>((props, ref) => {
  const {
    label,
    showOptionalLabel = false,
    placeholder,
    maxLength,
    required = false,
    type = "input",
    inputType = "text",
    inputClassName,
    inputBoxClassName,
    placeholderClassName,
    counterClassName,
    isBorder = true,
    maxLine,
    minLine = 1,
    description,
    className,
    value,
    isOpen,
    modalComponents,
    toggleIsOpen,
    modalActionLabel,
    onChange,
    error = undefined,
    helperMessage,
    helperMessageType,
    leftElement,
    rightElement,
    labelFontSize = "title-3",
    descFontSize = "body-6",
    onFocus,
    onBlur,
    onKeyDown,
    clearable = true,
    onEnter,
    ...rest
  } = props;

  const isTextarea = type === "textarea";
  const isModal = type === "modal";
  const isInput = type === "input" || !type;
  const generatedId = useId();
  const inputId = rest.id ?? generatedId;
  const translateText = useTranslateText();
  const [isFocused, setIsFocused] = useState(false);
  const [displayValue, setDisplayValue] = useState(() => String(value ?? ""));
  // controlled 입력은 props.value를 기준으로, uncontrolled 입력은 내부 상태를 기준으로 글자 수를 계산합니다.
  const currentDisplayValue =
    value !== undefined ? String(value ?? "") : displayValue;

  // 최소·최대 줄 수가 같으면 높이가 고정이라 잴 필요가 없다(높이 재기는 매번 강제 리플로우다).
  const { textareaRef, resizeTextarea } = useAutoResizeTextarea({
    enabled: isTextarea && minLine !== maxLine,
    value,
  });
  const { iconRef, paddingLeft } = useLeftPadding(leftElement);
  const { clusterRef, paddingRight } = useRightPadding();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleInputRef = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref)
      (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
  };

  // register() 처럼 onChange 로만 값을 받는 쪽도 알아듣게, 네이티브 setter 로 비우고 input 이벤트를 쏜다.
  const clearInput = () => {
    const input = inputRef.current;
    if (!input) return;
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    setter?.call(input, "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  };

  // 한글 조합 중 Enter 는 조합 확정이라 동작으로 보지 않는다.
  const handleInputKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !onEnter) return;
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onEnter();
    }
  };

  const handleTextareaRef = (node: HTMLTextAreaElement | null) => {
    textareaRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref)
      (ref as React.MutableRefObject<HTMLTextAreaElement | null>).current =
        node;
  };

  const handleValueChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    // 붙여넣기나 IME 조합 확정 시 maxLength를 넘어설 수 있어 네이티브 속성과 별개로 한 번 더 잘라냅니다.
    if (typeof maxLength === "number" && e.target.value.length > maxLength) {
      e.target.value = e.target.value.slice(0, maxLength);
    }
    if (value === undefined) {
      setDisplayValue(e.target.value);
    }
    onChange?.(e);
    // controlled 입력은 값이 바뀐 뒤 훅의 layout effect 가 잰다. 여기서도 재면 입력마다 두 번 잰다.
    if (isTextarea && value === undefined) resizeTextarea();
  };

  const isClearVisible =
    isInput &&
    clearable &&
    currentDisplayValue.length > 0 &&
    !rest.disabled &&
    !rest.readOnly;

  const isNavigationType =
    label === "메인어" || label?.includes("태그 등록(0/5)");

  const renderRightIcon = () => {
    if (isNavigationType) {
      return <ArrowRight className="h-3 w-3 text-font-2" aria-hidden="true" />;
    }

    return isOpen ? (
      <ArrowUp className="h-5 w-5 text-font-2" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-5 w-5 text-font-2" aria-hidden="true" />
    );
  };

  // body-4(font-size 14px, line-height 1.5)의 실제 렌더링 줄 높이와 맞춰야
  // maxLine 줄 수만큼 꽉 채워도 스크롤이 생기지 않습니다.
  const LINE_HEIGHT = 21;
  const currentLength = currentDisplayValue.length;
  const isLengthExceeded =
    typeof maxLength === "number" && currentLength > maxLength;
  const hasError = error !== undefined && error !== null;
  const errorMessage = typeof error === "string" ? error : error?.message;
  const hasErrorMessage = Boolean(errorMessage);
  // textarea에는 카운터만 사용하고, 공통 하단 메시지는 노출하지 않습니다.
  const shouldRenderBottomMessage = !isTextarea;

  const handleFocus = (
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setIsFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setIsFocused(false);
    onBlur?.(e);
  };

  // border-*는 전부 같은 특이도(0,1,0)의 일반 유틸리티라, 여러 개를 동시에 넣으면
  // JS의 조건(우선순위)이 아니라 Tailwind가 생성한 스타일시트 안의 등장 순서로 승패가
  // 갈린다(예: border-main이 항상 마지막에 생성돼 border-font-accents/border-brand-dark/
  // border-font-error보다 나중에 나오면, 에러/포커스 상태 색이 있어도 늘 border-main한테
  // 밀려 안 보인다). 그래서 상태별로 정확히 하나의 색 클래스만 고르도록 우선순위를 JS에서
  // 직접 계산한다.
  const borderColorClassName = isLengthExceeded
    ? "border-font-error"
    : isFocused && hasError
      ? "border-brand-dark"
      : hasError
        ? "border-font-accents"
        : isFocused
          ? "field-focus!"
          : "border-main";

  return (
    <div className={cn("flex w-full flex-1 flex-col gap-2", className)}>
      <LabelSection
        // modal 은 버튼이 자기 이름(aria-label)에 라벨과 고른 값을 함께 담는다.
        htmlFor={isModal ? undefined : inputId}
        label={label}
        required={required}
        showOptionalLabel={showOptionalLabel}
        description={description}
        labelFontSize={labelFontSize}
        descFontSize={descFontSize}
      />

      <div className="group body-5">
        <div className="relative">
          {leftElement && (
            <div
              ref={iconRef}
              className="absolute left-4 top-1/2 z-10 flex -translate-y-1/2 items-center justify-center"
            >
              {leftElement}
            </div>
          )}

          {isTextarea && (
            <div
              className={cn(
                "relative flex rounded-xl bg-darkest px-4 pb-7 pt-3 transition-colors",
                isBorder && "border",
                isBorder && borderColorClassName,
                inputBoxClassName,
              )}
            >
              <textarea
                {...(rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
                id={inputId}
                ref={handleTextareaRef}
                style={{
                  minHeight: `${minLine * LINE_HEIGHT}px`,
                  maxHeight: maxLine ? `${maxLine * LINE_HEIGHT}px` : undefined,
                }}
                className={cn(
                  // 포커스 표시는 감싸는 div의 border(위)가 담당하므로, textarea 자체의 포커스 링은 겹치지 않게 끕니다.
                  "focus-ring-none custom-scrollbar w-full resize-none overflow-y-auto bg-transparent outline-none placeholder:text-font-disabled disabled:cursor-not-allowed disabled:text-font-disabled",
                  placeholderClassName,
                  inputClassName,
                )}
                placeholder={translateText(placeholder)}
                maxLength={maxLength}
                value={value}
                onChange={handleValueChange}
                onFocus={handleFocus}
                onBlur={handleBlur}
              />
              <CharacterCounter
                currentLength={currentLength}
                maxLength={maxLength}
                isTextarea
                className={counterClassName}
              />
            </div>
          )}

          {isInput && (
            <input
              {...(rest as React.InputHTMLAttributes<HTMLInputElement>)}
              id={inputId}
              ref={handleInputRef}
              style={{
                paddingLeft: `${paddingLeft}px`,
                paddingRight:
                  paddingRight !== undefined ? `${paddingRight}px` : undefined,
              }}
              type={inputType}
              className={cn(
                // 포커스 시 이 border 색이 바로 포커스 표시라, 브라우저 기본 포커스 링은 겹치지 않게 끕니다.
                "focus-ring-none w-full rounded-xl border bg-darkest px-4 py-3 outline-none transition-colors placeholder:text-font-disabled disabled:cursor-not-allowed disabled:text-font-disabled",
                borderColorClassName,
                placeholderClassName,
                inputClassName,
              )}
              placeholder={translateText(placeholder)}
              maxLength={maxLength}
              value={value}
              onChange={handleValueChange}
              onKeyDown={handleInputKeyDown}
              onFocus={handleFocus}
              onBlur={handleBlur}
            />
          )}

          {isInput && (
            <div
              ref={clusterRef}
              className="absolute right-4 top-1/2 z-10 flex -translate-y-1/2 items-center gap-2"
            >
              {isClearVisible && <ClearInputButton onClear={clearInput} />}
              {maxLength && (
                <CharacterCounter
                  inline
                  currentLength={currentLength}
                  maxLength={maxLength}
                  className={counterClassName}
                />
              )}
              {rightElement && (
                <div className="flex items-center justify-center">
                  {rightElement}
                </div>
              )}
            </div>
          )}

          {isModal && (
            // 팝오버는 버튼 안에 둘 수 없어(버튼 중첩) 형제로 두고, 이 상자를 기준 자리로 삼는다.
            <div className="relative">
              <button
                type="button"
                ref={ref as unknown as React.Ref<HTMLButtonElement>}
                onClick={toggleIsOpen}
                aria-label={[
                  label && translateText(label),
                  value || translateText(placeholder),
                  modalActionLabel && translateText(modalActionLabel),
                ]
                  .filter(Boolean)
                  .join(", ")}
                aria-expanded={modalComponents ? Boolean(isOpen) : undefined}
                style={{ paddingLeft: `${paddingLeft}px` }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-xl border bg-darkest px-4 py-3 text-left body-5",
                  hasError ? "border-font-accents" : "border-main",
                  inputBoxClassName,
                )}
              >
                <span className={cn(!value && "text-font-disabled")}>
                  {value || translateText(placeholder)}
                </span>
                {modalActionLabel ? (
                  <span className="body-7 shrink-0 rounded bg-card px-3 py-1 text-font-2">
                    {translateText(modalActionLabel)}
                  </span>
                ) : (
                  renderRightIcon()
                )}
              </button>
              {isOpen && modalComponents}
            </div>
          )}

          {!isInput && rightElement && (
            <div className="absolute right-4 top-1/2 z-10 flex -translate-y-1/2 items-center justify-center">
              {rightElement}
            </div>
          )}
        </div>

        {shouldRenderBottomMessage && hasErrorMessage ? (
          <ErrorMessage error={error} />
        ) : shouldRenderBottomMessage && !hasError && !isLengthExceeded ? (
          <HelperMessage message={helperMessage} type={helperMessageType} />
        ) : null}
      </div>
    </div>
  );
});

SmartInput.displayName = "SmartInput";

export default React.memo(SmartInput);
