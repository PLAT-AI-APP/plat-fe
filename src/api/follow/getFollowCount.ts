import { useQuery } from "@tanstack/react-query";
import { axiosInstance } from "..";
import { AppError } from "@/type/api";
import { followQueryKeys } from "./queryKeys";
import { isFollowCountRecentlyChanged } from "./followCountFreshness";

export interface GetFollowCountResponse {
  followerCount: number;
  followingCount: number;
}

const DEFAULT_FOLLOW_COUNT = {
  followerCount: 0,
  followingCount: 0,
};

const getFollowCount = async (userId: string) => {
  const response = await axiosInstance.get<GetFollowCountResponse>(
    `/follow/${userId}/count`,
    // 방금 바뀐 수는 브라우저 캐시를 건너뛰어 받는다.
    isFollowCountRecentlyChanged(userId) ? { params: { t: Date.now() } } : undefined,
  );

  return response.data ?? DEFAULT_FOLLOW_COUNT;
};

/** 팔로워/팔로잉 수 조회 */
export const useFollowCountQuery = (userId: string) => {
  return useQuery<GetFollowCountResponse, AppError>({
    queryKey: followQueryKeys.count(userId),
    queryFn: () => getFollowCount(userId),
    enabled: !!userId,
  });
};
