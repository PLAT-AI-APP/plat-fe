"use client";

import { cn } from "@/lib/utils";
import useEmblaCarousel from "embla-carousel-react";
import Link from "next/link";
import { usePrefetchUniverseDetail } from "@/api/universe/getUniverseDetail";
import { useTranslations } from "next-intl";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useFillViewerName } from "@/hooks/data/useFillViewerName";
import { Clock, Pen } from "@/icons";
import StatusError from "@/icons/StatusError";
// import { useAuthStore } from "@/store/useAuthStore";
// import { useDialogStore } from "@/store/useDialogStore";
// import { useModalStore } from "@/store/useModalStore";
import CreatorTierBadge from "@/components/creator/CreatorTierBadge";
import ResourceImage from "@/components/ResourceImage";
import ChatCountBadge from "./ChatCountBadge";
import {
  FLUID_SIZE_OVERRIDE,
  LAST_SWIPE_THRESHOLD,
  SIZE_CONFIG,
} from "./constants";
import LastImageActionOverlay from "./LastImageActionOverlay";
import SlideIndicators from "./SlideIndicators";
import TagList from "./TagList";
import TitleLine from "./TitleLine";
import TitleStatusIcon from "./TitleStatusIcon";
import type { CharacterCardProps } from "./types";
import {
  normalizeImages,
  normalizeSelectedTags,
  orderTagsBySelection,
} from "./utils";

export { SIZE_CONFIG };

