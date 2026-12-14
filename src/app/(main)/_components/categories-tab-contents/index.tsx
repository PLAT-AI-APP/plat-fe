"use client";

import {
  type SetStateAction,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useHashtagListQuery } from "@/api/hashtag/getHashtagList";
import {
  type CategoryCardItem,
  type CategorySort,
  MAX_CATEGORY_TAGS,
  useCategorySearchInfiniteQuery,
} from "@/api/search/getCategorySearch";
import Tag from "@/icons/Tag";
import { useMediaQuery } from "@/hooks/dom/useMediaQuery";
import { TABLET_MAX_WIDTH_QUERY } from "@/constants/layout";
import { useAdultMode } from "@/hooks/data/useAdultAccess";
import { useInfiniteList } from "@/hooks/data/useInfiniteList";
import { useQueryParamOption } from "@/hooks/navigation/useQueryParamOption";
import { buildSearchHref, navigateShallow } from "@/lib/shallowUrl";
import CharacterCard from "@/components/character/character-card";
import CardGrid from "@/components/character/character-card/CardGrid";
import { CharacterCardSkeleton } from "@/components/character/character-card/CharacterCardSkeleton";
import InfiniteQueryBoundary from "@/components/state/InfiniteQueryBoundary";
import SearchResultSort, { SORT_OPTIONS } from "./_components/SearchResultSort";
import TagSidebar from "./_components/tag-sidebar";
import CharacterCreatePrompt from "./_components/CharacterCreatePrompt";

const PAGE_SIZE = 24;
const NEXT_PAGE_SKELETON_COUNT = 4;
const SORT_IDS = SORT_OPTIONS.map((option) => option.id);

/** 주소의 `tags=1,2` 를 서버가 받을 수 있는 태그 id 목록으로 좁힌다(숫자 id, 중복 없이, 상한까지). */
const parseTagIds = (value: string | null): string[] =>
  [...new Set((value ?? "").split(",").filter((id) => /^\d+$/.test(id)))].slice(
    0,
    MAX_CATEGORY_TAGS,
  );

interface CategoryCharacterCardProps {
  card: CategoryCardItem;
  selectedTagIds: string[];
}

const CategoryCharacterCard = memo(({ card, selectedTagIds }: CategoryCharacterCardProps) => {
  // 카드 데이터가 유지되는 동안 태그 이름 배열도 재사용해 CharacterCard 메모화 보존
  const tagList = useMemo(() => card.tags.map((tag) => tag.name), [card.tags]);
  // 사이드바는 id 로 고르지만 카드는 라벨을 그리므로, 고른 id 와 일치하는 태그의 라벨만 강조 대상으로 넘긴다.
  const selectedTags = useMemo(() => {
    if (selectedTagIds.length === 0) return undefined;
    const selectedIdSet = new Set(selectedTagIds);
    return card.tags
      .filter((tag) => selectedIdSet.has(tag.tagId))
      .map((tag) => tag.name);
  }, [card.tags, selectedTagIds]);

  return (
    <CharacterCard
      size="S"
      fluid
      title={card.title}
      description={card.description}
      creatorName={card.creator.nickname}
      creatorTier={card.creator.tier}
      isAdopted={card.creator.adopted}
      chatCount={card.chatCount}
      images={card.images}
      tagList={tagList}
      selectedTags={selectedTags}
      isNew={card.isNew}
      isOfficial={card.isOfficial}
      adult={card.adult}
      href={`/characters/${card.universeId}`}
    />
  );
});

CategoryCharacterCard.displayName = "CategoryCharacterCard";

