"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import dayjs from "@/lib/dayjs";
import { cn } from "@/lib/utils";
import { useFadeInAfterLoading } from "@/hooks/common/useFadeInAfterLoading";
import { usePageTitle } from "@/hooks/common/usePageTitle";
import { useChatStartReviewGuard } from "@/hooks/data/useChatStartReviewGuard";
import { useModalStore } from "@/store/useModalStore";
import { usePreloadModalsWhenIdle } from "@/hooks/common/usePreloadModalsWhenIdle";
import { useFillViewerName } from "@/hooks/data/useFillViewerName";
import { fillCharacterDetailText } from "@/lib/fillCharacterText";
import { useUniverseCommentsInfiniteQuery } from "@/api/comment/getUniverseComments";
import {
  adaptUniverseDetailToCharacterDetail,
  useUniverseDetailQuery,
} from "@/api/universe/getUniverseDetail";
import { ErrorState } from "@/components/state";
import AdultGate from "@/components/adult/AdultGate";
import { isAdultRestrictedError } from "@/lib/adultAccess";
import SkeletonCharacterDetail from "@/components/skeleton/SkeletonCharacterDetail";
import CommentsPanel from "./_components/CommentsPanel";
import DetailTabs, { CharacterDetailTab } from "./_components/DetailTabs";
import ScenarioPanel from "./_components/ScenarioPanel";
import SettingsPanel from "./_components/SettingsPanel";
import SidebarSummary from "./_components/SidebarSummary";
import ImageLightbox, {
  type LightboxImage,
} from "@/components/image/ImageLightbox";

interface CharacterDetailContentProps {
  characterId: string;
}

/** 문서 위에 떠 있는 헤더의 높이(tokens.css 의 --header-height). */
const getHeaderHeight = () =>
  Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(
      "--header-height",
    ),
  ) || 0;