const CharacterCard = ({
  title,
  description,
  creatorName,
  creatorTier,
  isAdopted = false,
  chatCount,
  images,
  size = "M",
  currentTag,
  tagList,
  isNew = false,
  isOfficial = false,
  selectedTags,
  rank,
  fluid = false,
  href,
  editHref,
  adult = false,
  statusChip,
  onCardClick,
}: CharacterCardProps) => {
  const t = useTranslations("characterCard");
  const fillViewerName = useFillViewerName();
  // 제목·설명에는 제작자가 적은 {{user}} 가 그대로 온다.
  const displayTitle = fillViewerName(title);
  const displayDescription = fillViewerName(description);
  // 상세로 가는 카드면 포인터를 올릴 때 상세를 미리 받는다(누를 때 스켈레톤 없이 바로 뜬다).
  const prefetchUniverseDetail = usePrefetchUniverseDetail();
  const detailUniverseId = href?.match(/^\/characters\/([^/?#]+)/)?.[1];
  const handleLinkIntent = detailUniverseId
    ? () => prefetchUniverseDetail(detailUniverseId)
    : undefined;
  // const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  // const openDialog = useDialogStore((state) => state.openDialog);
  // const openModal = useModalStore((state) => state.openModal);
  const config = SIZE_CONFIG[size];
  const fluidOverride = FLUID_SIZE_OVERRIDE[size];
  const imageList = useMemo(() => normalizeImages(images), [images]);

  // 상위에서 단일 태그/태그 배열 어느 형태로 내려와도 카드 내부에서는 배열로만 다룹니다.
  const selectedTagList = useMemo(
    () => normalizeSelectedTags(selectedTags),
    [selectedTags],
  );
  const selectedTagSet = useMemo(
    () => new Set(selectedTagList),
    [selectedTagList],
  );

  // 선택된 태그가 카드 태그 목록 안에 있으면 앞쪽으로 끌어올려 먼저 보이게 합니다.
  const orderedTagList = useMemo(
    () => orderTagsBySelection(tagList, selectedTagSet),
    [selectedTagSet, tagList],
  );
  const titleIcon = (
    <TitleStatusIcon isOfficial={isOfficial} isNew={isNew} adult={adult} />
  );

  // 카드 전체를 덮는 stretched link(href)와 형제로 깔아, 수정 배지를 눌러도
  // 상세페이지로 이동하는 카드 클릭과 겹치지 않게 합니다.
  const editBadge = editHref && (
    <Link
      href={editHref}
      aria-label={t("editButtonLabel")}
      onClick={(event) => event.stopPropagation()}
      className="absolute right-2 top-2 z-30 flex items-center justify-center rounded-full bg-main p-2 text-font-1 transition-colors hover:bg-btn-hover"
    >
      <Pen className="size-4" />
    </Link>
  );

  // 상태 표시는 이미지 위에 얹기만 한다(pointer-events-none) — 눌러도 카드 클릭으로 그대로 넘어간다.
  const isStatusOverlay = statusChip && statusChip.tone !== "muted";
  const StatusIcon = statusChip?.tone === "danger" ? StatusError : Clock;
  const statusChipElement = statusChip && !isStatusOverlay && (
    <span className="title-7 pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-scrim/80 px-2 py-0.5 text-overlay-font backdrop-blur-sm">
      {statusChip.label}
    </span>
  );
  // 이미지 영역보다 1px 넓게 덮은 뒤 부모의 둥근 클리핑으로 잘라, 경계의 반투명 픽셀까지 어둡게 덮는다.
  // 어둡게 하는 일은 이미지 자신이 맡는다(statusDimClassName). 반투명 덮개를 이미지 위에 한 겹 더 얹으면
  // 둥근 모서리에서 두 겹이 따로 잘려 가장자리에 덜 덮인 틈이 생긴다. 덮개는 글자만 올린다.
  const statusDimClassName = isStatusOverlay ? "brightness-[0.2]" : undefined;
  const statusOverlayElement = statusChip && isStatusOverlay && (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 px-3 text-center">
      <StatusIcon
        aria-hidden="true"
        className={cn("size-7", statusChip.tone === "danger" ? "text-danger" : "text-brand")}
      />
      <span
        className={cn(
          "title-5 break-keep",
          statusChip.tone === "danger" ? "text-danger" : "text-brand",
        )}
      >
        {statusChip.label}
      </span>
      {statusChip.hint && (
        <span className="body-8 break-keep text-overlay-font/70">{statusChip.hint}</span>
      )}
    </div>
  );

  // 카드 전체를 덮는 클릭 영역. onCardClick 이 있으면 이동 대신 버튼으로 깐다.
  const cardCover = onCardClick ? (
    <button
      type="button"
      aria-label={displayTitle}
      onClick={onCardClick}
      className="absolute inset-0 z-0"
    />
  ) : (
    href && (
      <Link
        href={href}
        aria-label={displayTitle}
        onPointerEnter={handleLinkIntent}
        onFocus={handleLinkIntent}
        className="absolute inset-0 z-0"
        // onClick={handleCardLinkClick}
      />
    )
  );

  const lastImageIndex = imageList.length - 1;
  const hasChatCount = typeof chatCount === "number";
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [pointerStartX, setPointerStartX] = useState<number | null>(null);
  const [isLastActionVisible, setIsLastActionVisible] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });
  const isLastImageSlideActive = currentImgIndex === lastImageIndex;

  // 세계관 상세 조회는 백엔드가 로그인 없이는 항상 401을 주므로, 비로그인 상태로
  // 들어가 날것의 에러 화면을 보기 전에 여기서 먼저 로그인 안내로 막습니다.
  // TODO: 임시 비활성화 — 필요 시 아래 주석을 해제하고 Link의 onClick에 다시 연결합니다.
  // const handleCardLinkClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
  //   if (isLoggedIn) return;
  //   if (event.button !== 0) return;
  //   if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  //
  //   event.preventDefault();
  //   openDialog("LOGIN_REQUIRED", {
  //     label: "dialog.loginRequired.title",
  //     description: "dialog.loginRequired.description",
  //     onConfirm: () => openModal("LOGIN", { triggerRef: undefined }),
  //   });
  // };

  // 이미지 슬라이드는 L 사이즈 카드만 쓴다. 다른 사이즈는 이미지가 여러 장이어도
  // 첫 장만 보여주고 넘기는 인터랙션은 필요 없다.
  const handleIndicatorClick = (event: React.MouseEvent, index: number) => {
    event.preventDefault();
    event.stopPropagation();
    setIsLastActionVisible(false);
    emblaApi?.scrollTo(index);
  };

  const handleActionIndicatorClick = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsLastActionVisible(true);
  };

  const syncSelectedSlide = useCallback(() => {
    if (!emblaApi) return;

    setCurrentImgIndex(emblaApi.selectedScrollSnap());
    setIsLastActionVisible(false);
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi || size !== "L") return;

    emblaApi.on("select", syncSelectedSlide);
    emblaApi.on("reInit", syncSelectedSlide);

    return () => {
      emblaApi.off("select", syncSelectedSlide);
      emblaApi.off("reInit", syncSelectedSlide);
    };
  }, [emblaApi, size, syncSelectedSlide]);

  const handlePointerDown = (event: React.PointerEvent) => {
    if (size !== "L") return;
    setPointerStartX(event.clientX);
  };

  const handlePointerUp = (event: React.PointerEvent) => {
    if (size !== "L" || pointerStartX === null) return;

    const swipeDistance = pointerStartX - event.clientX;

    // L 카드 마지막 이미지에서 한 번 더 오른쪽으로 밀면 프로필 CTA 오버레이를 보여줍니다.
    if (isLastImageSlideActive && swipeDistance > LAST_SWIPE_THRESHOLD) {
      setIsLastActionVisible(true);
    }

    setPointerStartX(null);
  };

  if (size === "L") {
    return (
      <article
        className={cn(
          "relative isolate inline-flex cursor-pointer flex-col items-center justify-end bg-scrim active:cursor-grab",
          fluid ? fluidOverride.wrapper : config.wrapper,
        )}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        {/* 나머지 컨트롤(인디케이터, 프로필 보기 CTA)과 형제로 깔리는 stretched link입니다.
            <a> 안에 <button>을 중첩시키지 않으면서도 카드 전체를 클릭 가능하게 합니다. */}
        {cardCover}

        {statusChipElement}

        {hasChatCount && (
          <ChatCountBadge
            chatCount={chatCount}
            variant="floating"
            textClassName="body-5"
          />
        )}

        {editBadge}

        {/* Embla viewport: 소수점 너비 카드에서 다음 슬라이드가 1px 보이는 현상을 clip-path로 보정합니다. */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl bg-scrim [clip-path:inset(0_1px_0_0_round_16px)]"
          ref={emblaRef}
        >
          <div className="flex h-full w-full">
            {imageList.map((image, index) => (
              <div
                key={`${image}-${index}`}
                className="relative h-full w-full min-w-0 flex-[0_0_100%] overflow-hidden bg-scrim"
              >
                <ResourceImage
                  className={cn("object-cover object-top", statusDimClassName)}
                  src={image}
                  alt={t("imageAlt", { title: displayTitle, index: index + 1 })}
                  fill
                  // 열 계약(CARD_COLUMNS_CLASS)과 맞춘다: 1열 → 2열 → 3열(1200px에서 389px).
                  sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 400px"
                />
              </div>
            ))}
          </div>
        </div>

        {statusOverlayElement}

        <LastImageActionOverlay isVisible={isLastActionVisible} />

        <div className="pointer-events-none relative z-10 flex h-36 self-stretch flex-col items-start justify-end gap-1 bg-[linear-gradient(180deg,rgba(0,0,0,0)_0%,rgba(0,0,0,0.4)_20%,rgba(0,0,0,0.8)_100%)] px-4 pb-5 pt-6">
          <div className="flex self-stretch flex-col items-start justify-start gap-1">
            <TitleLine
              title={displayTitle}
              titleClassName="title-3 text-overlay-font"
              icon={titleIcon}
            />
            <p className="body-6 line-clamp-1 text-overlay-font/70">
              {displayDescription}
            </p>
          </div>

          <SlideIndicators
            imageCount={imageList.length}
            currentIndex={currentImgIndex}
            variant="large"
            forceImageInactive={isLastActionVisible}
            onImageSelect={handleIndicatorClick}
            onActionSelect={handleActionIndicatorClick}
            isActionActive={isLastActionVisible}
          />
        </div>
      </article>
    );
  }

  return (
    <article
      className={cn(
        "group relative isolate inline-flex cursor-pointer flex-col items-start justify-start",
        fluid ? fluidOverride.wrapper : config.wrapper,
      )}
    >
      {/* 나머지 컨트롤(인디케이터)과 형제로 깔리는 stretched link입니다.
          <a> 안에 <button>을 중첩시키지 않으면서도 카드 전체를 클릭 가능하게 합니다. */}
      {cardCover}

      {editBadge}

      {statusChipElement}

      <div
        className={cn(
          "pointer-events-none relative overflow-hidden bg-scrim",
          fluid ? fluidOverride.imageArea : config.imageArea,
        )}
      >
        <ResourceImage
          className={cn(
            "origin-top object-cover object-top transition-transform group-hover:scale-110",
            statusDimClassName,
          )}
          src={imageList[0]}
          alt={t("imageAlt", { title: displayTitle, index: 1 })}
          fill
          // 6열 기준 1200px에서 187px. 예전 33vw는 실제 표시 폭의 두 배가 넘는 이미지를 받아왔다.
          sizes="(max-width: 447px) 45vw, (max-width: 895px) 30vw, (max-width: 1279px) 20vw, 240px"
        />

        {/* 이미지를 받지 못하면 ResourceImage 가 이 자리에 기본 이미지를 깐다 — 상태 오버레이(z-10)는 그 위에 그대로 얹힌다. */}
        {statusOverlayElement}

        {typeof rank === "number" && (
          <span className="display-1 pointer-events-none absolute bottom-3 left-3 leading-none text-overlay-font [text-shadow:0px_4px_6.7px_rgba(0,0,0,0.4)]">
            {rank}
          </span>
        )}
      </div>

      <div
        className={cn(
          "pointer-events-none flex w-full flex-col items-start justify-start self-stretch",
          config.infoArea,
          tagList && "gap-0.5",
        )}
      >
        <TitleLine
          title={displayTitle}
          titleClassName={config.title}
          icon={titleIcon}
        />

        <p className={cn("line-clamp-1 self-stretch", config.desc)}>
          {displayDescription}
        </p>

        {tagList && (
          <TagList
            tags={orderedTagList}
            selectedTagSet={selectedTagSet}
            currentTag={currentTag}
          />
        )}

        <div className="inline-flex min-w-0 max-w-full items-center justify-start gap-1">
          {/* 등급이 있는 제작자는 '@' 자리에 등급 뱃지를 단다. */}
          {!isAdopted && creatorTier && (
            <CreatorTierBadge tier={creatorTier} size={14} />
          )}
          {/* 인수 캐릭터는 제작자 이름을 적지 않는다. 자리는 남겨 다른 카드와 높이를 맞춘다. */}
          <span
            aria-hidden={isAdopted || undefined}
            className={cn("line-clamp-1", config.creatorName, isAdopted && "invisible")}
          >
            {isAdopted ? "@" : creatorTier ? creatorName : `@ ${creatorName}`}
          </span>
        </div>

        {hasChatCount && (
          <ChatCountBadge
            chatCount={chatCount}
            variant="inline"
            textClassName={config.chatCount}
            iconClassName={config.chatCountIcon}
          />
        )}
      </div>
    </article>
  );
};

export default React.memo(CharacterCard);
