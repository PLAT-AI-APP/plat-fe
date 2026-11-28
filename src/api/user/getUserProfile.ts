"use client";

import { useQuery } from "@tanstack/react-query";
import { axiosInstance } from "..";
import { AppError } from "@/type/api";
import { resolveApiImageUrl } from "@/lib/file";
import { useUserStore } from "@/store/useUserStore";
import { userQueryKeys } from "./queryKeys";
import type { BadgeTierCode } from "@/constants/creatorTier";

/** 백엔드 PublicUserProfileResponse. 이메일·생년월일 같은 비공개 정보는 내려오지 않습니다. */
interface PublicUserProfileResponse {
  id: string;
  nickname: string;
  bio: string | null;
  profileImageUrl: string | null;
  /** 제작자 등급 뱃지. 등급이 없으면 null. */
  creatorTier?: BadgeTierCode | null;
}

export interface UserProfile {
  id: string;
  nickname: string;
  bio: string;
  /** 올리지 않은 유저는 없습니다. 그때는 호출부가 기본 이미지를 씁니다. */
  profileImageUrl?: string;
  creatorTier: BadgeTierCode | null;
}

const normalizeUserProfile = (user: PublicUserProfileResponse): UserProfile => ({
  id: user.id,
  nickname: user.nickname,
  bio: user.bio ?? "",
  profileImageUrl: resolveApiImageUrl(user.profileImageUrl),
  creatorTier: user.creatorTier ?? null,
});

const getUserProfile = async (userId: string) => {
  // 서버가 공개 프로필을 브라우저에 30초 캐시시킨다. 내 것은 방금 고쳤을 수 있어 주소를 매번 달리해 새로 받는다.
  // (캐시를 무효화해 다시 불러도 브라우저가 옛 응답을 돌려주기 때문이다.)
  const isMine = useUserStore.getState().user?.id === userId;
  const response = await axiosInstance.get<PublicUserProfileResponse>(
    `/users/${encodeURIComponent(userId)}`,
    isMine ? { params: { t: Date.now() } } : undefined,
  );

  return normalizeUserProfile(response.data);
};

/**
 * 특정 유저의 공개 프로필 조회. 프로필 페이지 헤더가 그립니다.
 *
 * 로그인 없이 조회할 수 있고, 없거나 탈퇴한 유저는 404(USER_NOT_FOUND)입니다.
 * 내 프로필도 같은 엔드포인트로 그립니다 — 수정 뒤에는 useUpdateMyInfoMutation 이 무효화합니다.
 */
export const useUserProfileQuery = (userId: string) => {
  return useQuery<UserProfile, AppError>({
    queryKey: userQueryKeys.profile(userId),
    queryFn: () => getUserProfile(userId),
    enabled: Boolean(userId),
  });
};
