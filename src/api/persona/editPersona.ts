import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authAxios } from "..";
import { AppError } from "@/type/api";
import { userQueryKeys } from "@/api/user/queryKeys";
import { roomQueryKeys } from "@/api/room/queryKeys";
import { useUserStore } from "@/store/useUserStore";
import type { Persona } from "@/type/persona";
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
    onSuccess: (_, { personaId, name }) => {
      // 기본 페르소나면 {{user}} 이름을 다시 받기 전에 바로 바꾼다.
      const isDefault = queryClient
        .getQueryData<Persona[]>(personaQueryKeys.myList())
        ?.some(
          (persona) => persona.personaId === personaId && persona.isDefault,
        );
      if (isDefault) {
        useUserStore.getState().updateUser({ defaultPersonaName: name });
      }
      // 내 채팅 목록은 방마다 페르소나 이름을 싣고 온다.
      queryClient.invalidateQueries({ queryKey: roomQueryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: personaQueryKeys.myList() });
      // 기본 페르소나 이름(defaultPersonaName)이 달라질 수 있다.
      queryClient.invalidateQueries({ queryKey: userQueryKeys.myInfo() });
      queryClient.invalidateQueries({ queryKey: personaQueryKeys.details() });
    },
  });
};
