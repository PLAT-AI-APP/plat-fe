import { useQuery } from "@tanstack/react-query";
import { authAxios } from "..";
import { AppError } from "@/type/api";
import { roomQueryKeys } from "./queryKeys";

export interface RoomMemory {
  /** 아직 요약이 없으면 빈 문자열이다. */
  memory: string;
  /** 기억에 담은 마지막 메시지 id. 수정할 때 그대로 돌려보낸다. */
  throughMessageId: string | null;
}

const getRoomMemory = async (roomId: string) => {
  const response = await authAxios.get<RoomMemory>(`/rooms/${roomId}/memory`);

  return response.data;
};

/**
 * 채팅방 장기기억(지나온 대화). 방마다 하나이고 대화 20개마다 서버가 갱신한다.
 * 화면을 열 때마다 새로 받도록 오래된 것으로 둔다(staleTime 0).
 */
export const useRoomMemoryQuery = (roomId?: string) =>
  useQuery<RoomMemory, AppError>({
    queryKey: roomQueryKeys.memory(roomId),
    queryFn: () => getRoomMemory(roomId ?? ""),
    staleTime: 0,
    enabled: Boolean(roomId),
  });
