"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import CharacterCard from "@/components/character/character-card";
import CardGrid from "@/components/character/character-card/CardGrid";
import { CharacterCardSkeleton } from "@/components/character/character-card/CharacterCardSkeleton";
import { QueryStateBoundary } from "@/components/state";
import ListErrorRow from "@/components/state/ListErrorRow";
import {
  SEARCH_MIN_KEYWORD_LENGTH,
  isSearchableKeyword,
  useSearchInfiniteQuery,
} from "@/api/search/getSearch";
import type { SearchCardItem } from "@/api/search/getSearch";
import { showAppToast } from "@/lib/toast";
import { useRecentSearch } from "@/hooks/search/useRecentSearch";
import { useInfiniteList } from "@/hooks/data/useInfiniteList";
import { useQueryParamOption } from "@/hooks/navigation/useQueryParamOption";
import { cn, formatStatCount } from "@/lib/utils";
import { useLocaleStore } from "@/store/useLocaleStore";
import SearchQueryBar from "./SearchQueryBar";
import UserResultCard from "./UserResultCard";
import PageTitle from "@/components/PageTitle";

interface SearchCardGridProps {
  items: SearchCardItem[];
  isLoading: boolean;
}

/** 검색 결과 카드 격자. */
const SearchCardGrid = ({ items, isLoading }: SearchCardGridProps) => (
  <CardGrid size="S">
    {isLoading
      ? Array.from({ length: 6 }).map((_, index) => (
          <CharacterCardSkeleton
            key={`card-skeleton-${index}`}
            size="S"
            fluid
          />
        ))
      : items.map((item) => (
          <CharacterCard
            key={item.universeId}
            size="S"
            fluid
            title={item.title}
            description={item.description}
            creatorName={item.creator.nickname}
            creatorTier={item.creator.tier}
            isAdopted={item.creator.adopted}
            chatCount={item.chatCount}
            images={item.images}
            isNew={item.isNew}
            isOfficial={item.isOfficial}
            adult={item.adult}
            href={`/characters/${item.universeId}`}
          />
        ))}
  </CardGrid>
);

const SEARCH_TABS = ["all", "character", "user"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];

interface ResultSectionProps {
  title: string;
  count?: number;
  /** 넘기면 "전체보기"를 둔다. 이미 한 가지만 보는 탭에서는 넘기지 않는다. */
  onViewAll?: () => void;
  children: React.ReactNode;
}

const ResultSection = ({
  title,
  count,
  onViewAll,
  children,
}: ResultSectionProps) => {
  const t = useTranslations();

  return (
    <section className="flex w-full flex-col gap-4">
      <header className="flex items-end justify-between gap-2">
        <div className="flex min-w-0 items-end gap-1">
          <h2 className="title-1 text-font-0">{title}</h2>
          {/* 개수는 서버가 센 총계입니다. 아직 못 받았으면 0건이라 단정하지 않고 비워 둡니다. */}
          {count !== undefined && (
            <span className="body-5 text-font-2">
              {t("categoriesPage.resultCount", { count })}
            </span>
          )}
        </div>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="body-5 shrink-0 text-font-2 transition-colors hover:text-font-1"
          >
            {t("characterShowcase.allView")}
          </button>
        )}
      </header>

      {children}
    </section>
  );
};

interface SearchResultsContentsProps {
  initialQuery: string;
}

