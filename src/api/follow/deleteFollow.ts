import { useMutation } from "@tanstack/react-query";
import { authAxios } from "..";
import { AppError } from "@/type/api";
import { markFollowCountChanged } from "./followCountFreshness";

const deleteFollow = async (userId: string) => {
  await authAxios.delete(`/follow/${userId}`);
};

/** 언팔로우 api */
export const useUnFollowMutation = () => {
  return useMutation<void, AppError, { userId: string }>({
    mutationKey: ["delete-follow"],
    mutationFn: async ({ userId }) => {
      await deleteFollow(userId);
      // 호출한 쪽이 수를 다시 받기 전에 표시해 둔다.
      markFollowCountChanged(userId);
    },
  });
};
