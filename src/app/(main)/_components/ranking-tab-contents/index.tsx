"use client";

import { useTranslations } from "next-intl";
import { useRankingQuery } from "@/api/ranking/getRanking";
import { CharacterCardSkeleton } from "@/components/character/character-card/CharacterCardSkeleton";
import QueryStateBoundary from "@/components/state/QueryStateBoundary";
import CharacterCard from "@/components/character/character-card";
import CardGrid from "@/components/character/character-card/CardGrid";
import { useQueryParamOption } from "@/hooks/navigation/useQueryParamOption";
import RankingHeader from "./_components/RankingHeader";
import {
  PERIOD_IDS,
  PERIOD_TO_API,
  RANKING_SORTS,
  SORT_TO_API,
} from "./_components/rankingFilters";

const PAGE_SIZE = 24;

const RankingTabContents = () => {
  const t = useTranslations();

  // 기간·정렬 둘 다 URL 에 둔다 — 새로고침해도, 링크를 넘겨도 같은 화면이 나와야 한다.
  const [periodId] = useQueryParamOption("period", PERIOD_IDS, "live");
  const [sort, setSort] = useQueryParamOption("sort", RANKING_SORTS, "chats");

  const { data, isPending, isPlaceholderData, isError, error, refetch } = useRankingQuery({
    period: PERIOD_TO_API[periodId],
    sort: SORT_TO_API[sort],
    scope: "ALL",
    size: PAGE_SIZE,
  });

  const items = data?.content ?? [];

  return (
    <div className="flex w-full flex-col gap-5 pt-5">
      <RankingHeader sort={sort} onSortChange={setSort} />

      <QueryStateBoundary
        isPending={isPending}
        isError={isError}
        error={error}
        isEmpty={items.length === 0}
        emptyMood="peek"
        emptyMessage={t("rankingPage.empty")}
        onRetry={refetch}
        pendingFallback={
          <CardGrid size="S">
            {Array.from({ length: 8 }).map((_, index) => (
              <CharacterCardSkeleton
                key={`rank-skeleton-${index}`}
                size="S"
                fluid
              />
            ))}
          </CardGrid>
        }
      >
        <CardGrid size="S" isStale={isPlaceholderData}>
          {items.map(({ rank, card }) => (
            <CharacterCard
              key={card.universeId}
              size="S"
              fluid
              rank={rank}
              title={card.title}
              description={card.description}
              creatorName={card.creator.nickname}
              creatorTier={card.creator.tier}
              isAdopted={card.creator.adopted}
              chatCount={card.chatCount}
              images={card.images}
              isNew={card.isNew}
              isOfficial={card.isOfficial}
              adult={card.adult}
              href={`/characters/${card.universeId}`}
            />
          ))}
        </CardGrid>
      </QueryStateBoundary>
    </div>
  );
};

export default RankingTabContents;
