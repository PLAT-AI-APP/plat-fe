import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authAxios } from "..";
import { AppError } from "@/type/api";
import { userQueryKeys } from "@/api/user/queryKeys";
import { personaQueryKeys } from "./queryKeys";

interface PatchEditPersonaProps {
  personaId: string;
  name: string;
  description: string;
}

const PatchEditPersona = async (props: PatchEditPersonaProps) => {
  await authAxios.patch(`/users/me/personas/${props.personaId}`, props);
};

/** 페르소나 수정 */
export const useEditPersonaMutation = () => {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, PatchEditPersonaProps>({
    mutationFn: PatchEditPersona,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personaQueryKeys.myList() });
      // 기본 페르소나 이름(defaultPersonaName)이 달라질 수 있다.
      queryClient.invalidateQueries({ queryKey: userQueryKeys.myInfo() });
      queryClient.invalidateQueries({ queryKey: personaQueryKeys.details() });
    },
  });
};
