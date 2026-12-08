import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authAxios, notifyApiError } from "..";
import { AppError } from "@/type/api";
import type { RoomMemory } from "./getRoomMemory";
import { roomQueryKeys } from "./queryKeys";

/** 고치는 사이 대화가 새로 요약돼 저장하지 않았을 때 서버가 주는 코드(409). */
export const CHAT_MEMORY_CHANGED_CODE = "CHAT_MEMORY_CHANGED";

/** memory 는 최대 2,000자(서버 PatchRoomMemoryRequest.MAX_LENGTH), 빈 문자열이면 지운다. */
interface PatchRoomMemoryProps extends RoomMemory {
  roomId: string;
}

const patchRoomMemory = async ({ roomId, ...body }: PatchRoomMemoryProps) => {
  await authAxios.patch(`/rooms/${roomId}/memory`, body);
};

/** 채팅방 장기기억 수정. CHAT_MEMORY_CHANGED 안내는 화면이 최신 내용을 불러오며 한다. */
export const usePatchRoomMemoryMutation = () => {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, PatchRoomMemoryProps>({
    mutationKey: ["patch-room-memory"],
    mutationFn: patchRoomMemory,
    // 실패 안내는 onError 와 화면이 직접 한다. 전역 토스트까지 뜨면 두 번 말한다.
    meta: { silent: true },
    onError: (error) => {
      if (error.code !== CHAT_MEMORY_CHANGED_CODE) notifyApiError(error);
    },
    onSuccess: (_, { roomId, ...memory }) => {
      queryClient.setQueryData<RoomMemory>(roomQueryKeys.memory(roomId), memory);
      // 방 상세에 실린 기억도 같은 값이다.
      void queryClient.invalidateQueries({
        queryKey: roomQueryKeys.detail(roomId),
      });
    },
  });
};
