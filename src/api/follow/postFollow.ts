import { useMutation } from "@tanstack/react-query";
import { authAxios } from "..";
import { AppError } from "@/type/api";
import { markFollowCountChanged } from "./followCountFreshness";

const postFollow = async (userId: string) => {
  await authAxios.post(`/follow/${userId}`);
};

/** 팔로우 api */
export const useFollowMutation = () => {
  return useMutation<void, AppError, { userId: string }>({
    mutationKey: ["post-follow"],
    mutationFn: async ({ userId }) => {
      await postFollow(userId);
      // 호출한 쪽이 수를 다시 받기 전에 표시해 둔다.
      markFollowCountChanged(userId);
    },
  });
};
