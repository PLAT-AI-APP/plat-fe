"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ResourceImage from "@/components/ResourceImage";
import { AnimatePresence, m } from "framer-motion";
import { useTranslations } from "next-intl";
import ScenarioSelectPopover from "@/components/popover/ScenarioSelectPopover";
import CharacterChat from "@/components/chat/CharacterChat";
import ImageLightbox from "@/components/image/ImageLightbox";
import Scenario from "@/components/chat/Scenario";
import UserChatBubble from "@/components/chat/UserChatBubble";
import { ArrowDown } from "@/icons";
import { resolveAssetImageUrl } from "@/lib/file";
import { fillUserName, parsePlat, segmentsToDisplayText } from "@/lib/platParse";
import { cn } from "@/lib/utils";
import { useUserDisplayName } from "@/hooks/data/useUserDisplayName";
import { CharacterDetail, CharacterScenario } from "@/type/character";

interface ScenarioPanelProps {
  character: CharacterDetail;
}

const SCENARIO_CONTENT_MAX_HEIGHT = 1471;

const ScenarioPanel = ({ character }: ScenarioPanelProps) => {
  const t = useTranslations("characterDetail");
  // 시나리오 변경 버튼을 팝오버 위치 기준으로 사용하기 위해 ref로 보관합니다.
  const scenarioSelectTriggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState(
    character.scenarios[0]?.scenarioId,
  );
  const [isScenarioPopoverOpen, setIsScenarioPopoverOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [shouldShowMoreButton, setShouldShowMoreButton] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  // 눌러서 크게 보고 있는 시나리오 에셋 주소. null 이면 닫혀 있다.
  const [enlargedAsset, setEnlargedAsset] = useState<string | null>(null);
  const selectedScenario = useMemo(
    () =>
      character.scenarios.find(
        (scenario) => scenario.scenarioId === selectedScenarioId,
      ) ?? character.scenarios[0],
    [character.scenarios, selectedScenarioId],
  );
  const userDisplayName = useUserDisplayName();
  // 시나리오 속 에셋은 세계관 상세가 준 주소로 그린다. 성인 세계관 에셋은 보호 경로라 서명 URL 로만 열린다.
  const assetImageUrls = useMemo(
    () => Object.fromEntries(character.images.map((image) => [image.id, image.url])),
    [character.images],
  );
  // situation에는 원본 .plat 마크업 전체(대사/유저대사/지문/에셋 태그)가 그대로 들어 있습니다.
  const scenarioBlocks = useMemo(
    () => parsePlat(selectedScenario?.situation ?? ""),
    [selectedScenario?.situation],
  );

  useEffect(() => {
    if (!contentRef.current) return;

    const contentElement = contentRef.current;

    // 시나리오 콘텐츠 실제 높이가 기준값 이상이면 하단에 더 보기 버튼을 노출합니다.
    // 펼침 애니메이션의 목표 높이로도 쓰이므로 실제 높이를 함께 보관합니다.
    const updateContentOverflowState = () => {
      setContentHeight(contentElement.scrollHeight);
      setShouldShowMoreButton(
        contentElement.scrollHeight >= SCENARIO_CONTENT_MAX_HEIGHT,
      );
    };

    updateContentOverflowState();

    const resizeObserver = new ResizeObserver(updateContentOverflowState);
    resizeObserver.observe(contentElement);

    return () => resizeObserver.disconnect();
  }, [scenarioBlocks]);

  const handleScenarioChange = (scenario: CharacterScenario) => {
    setSelectedScenarioId(scenario.scenarioId);
    setIsExpanded(false);
  };

  if (!selectedScenario) return null;

  return (
    <section className="flex flex-col gap-4">
      <h2 className="title-3 text-font-1">{t("tabs.scenario")}</h2>

      <div className="relative">
        <button
          ref={scenarioSelectTriggerRef}
          type="button"
          onClick={() => setIsScenarioPopoverOpen((prev) => !prev)}
          className="flex w-full items-center gap-4 rounded-xl border border-main bg-card px-4 py-3 text-left"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="title-5 text-font-1">
              {selectedScenario.name}
            </span>
            {/* 상위의 pre-wrap 이 설명 끝 줄바꿈을 빈 줄로 살려 한 줄짜리도 2줄 높이가 되므로 줄바꿈을 접는다. */}
            {selectedScenario.description && (
              <span className="body-5 line-clamp-2 whitespace-normal text-font-2">
                {/* 아래 본문처럼 설명도 {{user}} 를 내 이름으로 바꾼다. 비로그인이면 원문 그대로 둔다. */}
                {userDisplayName
                  ? fillUserName(selectedScenario.description, userDisplayName)
                  : selectedScenario.description}
              </span>
            )}
          </span>
          <ArrowDown
            className={cn(
              "size-5 shrink-0 text-font-2",
              isScenarioPopoverOpen && "rotate-180",
            )}
          />
        </button>

        <AnimatePresence>
          {isScenarioPopoverOpen && (
            <ScenarioSelectPopover
              currentScenario={selectedScenario}
              handleCurrentScenario={handleScenarioChange}
              onClose={() => setIsScenarioPopoverOpen(false)}
              scenarioList={character.scenarios}
              triggerRef={scenarioSelectTriggerRef}
            />
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-col gap-5 rounded-2xl bg-darkest px-5 py-7">
        <m.div
          initial={false}
          animate={{
            height: shouldShowMoreButton
              ? isExpanded
                ? contentHeight
                : SCENARIO_CONTENT_MAX_HEIGHT
              : "auto",
          }}
          transition={{ duration: 0.24, ease: "easeInOut" }}
          className="overflow-hidden"
        >
          {/* 높이 측정은 애니메이션 대상 바깥에서 해야 실제 콘텐츠 높이를 얻을 수 있습니다. */}
          <div ref={contentRef} className="flex flex-col items-center gap-5">
            {scenarioBlocks.map((block, index) => {
              if (block.type === "ASSET_IMG") {
                const assetUrl = resolveAssetImageUrl(block.code, assetImageUrls);

                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setEnlargedAsset(assetUrl)}
                    className="flex max-w-full cursor-zoom-in justify-center"
                  >
                    <ResourceImage
                      src={assetUrl}
                      alt={t("assetAlt", { name: selectedScenario.name })}
                      width={482}
                      height={289}
                      // 업로드한 에셋은 비율이 제각각이라 가로형(482:289) 상자에 object-cover 로 채우면
                      // 세로형·정사각형이 잘려 원본과 다르게 보였다. 원본 비율 그대로 두되, 세로로 너무
                      // 길어지지 않게 482x482 안에 맞춘다. width/height 는 로드 전 자리 힌트일 뿐이다.
                      className="h-auto w-auto max-h-[482px] max-w-[min(100%,482px)] rounded-2xl"
                      fallbackClassName="aspect-[482/289] w-full max-w-[482px] rounded-2xl"
                    />
                  </button>
                );
              }

              if (block.type === "DIALOGUE") {
                return (
                  <div key={index} className="w-full">
                    <CharacterChat
                      image={character.profileImage}
                      CharacterName={character.characterName}
                      chatText={segmentsToDisplayText(
                        block.segments,
                        userDisplayName,
                      )}
                      imageSize={40}
                      imageClassName="size-10"
                      bubbleClassName="rounded-bl-2xl rounded-br-2xl rounded-tr-2xl"
                    />
                  </div>
                );
              }

              if (block.type === "USER_DIALOGUE") {
                return (
                  <div key={index} className="w-full">
                    <UserChatBubble
                      text={segmentsToDisplayText(
                        block.segments,
                        userDisplayName,
                      )}
                    />
                  </div>
                );
              }

              if (block.type === "NARRATIVE") {
                return (
                  <Scenario
                    key={index}
                    className="w-full"
                    iconClassName="size-7"
                    textClassName="min-w-0 flex-1"
                    text={segmentsToDisplayText(block.segments, userDisplayName)}
                  />
                );
              }

              return null;
            })}
          </div>
        </m.div>

        {shouldShowMoreButton && (
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="body-5 flex w-full items-center justify-center gap-1 rounded-xl border border-main bg-darkest py-3 text-font-2 transition-colors hover:bg-dark hover:text-font-1"
          >
            {isExpanded ? t("collapse") : t("expand")}
            <ArrowDown
              className={cn(
                "size-[18px] transition-transform",
                isExpanded && "rotate-180",
              )}
            />
          </button>
        )}
      </div>

      {enlargedAsset && (
        <ImageLightbox
          images={[{ id: "scenario-asset", url: enlargedAsset }]}
          index={0}
          getAlt={() => t("assetAlt", { name: selectedScenario.name })}
          closeLabel={t("imageViewerClose")}
          previousLabel={t("previousImage")}
          nextLabel={t("nextImage")}
          onChangeIndex={() => {}}
          onClose={() => setEnlargedAsset(null)}
        />
      )}
    </section>
  );
};

export default ScenarioPanel;