const SearchResultsContents = ({
  initialQuery,
}: SearchResultsContentsProps) => {
  const t = useTranslations();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const { addKeyword, keywords, removeKeyword, clearAll } = useRecentSearch();
  // 탭은 주소에 둔다 — 카드를 보고 돌아와도 보던 탭이 남는다.
  const [activeTab, setActiveTab] = useQueryParamOption(
    "tab",
    SEARCH_TABS,
    "all",
  );
  const [queryDraft, setQueryDraft] = useState(initialQuery);

  // 탭 전환은 받아 둔 결과를 거르기만 하고, 한 가지만 보는 탭에서 바닥까지 내리면 다음 쪽을 부릅니다.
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
  } = useSearchInfiniteQuery({
    q: initialQuery,
  });

  // 주소창에 직접 짧은 검색어를 넣고 들어올 수 있습니다. 그때는 요청이 나가지 않으므로
  // 로딩 스켈레톤에 갇히지 않도록 여기서 따로 안내합니다.
  const isTooShort = !isSearchableKeyword(initialQuery);

  // 화면의 "캐릭터"는 서버가 주는 세계관(universes) 결과를 보여 준다. 사용자가 고르는 단위가 세계관이라
  // 서버의 characters 결과와 세계관 탭은 쓰지 않는다.
  const firstPage = data?.pages[0];
  const lastPage = data?.pages.at(-1);
  const universeCount = firstPage?.universes.page.totalElements;
  const userCount = firstPage?.users.page.totalElements;
  const isEmpty = universeCount === 0 && userCount === 0;

  const isCharacterTab = activeTab === "character";
  const isUserTab = activeTab === "user";

  // 응답 하나에 두 결과가 함께 오므로, 보고 있는 탭의 결과가 남았을 때만 다음 쪽을 부른다.
  const { items: characterItems, sentinelRef: characterSentinelRef } = useInfiniteList(
    {
      data: data && { pages: data.pages.map((page) => page.universes) },
      hasNextPage:
        hasNextPage && !isPlaceholderData && lastPage?.universes.page.hasNext,
      isFetchingNextPage,
      fetchNextPage,
    },
    { enabled: isCharacterTab },
  );
  const { items: userItems, sentinelRef: userSentinelRef } = useInfiniteList(
    {
      data: data && { pages: data.pages.map((page) => page.users) },
      hasNextPage:
        hasNextPage && !isPlaceholderData && lastPage?.users.page.hasNext,
      isFetchingNextPage,
      fetchNextPage,
    },
    { enabled: isUserTab },
  );

  // 전체 탭은 두 결과를 첫 쪽만 미리 보여 준다.
  const visibleUniverses = isCharacterTab
    ? characterItems
    : (firstPage?.universes.content ?? []);
  const visibleUsers = isUserTab
    ? userItems
    : (firstPage?.users.content ?? []);

  const handleViewAll = (tab: SearchTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  // 다른 검색어로 다시 진입했을 때(뒤로가기 등) 입력창도 함께 갱신합니다.
  useEffect(() => {
    setQueryDraft(initialQuery);
  }, [initialQuery]);

  const tabs: { key: SearchTab; label: string }[] = [
    { key: "all", label: t("searchResults.tabAll") },
    { key: "character", label: t("searchResults.tabCharacter") },
    { key: "user", label: t("searchResults.tabUser") },
  ];

  const showCharacters = activeTab === "all" || activeTab === "character";
  const showUsers = activeTab === "all" || activeTab === "user";

  const handleQuerySubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedQuery = queryDraft.trim();

    if (!trimmedQuery) {
      router.push("/search");
      return;
    }

    if (!isSearchableKeyword(trimmedQuery)) {
      showAppToast(
        "error",
        t("searchResults.minLength", { count: SEARCH_MIN_KEYWORD_LENGTH }),
      );
      return;
    }

    addKeyword(trimmedQuery);
    const tabQuery = activeTab === "all" ? "" : `&tab=${activeTab}`;
    router.push(`/search?q=${encodeURIComponent(trimmedQuery)}${tabQuery}`);
  };

  return (
    // 카드 6개(186.67px) + 간격 5개(16px) ≈ 1200px가 한 줄에 들어가도록
    // 좌우 패딩(px-9=72px)을 더한 폭으로 컨테이너를 잡습니다.
    <section className="flex w-full max-w-(--content-max-width) self-center flex-col gap-6 pt-5">
      <PageTitle messageKey="pageTitles.search" />

      <SearchQueryBar
        queryDraft={queryDraft}
        onQueryDraftChange={setQueryDraft}
        onSubmit={handleQuerySubmit}
        keywords={keywords}
        onKeywordClick={setQueryDraft}
        onKeywordRemove={removeKeyword}
        onClearAll={clearAll}
      />

      <div className="flex items-center gap-1 border-b border-main">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "flex w-21 flex-col items-center justify-center border-b-2 border-transparent p-2.5",
              activeTab === tab.key && "border-brand",
            )}
          >
            <span
              className={cn(
                "body-5 transition-colors",
                activeTab === tab.key ? "text-font-1" : "text-font-2",
              )}
            >
              {tab.label}
            </span>
          </button>
        ))}

        {/* 카테고리는 검색 결과 내 중첩 렌더링 대신 이미지가 있는 카테고리 페이지로 이동 */}
        <button
          type="button"
          onClick={() => router.push("/?tab=categories")}
          className="flex w-21 flex-col items-center justify-center border-b-2 border-transparent p-2.5"
        >
          <span className="body-5 text-font-2">
            {t("searchResults.tabCategory")}
          </span>
        </button>
      </div>

      <div
        // 앞 검색의 결과를 보여 주는 동안은 흐리게 해 새 결과를 받는 중임을 알린다.
        aria-busy={isPlaceholderData || undefined}
        className={cn(
          "flex w-full flex-col gap-12 pb-20 transition-opacity",
          isPlaceholderData && "opacity-50",
        )}
      >
        <QueryStateBoundary
          isPending={false}
          isEmpty={isTooShort || isEmpty}
          emptyMood="search"
          emptyMessage={
            isTooShort
              ? t("searchResults.minLength", {
                  count: SEARCH_MIN_KEYWORD_LENGTH,
                })
              : t("searchResults.empty")
          }
          // 다음 쪽만 실패한 것이면 받아 둔 결과는 두고 아래에 한 줄로 알린다.
          isError={isError && !data}
          error={error}
          onRetry={() => refetch()}
        >
          {showCharacters && (
            <ResultSection
              title={t("searchResults.tabCharacter")}
              count={universeCount}
              onViewAll={
                activeTab === "all"
                  ? () => handleViewAll("character")
                  : undefined
              }
            >
              <SearchCardGrid items={visibleUniverses} isLoading={isPending} />
              {isCharacterTab && (
                <div
                  ref={characterSentinelRef}
                  aria-hidden="true"
                  className="h-px"
                />
              )}
            </ResultSection>
          )}

          {showUsers && (
            <ResultSection
              title={t("searchResults.tabUser")}
              count={userCount}
              onViewAll={
                activeTab === "all" ? () => handleViewAll("user") : undefined
              }
            >
              <CardGrid columns={3}>
                {visibleUsers.map((user) => (
                  <UserResultCard
                    key={user.userId}
                    user={{
                      userId: user.userId,
                      nickname: user.nickname,
                      profileImageUrl: user.profileImageUrl,
                      followerCount: user.followerCount,
                      chatVolumeLabel: formatStatCount(user.chatCount, locale),
                      isFollowing: user.following,
                    }}
                  />
                ))}
              </CardGrid>
              {isUserTab && (
                <div
                  ref={userSentinelRef}
                  aria-hidden="true"
                  className="h-px"
                />
              )}
            </ResultSection>
          )}
          {isError && data && (
            <ListErrorRow
              error={error}
              onRetry={() => fetchNextPage()}
              isRetrying={isFetchingNextPage}
            />
          )}
        </QueryStateBoundary>
      </div>
    </section>
  );
};

export default SearchResultsContents;
