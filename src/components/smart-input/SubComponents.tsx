"use client";

import React from "react";
import { FieldError } from "react-hook-form";
import { useTranslateText } from "@/hooks/i18n/useTranslateText";
import { cn } from "@/lib/utils";

export const LabelSection = ({
  htmlFor,
  label,
  required,
  showOptionalLabel,
  description,
  labelFontSize,
  descFontSize,
}: {
  /** 라벨이 가리키는 입력 칸의 id. */
  htmlFor?: string;
  label?: string;
  required?: boolean;
  showOptionalLabel?: boolean;
  description?: string;
  labelFontSize?: "title-3" | "title-5";
  descFontSize?: "body-5" | "body-6" | "body-7";
}) => {
  const translateText = useTranslateText();

  if (!label) return null;

  return (
    <div className="flex flex-col gap-1">
      <div className={cn("flex items-center gap-1", labelFontSize)}>
        {/* 가리킬 입력 칸이 없는 묶음(선택 칩 등)은 글자로만 둔다. */}
        {htmlFor ? (
          <label htmlFor={htmlFor}>{translateText(label)}</label>
        ) : (
          <span>{translateText(label)}</span>
        )}
        {required && <span className="text-font-accents">*</span>}
        {showOptionalLabel && !required && (
          <span className="text-font-disabled">
            {translateText("common.optional")}
          </span>
        )}
      </div>
      {description && (
        <p className={cn("text-font-2", descFontSize)}>
          {translateText(description)}
        </p>
      )}
    </div>
  );
};

export const CharacterCounter = ({
  currentLength,
  maxLength,
  isTextarea,
  inline,
  className,
}: {
  currentLength: number;
  maxLength?: number;
  isTextarea?: boolean;
  /** 입력 칸 오른쪽 묶음(지우기 버튼 등) 안에 흐름대로 놓을 때. */
  inline?: boolean;
  className?: string;
}) => {
  if (!maxLength) return null;

  return (
    <div
      className={cn(
        "body-7 text-font-disabled pointer-events-none",
        !inline && "absolute right-4",
        !inline && (isTextarea ? "bottom-3" : "top-1/2 -translate-y-1/2"),
        className,
      )}
    >
      {currentLength}/{maxLength}
    </div>
  );
};

export const ErrorMessage = ({ error }: { error?: FieldError | string }) => {
  const translateText = useTranslateText();

  if (!error) return null;

  const message = typeof error === "string" ? error : error?.message;
  if (!message) return null;

  return (
    <span className={cn("pt-2 body-7 block", "text-font-error")}>
      {translateText(message)}
    </span>
  );
};

export const HelperMessage = ({
  message,
}: {
  message?: string;
  type?: "success" | "default";
}) => {
  const translateText = useTranslateText();

  if (!message) return null;

  return (
    <span className="pt-2 body-7 block text-font-2">
      {translateText(message)}
    </span>
  );
};