const CategoriesTabContents = () => {
  const t = useTranslations("categoriesPage");
  // 태그와 정렬은 주소에 둡니다 — 상세페이지에 다녀와도 고른 조건이 남아야 합니다.
  // 고른 태그는 서버가 받는 id 로 들고 다닙니다 — 라벨은 언어에 따라 바뀝니다.
  const tagsParam = useSearchParams().get("tags");
  const [sort, setSort] = useQueryParamOption<CategorySort>("sort", SORT_IDS, "CHAT");

  // 사이드바에 없는 태그(주소에 직접 넣은 번호, 19 설정을 꺼서 사라진 성인 태그)는 조건에서 뺀다.
  const adultMode = useAdultMode();
  const { data: hashtagList } = useHashtagListQuery();
  const selectedTagIds = useMemo(() => {
    const tagIds = parseTagIds(tagsParam);
    // 태그 목록을 받기 전에는 가릴 수 없어 주소의 값을 그대로 쓴다.
    if (!hashtagList) return tagIds;

    const visibleTagIds = new Set(
      hashtagList.tags
        .filter((tag) => adultMode || !tag.isAdult)
        .map((tag) => tag.id),
    );
    return tagIds.filter((tagId) => visibleTagIds.has(tagId));
  }, [tagsParam, adultMode, hashtagList]);

  const handleSelectedTagIdsChange = useCallback(
    (action: SetStateAction<string[]>) => {
      const next = typeof action === "function" ? action(selectedTagIds) : action;
      navigateShallow(
        buildSearchHref({ tags: next.length > 0 ? next.join(",") : null }),
        "replace",
      );
    },
    [selectedTagIds],
  );

  const [isHydrated, setIsHydrated] = useState(false);
  // 태블릿 폭에서는 300px 고정폭 사이드바가 카드 그리드를 압박하므로 인라인
  // 배치 대신 토글로 열고 닫는 오버레이 패널로 전환합니다.
  const isTablet = useMediaQuery(TABLET_MAX_WIDTH_QUERY);
  const [isTagSidebarOpen, setIsTagSidebarOpen] = useState(false);

  // 고른 태그 중 하나라도 가진 세계관이 많이 맞은 순으로 내려옵니다(같은 수 안에서는 정렬 기준 순).
  // 태그를 하나도 안 고르면 전체가 내려옵니다.
  const {
    data,
    isPending,
    isPlaceholderData,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useCategorySearchInfiniteQuery({
    tagIds: selectedTagIds,
    sort,
    size: PAGE_SIZE,
  });

  const {
    items,
    hasItems,
    totalCount = 0,
    sentinelRef,
  } = useInfiniteList({
    data,
    // 앞 조건의 목록을 보여 주는 동안에는 그 목록의 다음 쪽을 부르지 않는다.
    hasNextPage: hasNextPage && !isPlaceholderData,
    isFetchingNextPage,
    fetchNextPage,
  });

  useEffect(() => {
    // 포털 렌더링은 hydration 이후로 미뤄 서버/클라이언트 초기 HTML을 맞춥니다.
    const frameId = requestAnimationFrame(() => setIsHydrated(true));

    return () => cancelAnimationFrame(frameId);
  }, []);

  const sidebarRoot = isHydrated
    ? document.getElementById("categories-tag-sidebar-root")
    : null;

  return (
    <>
      <div className="flex flex-col gap-12 w-full mt-6 bg-darker">
        {/* 검색결과 */}
        <div className="flex-1 flex flex-col gap-7 justify-start">
          {/* 제목 + 태그 버튼 + 정렬 4개가 한 줄이라, 좁은 화면에서는 제목이
              "검 / 색 / 결 / 과" 로 한 글자씩 쪼개지고 정렬은 화면 밖으로 나갔다. */}
          <header className="heading-3R flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="shrink-0">
              {t("searchResults")}{" "}
              <span className="heading-3">
                {t("resultCount", { count: totalCount })}
              </span>
            </p>

            <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">
              {/* 보일지는 CSS(lg:hidden)로 정한다. JS 로 폭을 재서 그리면 서버 HTML 에는 없다가
                  하이드레이션 뒤에 끼어들어 정렬 버튼을 옆으로 밀었다. */}
              <button
                type="button"
                onClick={() => setIsTagSidebarOpen(true)}
                className="body-5 flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-main px-3 py-2 text-font-1 transition-colors hover:bg-btn-hover lg:hidden"
              >
                <Tag className="size-4 shrink-0" />
                {t("tagFilter")}
              </button>
              <SearchResultSort value={sort} onChange={setSort} />
            </div>
          </header>

          <InfiniteQueryBoundary
            isPending={isPending}
            isError={isError}
            error={error}
            hasItems={hasItems}
            isEmpty={items.length === 0}
            isFetchingNextPage={isFetchingNextPage}
            emptyMood="peek"
            emptyMessage={t("empty")}
            onRetry={refetch}
            onRetryNextPage={fetchNextPage}
            pendingFallback={
              <CardGrid size="S">
                {Array.from({ length: 8 }).map((_, index) => (
                  <CharacterCardSkeleton
                    key={`category-skeleton-${index}`}
                    size="S"
                    fluid
                  />
                ))}
              </CardGrid>
            }
          >
            <CardGrid size="S" isStale={isPlaceholderData}>
              {items.map((card) => (
                <CategoryCharacterCard
                  key={card.universeId}
                  card={card}
                  selectedTagIds={selectedTagIds}
                />
              ))}
              {isFetchingNextPage &&
                Array.from({ length: NEXT_PAGE_SKELETON_COUNT }).map((_, index) => (
                  <CharacterCardSkeleton
                    key={`category-next-skeleton-${index}`}
                    size="S"
                    fluid
                  />
                ))}
            </CardGrid>
            <div ref={sentinelRef} aria-hidden="true" className="h-px" />
          </InfiniteQueryBoundary>
        </div>

        <CharacterCreatePrompt />
      </div>

      {sidebarRoot &&
        createPortal(
          <TagSidebar
            selectedTagIds={selectedTagIds}
            onSelectedTagIdsChange={handleSelectedTagIdsChange}
            isOverlay={isTablet}
            isOpen={isTagSidebarOpen}
            onClose={() => setIsTagSidebarOpen(false)}
          />,
          sidebarRoot,
        )}
    </>
  );
};

export default CategoriesTabContents;
