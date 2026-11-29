"use client";

import React from "react";
import { m } from "framer-motion";
import { useTranslations } from "next-intl";
import { UseFieldArrayReturn } from "react-hook-form";
import { useTabUnderline } from "@/hooks/dom/useTabUnderline";
import { cn } from "@/lib/utils";
import Asset from "./asset";
import DetailInfo from "./detail-info";
import Profile from "./profile";
import Scenario from "./scenario";
import Setting from "./setting";
import { ReviewTabDot } from "./imageReview";
import { CharacterCreateFormValues } from "@/schema/character.schema";
import { SPRING_SNAPPY } from "@/constants/motion";

export const TAB_IDS = [
  "profile",
  "details",
  "assets",
  "scenario",
  "settings",
] as const;

export type TabId = (typeof TAB_IDS)[number];

const TAB_WIDTH_CLASS_BY_ID: Record<TabId, string> = {
  profile: "w-[83px]",
  details: "w-[84px]",
  assets: "w-[84px]",
  scenario: "w-[84px]",
  settings: "w-[83px]",
};

interface CreateTabsProps {
  /** 수정 화면에는 권리 책임 동의 항목이 없다. 처음 만들 때 한 번만 받는다. */
  isEditMode: boolean;
  /** 저장된 세계관이 성인이었는지. 성인 분류를 풀 때 검수 대기 안내를 띄우는 기준이다. */
  wasAdult?: boolean;
  /** 수정 화면에서만 넘긴다. 설정 탭 맨 아래 삭제 항목이 부른다. */
  onDelete?: () => void;
  currentTabId: TabId;
  setCurrentTabId: (id: TabId) => void;
  activeScenarioIndex: number;
  setActiveScenarioIndex: (index: number) => void;
  assetFieldArray: UseFieldArrayReturn<
    CharacterCreateFormValues,
    "asset",
    "id"
  >;
  isAssetGuideOpen: boolean;
  onAssetGuideClose: () => void;
}

const CreateTabs = ({
  isEditMode,
  wasAdult = false,
  onDelete,
  currentTabId,
  setCurrentTabId,
  activeScenarioIndex,
  setActiveScenarioIndex,
  assetFieldArray,
  isAssetGuideOpen,
  onAssetGuideClose,
}: CreateTabsProps) => {
  const t = useTranslations("characterCreate.tabs");
  const {
    containerRef: tabNavRef,
    setTabRef,
    rect: underlineRect,
  } = useTabUnderline(currentTabId);

  const renderActiveTab = () => {
    switch (currentTabId) {
      case "profile":
        return <Profile />;
      case "details":
        return <DetailInfo />;
      case "assets":
        return (
          <Asset
            assetFieldArray={assetFieldArray}
            isGuideOpen={isAssetGuideOpen}
            onGuideClose={onAssetGuideClose}
          />
        );
      case "scenario":
        return (
          <Scenario
            activeScenarioIndex={activeScenarioIndex}
            setActiveScenarioIndex={setActiveScenarioIndex}
          />
        );
      case "settings":
        return (
          <Setting
            isEditMode={isEditMode}
            wasAdult={wasAdult}
            onDelete={onDelete}
          />
        );
      default:
        return null;
    }
  };

  return (
    <section className="flex h-full max-h-full min-h-0 w-full max-w-[491px] min-w-0 flex-col gap-9 overflow-hidden">
      {/* Tabs are unframed in the Figma design; the border belongs only to the tab row. */}
      <nav
        ref={tabNavRef as React.RefObject<HTMLElement>}
        className="relative flex h-10 shrink-0 gap-1"
      >
        {TAB_IDS.map((tabId) => {
          const isActive = currentTabId === tabId;

          return (
            <button
              type="button"
              key={tabId}
              ref={(el) => setTabRef(tabId, el)}
              onClick={() => setCurrentTabId(tabId)}
              className={cn(
                "body-5 flex h-10 cursor-pointer items-center justify-center whitespace-nowrap p-2.5 text-center text-font-2 outline-none transition-colors",
                TAB_WIDTH_CLASS_BY_ID[tabId],
                isActive ? "text-font-1" : "hover:text-font-1",
              )}
            >
              {t(tabId)}
              <ReviewTabDot tabId={tabId} />
            </button>
          );
        })}

        {/* 활성 표시(motion.span)와 같은 bottom-0/h-0.5 박스를 써서, 서로 다른 두께의
            border가 겹쳐 어긋나 보이지 않게 기준선도 같은 방식으로 그립니다. */}
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-card-selected" />

        <m.span
          className="absolute bottom-0 h-0.5 bg-brand"
          initial={false}
          animate={{ x: underlineRect.left, width: underlineRect.width }}
          transition={SPRING_SNAPPY}
        />
      </nav>

      {/* 탭 내용이 뷰포트를 넘으면 nav는 고정한 채 내부만 스크롤 */}
      {/* 탭마다 새 스크롤 영역으로 시작한다. 같은 영역을 두고 내용만 바꾸면 새 탭이 앞 탭의
          스크롤 중간에서 열렸다. */}
      <div key={currentTabId} className="min-h-0 flex-1 overflow-y-auto">
        {renderActiveTab()}
      </div>
    </section>
  );
};

export default CreateTabs;