const CharacterDetailContent = ({
  characterId,
}: CharacterDetailContentProps) => {
  const {
    data: universe,
    error,
    isError,
    isPending,
    refetch,
  } = useUniverseDetailQuery(characterId);
  // 인증 확인 전에는 쿼리가 꺼져 있어 isLoading 이 false 다. 데이터가 없으면 로딩으로 본다.
  const isLoading = isPending && !isError;
  const fadeInClassName = useFadeInAfterLoading(isLoading);
  const fillViewerName = useFillViewerName();
  // 이 화면은 보여 주기만 하므로 여기서 한 번에 {{user}} 를 채워 아래로 내린다.
  const character = useMemo(
    () =>
      universe
        ? fillCharacterDetailText(
            adaptUniverseDetailToCharacterDetail(universe),
            fillViewerName,
          )
        : undefined,
    [universe, fillViewerName],
  );
  // CommentsPanel도 같은 쿼리를 구독하므로 react-query 캐시를 공유해 요청이 중복되지 않는다.
  // 세계관을 받은 뒤에만 부른다 — 성인 세계관 게이트처럼 상세가 막힌 화면에서 댓글까지 403 을 받지 않게.
  const { data: commentsData } = useUniverseCommentsInfiniteQuery(
    universe ? characterId : undefined,
  );
  const commentsCount = commentsData?.pages[0]?.page.totalElements ?? 0;
  const t = useTranslations("characterDetail");
  const pageTitleT = useTranslations("pageTitles");
  // 탭 제목은 서버 metadata 와 같이 캐릭터 이름이다. 상세가 막혔거나 없으면 기본 문구를 보인다.
  usePageTitle(
    character?.characterName ||
      character?.title ||
      (isError ? pageTitleT("characterDetail") : undefined),
  );
  const openModal = useModalStore((state) => state.openModal);
  // 이 화면의 주 버튼인 "대화 시작" 모달을 미리 받아 둔다.
  usePreloadModalsWhenIdle(["CHATTING_START"]);
  const guardChatStart = useChatStartReviewGuard();
  const [currentTab, setCurrentTab] = useState<CharacterDetailTab>("settings");
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  // 썸네일을 눌러 크게 보고 있는 이미지 번호. null 이면 닫혀 있다.
  const [lightbox, setLightbox] = useState<{
    images: LightboxImage[];
    index: number;
  } | null>(null);
  const settingsRef = useRef<HTMLElement>(null);
  const scenarioRef = useRef<HTMLElement>(null);
  const commentsRef = useRef<HTMLElement>(null);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const sectionRefs = useMemo(
    () => ({
      settings: settingsRef,
      scenario: scenarioRef,
      comments: commentsRef,
    }),
    [],
  );
  const currentScenario = character?.scenarios[0];
  const handleTabChange = useCallback(
    (tab: CharacterDetailTab, targetId: string) => {
      const targetSection = document.getElementById(targetId);

      if (!targetSection) return;

      if (programmaticScrollTimeoutRef.current) {
        clearTimeout(programmaticScrollTimeoutRef.current);
      }

      // hash 기본 이동은 navigation guard와 충돌할 수 있어 문서 스크롤을 직접 옮깁니다.
      // 고정 헤더가 위를 덮으므로 그 높이만큼 더 띄웁니다.
      const targetTop =
        targetSection.getBoundingClientRect().top +
        window.scrollY -
        getHeaderHeight() -
        72;

      isProgrammaticScrollRef.current = true;
      setCurrentTab(tab);
      window.scrollTo({ top: targetTop, behavior: "smooth" });
      programmaticScrollTimeoutRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 700);
    },
    [],
  );

  useEffect(() => {
    // 스크롤 이벤트마다 위치를 여러 번 읽으면 레이아웃 계산이 반복된다. 한 프레임에 한 번만 잰다.
    let frameId = 0;

    const updateCurrentTab = () => {
      frameId = 0;
      if (isProgrammaticScrollRef.current) return;

      const root = document.documentElement;
      const isScrolledToBottom =
        window.scrollY + window.innerHeight >= root.scrollHeight - 2;

      if (isScrolledToBottom) {
        setCurrentTab("comments");
        return;
      }

      const containerTop = getHeaderHeight();
      const entries = Object.entries(sectionRefs) as [
        CharacterDetailTab,
        typeof settingsRef,
      ][];
      const activeSection = entries
        .map(([tab, ref]) => ({
          tab,
          top:
            (ref.current?.getBoundingClientRect().top ??
              Number.POSITIVE_INFINITY) - containerTop,
        }))
        .filter(({ top }) => top <= 120)
        .sort((a, b) => b.top - a.top)[0];

      if (activeSection) {
        setCurrentTab(activeSection.tab);
      }
    };

    const handleScroll = () => {
      if (!frameId) frameId = requestAnimationFrame(updateCurrentTab);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    updateCurrentTab();

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [sectionRefs]);

  useEffect(() => {
    return () => {
      if (programmaticScrollTimeoutRef.current) {
        clearTimeout(programmaticScrollTimeoutRef.current);
      }
    };
  }, []);

  if (isLoading) return <SkeletonCharacterDetail />;

  // 404(삭제된 캐릭터)와 5xx(서버 오류)를 같은 문구로 뭉개면 사용자가 무엇을 해야 할지 모른다.
  // ErrorState 는 서버가 준 사유를 그대로 보여주고, 재시도해 볼 값이 있을 때만 버튼을 낸다.
  // 성인 세계관인데 비로그인이거나 성인인증이 없다. 서버가 내용 없이 거절했으니 게이트만 그린다.
  if (isError && isAdultRestrictedError(error)) {
    return (
      <article className="flex w-full justify-center pb-16 pt-5">
        <div className="w-full max-w-(--content-max-width)">
          <AdultGate />
        </div>
      </article>
    );
  }

  if (isError) {
    return (
      <article className="flex w-full justify-center pb-16 pt-5">
        <div className="w-full max-w-(--content-max-width)">
          <ErrorState error={error} onRetry={refetch} />
        </div>
      </article>
    );
  }

  if (!character) {
    return (
      <article className="flex w-full justify-center pb-16 pt-5">
        <p className="body-3 text-font-2">{t("loadFailed")}</p>
      </article>
    );
  }

  const handleStartChat = () => {
    void guardChatStart({
      universeId: characterId,
      isOwner: character.editable,
      onAllowed: () =>
        openModal("CHATTING_START", {
          universeId: characterId,
          scenarioList: character.scenarios,
          currentScenario,
        }),
    });
  };

  // 이미지 선택은 왼쪽 썸네일과 중앙 슬라이드 버튼이 같은 상태를 공유하도록 상위에서 관리합니다.
  const selectedImage =
    selectedImageIndex < character.images.length
      ? character.images[selectedImageIndex]
      : undefined;
  const shouldShowImageCta = selectedImageIndex >= character.images.length;
  const handleSelectImage = (index: number) => {
    setSelectedImageIndex(index);
    setLightbox({ images: character.images, index });
  };
  const handleOpenMainImage = () => {
    setLightbox({
      images: [{ id: "main", url: character.mainImage }],
      index: 0,
    });
  };
  const moveSelectedImage = (direction: "previous" | "next") => {
    setSelectedImageIndex((prevIndex) => {
      const imageCount = character.images.length;

      if (imageCount === 0) return 0;

      return direction === "previous"
        ? Math.max(prevIndex - 1, 0)
        : Math.min(prevIndex + 1, imageCount);
    });
  };

  return (
    <article
      className={cn("flex w-full justify-center pb-16 pt-5", fadeInClassName)}
    >
      {/* 두 열이 되는 기준은 lg(1024px)가 아니라 "두 열이 실제로 들어가는 폭"이다.
          389px 요약 열 + 27px 간격 + 본문 최소 366px = 콘텐츠 782px, 사이드바와 좌우
          여백까지 더하면 900px. lg 로 두면 900~1023px 창에서 자리가 남는데도 한 줄로
          쌓여, 요약 열이 화면 폭을 그대로 먹었다. */}
      <div className="grid w-full max-w-(--content-max-width) grid-cols-1 gap-[27px] min-[900px]:grid-cols-[389px_minmax(0,782px)]">
        <SidebarSummary
          character={character}
          onSelectImage={handleSelectImage}
          onOpenMainImage={handleOpenMainImage}
          onStartChat={handleStartChat}
        />

        <main className="flex min-w-0 flex-col gap-6">
          <div className="sticky top-(--header-height) z-[1] bg-dark">
            <DetailTabs
              commentsCount={commentsCount}
              currentTab={currentTab}
              onChange={handleTabChange}
            />
          </div>

          <div className="flex flex-col gap-8">
            <section
              ref={settingsRef}
              id="character-detail-settings"
              className="scroll-mt-18"
            >
              <SettingsPanel
                character={character}
                isImageCtaVisible={shouldShowImageCta}
                onNextImage={() => moveSelectedImage("next")}
                onPreviousImage={() => moveSelectedImage("previous")}
                onStartChat={handleStartChat}
                selectedImage={selectedImage}
              />
            </section>
            <section
              ref={scenarioRef}
              id="character-detail-scenario"
              className="scroll-mt-18"
            >
              <ScenarioPanel character={character} />
            </section>
            <div className="flex justify-end gap-4">
              <span className="body-6 text-font-2">
                {t("createdAt", {
                  date: dayjs(character.createdAt).format("YY.MM.DD"),
                })}
              </span>
              <span className="body-6 text-font-2">
                {t("updatedAt", {
                  date: dayjs(character.updatedAt).format("YY.MM.DD"),
                })}
              </span>
            </div>
            <section
              ref={commentsRef}
              id="character-detail-comments"
              className="scroll-mt-18"
            >
              <CommentsPanel
                universeId={characterId}
                commentEnabled={character.commentEnabled}
                creatorId={character.creator.id ?? undefined}
              />
            </section>
          </div>
        </main>
      </div>
      {lightbox && (
        <ImageLightbox
          images={lightbox.images}
          index={lightbox.index}
          getAlt={(position) =>
            t("previewImageLabel", { title: character.title, index: position })
          }
          closeLabel={t("imageViewerClose")}
          previousLabel={t("previousImage")}
          nextLabel={t("nextImage")}
          onChangeIndex={(index) =>
            setLightbox((prev) => (prev ? { ...prev, index } : prev))
          }
          onClose={() => setLightbox(null)}
        />
      )}
    </article>
  );
};

export default CharacterDetailContent;
