"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { authAxios } from "..";
import { AppError } from "@/type/api";
import {
  Gender,
  ProfileImageReview,
  Provider,
  UserInfo,
  useUserStore,
} from "@/store/useUserStore";
import { useAuthStore } from "@/store/useAuthStore";
import { useAuthReady } from "@/hooks/data/useAuthReady";
import { userQueryKeys } from "./queryKeys";

interface UserProfileResponse {
  id: string;
  email: string;
  nickname: string;
  defaultPersonaName?: string | null;
  bio: string | null;
  profileImageUrl: string | null;
  birth: string | null;
  gender: Gender | null;
  provider: Provider;
  identityVerifiedAt?: string | null;
  identityVerifiedUntil?: string | null;
  adultVerifiedAt?: string | null;
  adultVerifiedUntil?: string | null;
  adultContentEnabled?: boolean;
  birthLocked?: boolean;
  identityVerifiedPhone?: string | null;
  profileImageReview?: ProfileImageReview | null;
}

const normalizeUserInfo = (user: UserProfileResponse): UserInfo => ({
  id: user.id,
  nickname: user.nickname,
  defaultPersonaName: user.defaultPersonaName ?? null,
  bio: user.bio ?? "",
  profileImage: user.profileImageUrl ?? "",
  birth: user.birth ?? "",
  gender: user.gender ?? "",
  provider: user.provider,
  email: user.email,
  identityVerifiedAt: user.identityVerifiedAt ?? null,
  identityVerifiedUntil: user.identityVerifiedUntil ?? null,
  adultVerifiedAt: user.adultVerifiedAt ?? null,
  adultVerifiedUntil: user.adultVerifiedUntil ?? null,
  adultContentEnabled: user.adultContentEnabled ?? false,
  birthLocked: user.birthLocked ?? false,
  identityVerifiedPhone: user.identityVerifiedPhone ?? null,
  profileImageReview: user.profileImageReview ?? null,
});

const GetMyInfo = async () => {
  const response = await authAxios.get<UserProfileResponse>(`/users/me`);

  return normalizeUserInfo(response.data);
};

/** 내 정보 조회 */
export const useMyInfoQuery = () => {
  const setUser = useUserStore((state) => state.setUser);
  const authReady = useAuthReady();
  const accessToken = useAuthStore((state) => state.accessToken);

  const query = useQuery<UserInfo, AppError>({
    queryKey: userQueryKeys.myInfo(),
    queryFn: GetMyInfo,
    enabled: authReady && !!accessToken,
  });

  useEffect(() => {
    if (query.data) {
      setUser(query.data);
    }
  }, [query.data, setUser]);

  return query;
};
