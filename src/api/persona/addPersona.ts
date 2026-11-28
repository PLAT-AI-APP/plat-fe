import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authAxios } from "..";
import { AppError } from "@/type/api";
import { userQueryKeys } from "@/api/user/queryKeys";
import { personaQueryKeys } from "./queryKeys";

interface PostAddPersonaProps {
  name: string;
  description: string;
}

const PostAddPersona = async (props: PostAddPersonaProps) => {
  await authAxios.post("/users/me/personas", props);
};

/** 페르소나 추가 */
export const useAddPersonaMutation = () => {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, PostAddPersonaProps>({
    mutationFn: PostAddPersona,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personaQueryKeys.myList() });
      // 기본 페르소나 이름(defaultPersonaName)이 달라질 수 있다.
      queryClient.invalidateQueries({ queryKey: userQueryKeys.myInfo() });
    },
  });
};
