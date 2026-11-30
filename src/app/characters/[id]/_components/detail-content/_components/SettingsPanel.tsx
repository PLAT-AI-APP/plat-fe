"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import ResourceImage from "@/components/ResourceImage";
import { AnimatePresence, m } from "framer-motion";
import { useTranslations } from "next-intl";
import { ArrowDown } from "@/icons";
import { CharacterDetail, CharacterImageItem } from "@/type/character";
import { cn } from "@/lib/utils";

// 마크다운 처리기(react-markdown 등)는 상세페이지의 첫 번들에 싣지 않고 따로 받는다.
const PrologueMarkdown = dynamic(() => import("./PrologueMarkdown"));

interface SettingsPanelProps {
  character: CharacterDetail;
  isImageCtaVisible: boolean;
  onNextImage: () => void;
  onPreviousImage: () => void;
  onStartChat: () => void;
  selectedImage?: CharacterImageItem;
}

/** 기준 높이를 넘는 소개 텍스트의 더보기/접기 제어 */
const ExpandableText = ({
  children,
  maxHeight,
}: {
  children: ReactNode;
  maxHeight: number;
}) => {
  const t = useTranslations("characterDetail");
  const contentRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [shouldShowMoreButton, setShouldShowMoreButton] = useState(false);

  useEffect(() => {
    if (!contentRef.current) return;

    const contentElement = contentRef.current;

    // 섹션별 기준 높이에 도달한 텍스트만 접기/펼치기 버튼을 노출합니다.
    const updateTextOverflowState = () => {
      setShouldShowMoreButton(contentElement.scrollHeight >= maxHeight);
    };

    updateTextOverflowState();

    const resizeObserver = new ResizeObserver(updateTextOverflowState);
    resizeObserver.observe(contentElement);

    return () => resizeObserver.disconnect();
  }, [children, maxHeight]);

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={contentRef}
        style={!isExpanded ? { maxHeight } : undefined}
        className={cn(
          "body-4 relative overflow-hidden whitespace-pre-wrap text-font-1",
          shouldShowMoreButton &&
            !isExpanded &&
            "after:absolute after:inset-x-0 after:bottom-0 after:h-12 after:bg-linear-to-t after:from-dark after:to-transparent",
        )}
      >
        {children}
      </div>
      {shouldShowMoreButton && (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="body-5 flex h-11 w-full items-center justify-center gap-1 rounded-xl border border-main text-font-2 hover:bg-card"
        >
          {isExpanded ? t("collapse") : t("expand")}
          <ArrowDown className={cn("size-4", isExpanded && "rotate-180")} />
        </button>
      )}
    </div>
  );
};

/** 이미지 슬라이드, 프롤로그, 캐릭터 소개를 묶은 상세 설정 섹션 */
const SettingsPanel = ({
  character,
  isImageCtaVisible,
  onNextImage,
  onPreviousImage,
  onStartChat,
  selectedImage,
}: SettingsPanelProps) => {
  const t = useTranslations("characterDetail");
  // 선택된 미리보기 이미지가 없다면 기존 대표 이미지를 기본 렌더링 대상으로 사용합니다.
  const currentImageUrl =
    selectedImage?.url ?? character.images.at(-1)?.url ?? character.mainImage;
  const currentImageKey =
    selectedImage?.id ?? character.images.at(-1)?.id ?? character.mainImage;

  return (
    <section className="flex flex-col gap-8 pb-0">
      {/* 에셋 이미지 슬라이드 임시 비활성화 — 필요 시 아래 주석을 해제합니다.
      <div className="relative h-[332px] overflow-hidden rounded-2xl bg-darkest">
        <AnimatePresence mode="wait">
          <m.div
            key={currentImageKey}
            // framer-motion으로 이미지 교체 시 흐릿한 상태에서 선명해지는 전환을 만듭니다.
            initial={{ opacity: 0, filter: "blur(18px)", scale: 1.02 }}
            animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
            exit={{ opacity: 0, filter: "blur(14px)", scale: 0.98 }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            className="absolute inset-0"
          >
            <ResourceImage
              src={currentImageUrl}
              alt=""
              aria-hidden
              fill
              // 배경 장식이라 받지 못해도 대체 이미지를 깔지 않는다(앞의 본 이미지 자리가 대신 보여 준다).
              showFallback={false}
              // 배경 블러라 선명할 필요가 없다. 작은 이미지로 충분하다.
              sizes="320px"
              className="scale-125 object-cover opacity-35 blur-2xl"
            />
            <ResourceImage
              src={currentImageUrl}
              alt={character.title}
              width={333}
              height={332}
              // 폭이 333px 로 고정이면 그보다 좁은 열에서 스테이지 밖으로 나간다.
              // object-contain 이라 max-w 로 줄여도 비율은 그대로다.
              className="absolute left-1/2 top-0 h-full w-[333px] max-w-full -translate-x-1/2 rounded-none object-contain"
            />
            {isImageCtaVisible && (
              <m.div
                // CTA는 마지막 이미지 위에 천천히 떠오르게 해 이미지 전환과 별도 리듬을 둡니다.
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-darkest/80"
              >
                <p className="title-2 text-center text-font-1">
                  {t("moreImagesPrompt")}
                </p>
                <button
                  type="button"
                  onClick={onStartChat}
                  className="title-5 rounded-xl border border-brand-dark bg-darkest/40 px-4 py-2 text-brand backdrop-blur-md hover:bg-brand-opacity"
                >
                  {t("chatStart")}
                </button>
              </m.div>
            )}
          </m.div>
        </AnimatePresence>
        <button
          type="button"
          onClick={onPreviousImage}
          className="absolute left-3 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center text-font-2 opacity-30 transition-opacity hover:opacity-100"
          aria-label={t("previousImage")}
        >
          <span
            aria-hidden="true"
            className="size-3 rotate-45 border-b-2 border-l-2 border-current"
          />
        </button>
        <button
          type="button"
          onClick={onNextImage}
          className="absolute right-3 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center text-font-2 opacity-30 transition-opacity hover:opacity-100"
          aria-label={t("nextImage")}
        >
          <span
            aria-hidden="true"
            className="size-3 rotate-45 border-r-2 border-t-2 border-current"
          />
        </button>
      </div>
      */}

      <section className="flex flex-col gap-4">
        <h2 className="title-3 text-font-1">{t("prologue")}</h2>
        <ExpandableText maxHeight={400}>
          <PrologueMarkdown content={character.prologue} />
        </ExpandableText>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="title-3 text-font-1">{t("characterIntroduction")}</h2>
        <div className="flex items-center gap-2">
          <ResourceImage
            src={character.profileImage}
            alt={t("profileAlt", { name: character.characterName })}
            width={32}
            height={32}
            className="avatar-img size-8"
          />
          <span className="body-3 text-font-1">{character.characterName}</span>
        </div>
        <ExpandableText maxHeight={100}>
          {character.characterDescription}
        </ExpandableText>
      </section>
    </section>
  );
};

export default SettingsPanel;
