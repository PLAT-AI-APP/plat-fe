"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import type { OnArgs } from "react-calendar";
import "@/app/styles/react-calendar.css";
import { ArrowLeft, ArrowRight, Date as DateIcon } from "@/icons";
import {
  FIELD_ERROR_MESSAGES,
  FIELD_FEEDBACK_MESSAGES,
  FIELD_HELPER_MESSAGES,
} from "@/constants/fieldMessages";
import { useTranslateText } from "@/hooks/i18n/useTranslateText";
import { INTL_LOCALE_BY_APP_LOCALE } from "@/i18n/config";
import dayjs from "@/lib/dayjs";
import { cn } from "@/lib/utils";
import { ProfileEditFormType } from "@/schema/profile.schema";
import { useLocaleStore } from "@/store/useLocaleStore";
import { useFormContext, useFormState, useWatch } from "react-hook-form";

const Calendar = dynamic(() => import("react-calendar"), { ssr: false });

interface BirthDateInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  handleBirthDate?: (date: string) => void;
  isEditMode?: boolean;
}

const isValidPastOrTodayDate = (value?: string) => {
  if (!value) return false;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  const isValidDate =
    date.getFullYear() === Number(year) &&
    date.getMonth() === Number(month) - 1 &&
    date.getDate() === Number(day);

  if (!isValidDate) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  return date.getTime() <= today.getTime();
};

export const BirthDateInput = React.forwardRef<
  HTMLInputElement,
  BirthDateInputProps
>(({ className, error, onChange, isEditMode = false, ...rest }, ref) => {
  const translateText = useTranslateText();
  // 달력의 요일 표기가 이 값을 따른다. 고정해 두면 언어를 바꿔도 한국어 요일이 나온다.
  const calendarLocale = useLocaleStore(
    (state) => INTL_LOCALE_BY_APP_LOCALE[state.locale],
  );
  const { setValue, control } = useFormContext<ProfileEditFormType>();
  // watch() 와 formState.errors 는 루트 폼을 구독해 입력할 때마다 모달 전체가 다시 그려졌다.
  // 이 칸의 값과 오류만 구독한다.
  const birth = useWatch({ control, name: "birth" });
  const { errors } = useFormState({ control, name: "birth" });
  const birthError = errors.birth;
  const birthErrorMessage = birthError?.message;
  const shouldHideBirthErrorMessage =
    birthErrorMessage === FIELD_ERROR_MESSAGES.birthInvalid ||
    birthErrorMessage === "Invalid input";
  const hasError = error || Boolean(birthError);
  const isValidBirth = isValidPastOrTodayDate(birth);
  const isBirthTyping = Boolean(birth) && !isValidBirth;

  const [showCalendar, setShowCalendar] = useState(false);
  const [viewDate, setViewDate] = useState<Date | null>(new Date());
  const [slideClassName, setSlideClassName] = useState("");

  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
    let formatted = "";
    if (digits.length <= 4) formatted = digits;
    else if (digits.length <= 6)
      formatted = `${digits.slice(0, 4)}-${digits.slice(4)}`;
    else
      formatted = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;

    e.target.value = formatted;
    setValue("birth", formatted, { shouldDirty: true, shouldValidate: true });

    if (formatted.length === 10) {
      const parsedDate = dayjs(formatted);
      if (parsedDate.isValid()) {
        setViewDate(parsedDate.toDate());
      }
    }

    onChange?.(e);
  };

  const handleDateSelect = (date: Date) => {
    const formattedDate = dayjs(date).format("YYYY-MM-DD");
    setValue("birth", formattedDate, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setShowCalendar(false);
  };

  const handleActiveStartDateChange = ({ activeStartDate, action }: OnArgs) => {
    const nextClass = action === "next" ? "slide-next" : "slide-prev";
    setSlideClassName(nextClass);

    setTimeout(() => setSlideClassName(""), 300);
    setViewDate(activeStartDate);
  };

  return (
    <section
      id="birthdate-input-container"
      className={cn("flex w-full flex-1 flex-col", className)}
    >
      <header className="title-5 mb-2 flex items-center gap-1 text-font-1">
        <span>{translateText("auth.fields.birthLabel")}</span>
      </header>

      <div
        className="relative"
        onKeyDown={(event) => {
          // 달력만 닫는다. 그대로 두면 esc 가 바깥 모달까지 닫는다.
          if (event.key !== "Escape" || !showCalendar) return;
          event.stopPropagation();
          setShowCalendar(false);
        }}
      >
        {isEditMode ? (
          <button
            type="button"
            aria-label={translateText("auth.fields.birthLabel")}
            aria-expanded={showCalendar}
            onClick={() => setShowCalendar(!showCalendar)}
            className="absolute left-4 top-1/2 z-10 flex size-5 -translate-y-1/2 items-center justify-center text-font-2 transition-colors hover:text-font-1"
          >
            <DateIcon className="h-5 w-5" />
          </button>
        ) : (
          <DateIcon
            aria-hidden="true"
            className="absolute left-4 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-font-2"
          />
        )}

        <input
          {...rest}
          ref={ref}
          type="text"
          value={birth}
          onChange={handleValueChange}
          maxLength={10}
          placeholder="YYYY-MM-DD"
          className={cn(
            "focus-ring-none body-5 w-full rounded-xl border bg-darkest px-4 py-3 pl-12 text-font-1 outline-none transition-colors placeholder:text-font-disabled",
            // border-main/border-font-accents는 특이도가 같은 일반 유틸리티라 동시에 넣으면
            // JS 조건이 아니라 스타일시트 생성 순서로 승패가 갈린다. 하나만 선택해서 넣는다.
            hasError
              ? "border-font-accents focus:border-font-accents"
              : "border-main focus:field-focus!",
          )}
        />

        {isEditMode && showCalendar && (
          <>
            <div
              className="fixed inset-0 z-110 bg-scrim/50 backdrop-blur-[2px]"
              onClick={() => setShowCalendar(false)}
            />

            <div className="fixed left-1/2 top-1/2 z-111 -translate-x-1/2 -translate-y-1/2">
              <Calendar
                className={slideClassName}
                onActiveStartDateChange={handleActiveStartDateChange}
                activeStartDate={viewDate || new Date()}
                value={
                  birth && dayjs(birth as string).isValid()
                    ? dayjs(birth as string).toDate()
                    : new Date()
                }
                onChange={(value) => handleDateSelect(value as Date)}
                showNeighboringMonth
                formatMonth={(_, date) => dayjs(date).format("M")}
                formatYear={(_, date) => dayjs(date).format("YYYY")}
                navigationLabel={({ date }) => dayjs(date).format("YYYY. MM")}
                locale={calendarLocale}
                formatDay={(_, date) => dayjs(date).format("D")}
                calendarType="gregory"
                next2Label={null}
                prev2Label={null}
                prevLabel={<ArrowLeft className="h-4 w-4" />}
                nextLabel={<ArrowRight className="h-4 w-4" />}
              />
            </div>
          </>
        )}
      </div>

      {birthErrorMessage && !shouldHideBirthErrorMessage ? (
        <span className="body-7 block pt-2 text-font-error">
          {translateText(birthErrorMessage)}
        </span>
      ) : birthError ? null : isValidBirth || isBirthTyping ? (
        <span className="body-7 block pt-2 text-font-2">
          {translateText(
            isValidBirth
              ? FIELD_FEEDBACK_MESSAGES.birthValid
              : FIELD_HELPER_MESSAGES.birth,
          )}
        </span>
      ) : null}
    </section>
  );
});

BirthDateInput.displayName = "BirthDateInput";
