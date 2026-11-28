"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import SmartInput from "@/components/smart-input";
import { Close, Plus } from "@/icons";
import { cn } from "@/lib/utils";
import { showAppToast } from "@/lib/toast";
import { CharacterCreateFormValues } from "@/schema/character.schema";
import { IS_RESPONSE_FORMAT_SELECTABLE } from "@/constants/responseFormat";
import ScenarioResponseFormatField from "./ScenarioResponseFormatField";

interface ScenarioProps {
  activeScenarioIndex: number;
  setActiveScenarioIndex: (index: number) => void;
}

const Scenario = ({
  activeScenarioIndex,
  setActiveScenarioIndex,
}: ScenarioProps) => {
  const t = useTranslations("characterCreate.scenario");
  // 난이도 UI 비노출로 setValue 임시 미사용
  const { control, register } = useFormContext<CharacterCreateFormValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: "scenarios",
  });
  const scenarios = useWatch({ control, name: "scenarios" });
  const currentIndex = activeScenarioIndex;
  const currentScenarioName =
    useWatch({ control, name: `scenarios.${currentIndex}.name` }) || "";
  const currentScenarioDescription =
    useWatch({ control, name: `scenarios.${currentIndex}.description` }) || "";
  // 난이도 UI 비노출로 임시 주석 처리
  // const currentScenarioDifficulty = useWatch({
  //   control,
  //   name: `scenarios.${currentIndex}.difficulty`,
  // });

  const selectScenario = (index: number) => {
    setActiveScenarioIndex(index);
  };

  const addScenario = () => {
    if (fields.length >= 5) {
      showAppToast("warning", t("addLimitAlert"));
      return;
    }

    append({
      // 새 탭을 만들 때 보이는 기본 이름을 실제 input 값에도 같이 넣습니다.
      name: t("fallbackName", { index: fields.length + 1 }),
      description: "",
      difficulty: "NORMAL",
      contents: [],
    });
  };

  const removeScenario = (index: number) => {
    if (fields.length <= 1) {
      showAppToast("warning", t("minRequiredAlert"));
      return;
    }

    if (index === activeScenarioIndex && index === fields.length - 1) {
      setActiveScenarioIndex(index - 1);
    } else if (index < activeScenarioIndex) {
      setActiveScenarioIndex(activeScenarioIndex - 1);
    }

    shouldFocusSelectedRef.current = true;
    remove(index);
  };

  const scrollRef = useRef<HTMLUListElement>(null);
  // 지우면 누른 버튼이 사라져 포커스가 body 로 떨어진다. 대신 새로 선택된 칩으로 옮긴다.
  const shouldFocusSelectedRef = useRef(false);
  useEffect(() => {
    if (!shouldFocusSelectedRef.current) return;
    shouldFocusSelectedRef.current = false;
    scrollRef.current
      ?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
      ?.focus();
  }, [fields.length]);
  const [isDrag, setIsDrag] = useState(false);
  const [startX, setStartX] = useState(0);

  const onDragStart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!scrollRef.current) return;

    setIsDrag(true);
    setStartX(e.pageX + scrollRef.current.scrollLeft);
  };

  const onDragEnd = () => {
    setIsDrag(false);
  };

  const onDragMove = (e: React.MouseEvent) => {
    if (!isDrag || !scrollRef.current) return;
    scrollRef.current.scrollLeft = startX - e.pageX;
  };

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col">
        <p className="title-3">{t("title")}</p>
        <p className="body-6 text-font-2">{t("guide")}</p>
      </header>

      <div className="flex items-center gap-1.5">
        <ul
          ref={scrollRef}
          onMouseDown={onDragStart}
          onMouseMove={onDragMove}
          onMouseUp={onDragEnd}
          onMouseLeave={onDragEnd}
          className={cn(
            "no-scrollbar scrollbar-hide flex h-8 max-w-[445px] select-none items-center gap-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap",
            isDrag ? "cursor-grabbing" : "cursor-grab",
          )}
        >
          {fields.map(({ id }, i) => {
            const isSelected = activeScenarioIndex === i;
            const name =
              scenarios[i]?.name || t("fallbackName", { index: i + 1 });

            return (
              <li
                key={id}
                className={cn(
                  "body-5 flex h-8 shrink-0 items-center rounded-full bg-card text-font-2",
                  isSelected
                    ? "bg-brand/10 text-brand-dark"
                    : "hover:bg-card-hover",
                )}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => !isDrag && selectScenario(i)}
                  className={cn(
                    "focus-ring-inset flex h-full cursor-pointer items-center rounded-full pl-3",
                    isSelected ? "pr-1" : "pr-3",
                  )}
                >
                  {name}
                </button>
                {isSelected && (
                  <button
                    type="button"
                    aria-label={t("removeScenario", { name })}
                    onClick={() => removeScenario(i)}
                    className="focus-ring-inset flex h-full cursor-pointer items-center rounded-full pr-3"
                  >
                    <Close className="h-3 w-3 text-brand-dark" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={addScenario}
          aria-label={t("addScenario")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-card text-font-2 hover:bg-card-hover"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <SmartInput
        {...register(`scenarios.${currentIndex}.name`, {
          required: true,
        })}
        label={t("nameLabel")}
        required
        maxLength={20}
        placeholderClassName="placeholder:text-font-2"
        counterClassName="text-font-disabled"
        value={currentScenarioName}
        helperMessage=""
      />

      <SmartInput
        {...register(`scenarios.${currentIndex}.description`)}
        label={t("descriptionLabel")}
        type="textarea"
        maxLength={100}
        minLine={2}
        maxLine={5}
        placeholder={t("descriptionPlaceholder")}
        placeholderClassName="placeholder:text-font-2"
        counterClassName="text-font-disabled"
        value={currentScenarioDescription}
      />

      {/* 응답 형식은 소설형 하나로만 서비스해 고르지 않는다(저장 시 소설형 고정). 다시 열 때는 상수를 켠다. */}
      {IS_RESPONSE_FORMAT_SELECTABLE && (
        <ScenarioResponseFormatField key={fields[currentIndex]?.id} scenarioIndex={currentIndex} />
      )}

      {/* 난이도 UI 임시 비노출
      <div className="flex flex-col gap-1">
        <div className="title-3 flex items-center gap-1">
          <span>{t("difficultyLabel")}</span>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-darkest p-2">
          {SCENARIO_DIFFICULTY_LEVELS.map((level) => {
            const isActive = currentScenarioDifficulty === level;

            return (
              <button
                key={level}
                type="button"
                onClick={() =>
                  setValue(`scenarios.${currentIndex}.difficulty`, level, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                className={cn(
                  "flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-center transition-colors",
                  isActive
                    ? "title-5 bg-brand-opacity text-brand-dark"
                    : "body-5 text-font-disabled hover:text-font-2",
                )}
              >
                {t(`difficultyOptions.${level}.label`)}
              </button>
            );
          })}
        </div>

        <p className="body-6 text-font-2">
          {t(`difficultyOptions.${currentScenarioDifficulty}.caption`)}
        </p>
      </div>
      */}
    </section>
  );
};

export default Scenario;
