"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { authAxios, axiosInstance } from "..";
import { AppError, PageWith } from "@/type/api";
import { useAuthStore } from "@/store/useAuthStore";
import { useLocaleStore } from "@/store/useLocaleStore";
import { useAuthReady } from "@/hooks/data/useAuthReady";
import type { BaseCard, CardCreator } from "@/type/card";
import { useAdultMode } from "@/hooks/data/useAdultAccess";
import { searchQueryKeys } from "./queryKeys";

/**
 * 검색어 최소 길이. 서버도 같은 값으로 막습니다(SearchPolicy.MIN_KEYWORD_LENGTH).
 * 한 글자는 걸리는 것이 너무 많아 고르는 데 도움이 되지 않습니다.
 */
export const SEARCH_MIN_KEYWORD_LENGTH = 2;

/** 보낼 수 있는 검색어인지. 앞뒤 여백은 길이에서 빼고 셉니다. */
export const isSearchableKeyword = (keyword: string) =>
  keyword.trim().length >= SEARCH_MIN_KEYWORD_LENGTH;

export type SearchCardCreator = CardCreator;

/** 캐릭터·세계관 결과가 같은 모양이라 카드 컴포넌트를 그대로 공유합니다. */
export type SearchCardItem = BaseCard;

export interface SearchUserItem {
  userId: string;
  nickname: string;
  profileImageUrl: string | null;
  followerCount: number;
  /** 그 유저가 만든 세계관들의 대화 수 합계 */
  chatCount: number;
  /** 로그인하지 않았으면 항상 false */
  following: boolean;
}

export interface SearchResponse {
  characters: PageWith<SearchCardItem>;
  universes: PageWith<SearchCardItem>;
  users: PageWith<SearchUserItem>;
}

interface GetSearchParams {
  q: string;
  page?: number;
  size?: number;
}

const getSearch = async (
  { q, page = 0, size = 9 }: GetSearchParams,
  authenticated: boolean,
) => {
  // 로그인 상태면 팔로우 여부가 채워져 내려오므로 토큰을 실어 보냅니다.
  const client = authenticated ? authAxios : axiosInstance;
  const response = await client.get<SearchResponse>("/search", {
    params: { q, page, size },
  });

  return response.data;
};

/** 한 응답에 세 결과가 같은 쪽 번호로 실리므로, 어느 하나라도 남았으면 다음 쪽이 있다. */
const getNextSearchPage = ({ universes, users }: SearchResponse) =>
  universes.page.hasNext || users.page.hasNext
    ? universes.page.number + 1
    : null;

/**
 * 키워드 검색. 캐릭터·세계관·유저를 한 번에 받아 화면이 탭으로 나눠 그립니다.
 *
 * 탭 전환은 다시 부르지 않고 받아 둔 결과를 거르기만 합니다. 다음 쪽은 탭 안에서 바닥까지
 * 내렸을 때만 부릅니다(같은 검색어는 서버가 한 시간에 한 번만 집계합니다).
 */
export const useSearchInfiniteQuery = (
  params: Omit<GetSearchParams, "page">,
) => {
  const isAuthReady = useAuthStore((state) => state.isAuthReady);
  const authenticated = useAuthReady();
  // 언어가 바뀌면 Accept-Language 헤더로 나가는 응답도 달라지므로 캐시 키에 반영합니다.
  const locale = useLocaleStore((state) => state.locale);
  // 19 토글·성인인증이 바뀌면 서버가 섞어 주는 결과도 달라진다.
  const adultMode = useAdultMode();

  return useInfiniteQuery<SearchResponse, AppError>({
    queryKey: searchQueryKeys.results({
      locale,
      authenticated,
      adultMode,
      q: params.q,
      size: params.size,
    }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      getSearch({ ...params, page: pageParam as number }, authenticated),
    getNextPageParam: getNextSearchPage,
    // 짧은 검색어는 서버가 400 으로 돌려보내므로 아예 보내지 않습니다.
    enabled: isSearchableKeyword(params.q) && isAuthReady,
    staleTime: 1000 * 60,
    // 다시 검색하면 새 결과가 올 때까지 앞 결과를 흐리게 둔다. 스켈레톤으로 비우면 개수까지
    // 사라졌다가 다시 채워져 화면이 크게 번쩍였다.
    placeholderData: keepPreviousData,
  });
};
