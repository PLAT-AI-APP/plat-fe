"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { authAxios, axiosInstance } from "..";
import { AppError, PageWith } from "@/type/api";
import { getNextPageNumber } from "@/lib/pagination";
import { useAuthStore } from "@/store/useAuthStore";
import { useLocaleStore } from "@/store/useLocaleStore";
import { Tendency, useTendencyStore } from "@/store/useTendencyStore";
import { useAuthReady } from "@/hooks/data/useAuthReady";
import type { CardCreator, LikableCard } from "@/type/card";
import { useAdultMode } from "@/hooks/data/useAdultAccess";
import { searchQueryKeys } from "./queryKeys";

/** 대화량순=누적 대화 수, 최신순=등록순. 서버 CategorySort 와 같은 값입니다. */
export type CategorySort = "CHAT" | "LATEST";

/** 서버가 태그를 최대 5개까지만 받습니다(초과하면 400). 태그 사이드바의 선택 상한과 같은 값입니다. */
export const MAX_CATEGORY_TAGS = 5;

export type CategoryCardCreator = CardCreator;

/** 카테고리 검색 카드에만 실리는 태그. 화면에 그대로 찍히는 라벨(name)이다. */
export interface CategoryCardTag {
  tagId: string;
  name: string;
  /** 성인 태그 */
  adult?: boolean;
}

/**
 * 백엔드 BaseCard + tags. 랭킹·찜 목록과 같은 모양에 태그만 더 실려 온다.
 * 로그인하지 않았으면 liked는 항상 false
 */
export type CategoryCardItem = LikableCard & { tags: CategoryCardTag[] };

interface GetCategorySearchParams {
  /** 고른 태그 id. 하나라도 가진 세계관이 많이 맞은 순으로 나오므로 더할수록 결과가 넓어집니다. */
  tagIds?: string[];
  sort?: CategorySort;
  tendency?: Tendency;
  page?: number;
  size?: number;
}

const getCategorySearch = async (
  {
    tagIds = [],
    sort = "CHAT",
    tendency = "ALL",
    page = 0,
    size = 24,
  }: GetCategorySearchParams,
  authenticated: boolean,
) => {
  // 로그인 상태면 찜 여부가 채워져 내려오므로 토큰을 실어 보냅니다.
  const client = authenticated ? authAxios : axiosInstance;
  const response = await client.get<PageWith<CategoryCardItem>>(
    "/search/category",
    {
      params: {
        // 서버는 반복 파라미터도 받지만, 축약 표기(tagIds=1,2)가 URL 을 짧게 만듭니다.
        ...(tagIds.length > 0 ? { tagIds: tagIds.join(",") } : {}),
        sort,
        tendency,
        page,
        size,
      },
    },
  );

  return response.data;
};

/** 카테고리(태그) 검색. 태그를 하나도 안 고르면 조건 없이 전체가 내려옵니다. */
export const useCategorySearchInfiniteQuery = (
  params: Omit<GetCategorySearchParams, "page"> = {},
) => {
  const isAuthReady = useAuthStore((state) => state.isAuthReady);
  const authenticated = useAuthReady();
  // 언어가 바뀌면 Accept-Language 헤더로 나가는 응답도 달라지므로 캐시 키에 반영합니다.
  const locale = useLocaleStore((state) => state.locale);
  // 성향이 바뀌면 목록도 달라지므로 캐시를 분리합니다.
  const tendency = useTendencyStore((state) => state.tendency);
  // 19 토글·성인인증이 바뀌면 서버가 섞어 주는 결과도 달라진다.
  const adultMode = useAdultMode();

  return useInfiniteQuery<PageWith<CategoryCardItem>, AppError>({
    queryKey: searchQueryKeys.category({
      locale,
      authenticated,
      adultMode,
      tendency,
      tagIds: params.tagIds ?? [],
      sort: params.sort,
      size: params.size,
    }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      getCategorySearch(
        { ...params, tendency, page: pageParam as number },
        authenticated,
      ),
    getNextPageParam: getNextPageNumber,
    // 로그인 여부가 정해지기 전에 부르면 찜 여부 없는 응답이 캐시에 남습니다.
    enabled: isAuthReady,
    staleTime: 1000 * 60,
    // 정렬·태그를 바꿀 때 목록이 통째로 스켈레톤으로 돌아가지 않고, 새 목록이 올 때까지 이전 목록을 둔다.
    placeholderData: keepPreviousData,
  });
};
