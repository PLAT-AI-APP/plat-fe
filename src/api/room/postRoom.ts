import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authAxios } from "..";
import { isAppError } from "@/lib/apiError";
import { AppError } from "@/type/api";
import type { CreateRoomRequest } from "@/type/room";
import { roomQueryKeys } from "./queryKeys";

interface CreateRoomResponse {
  roomId: string;
}

/** 검수 대기 중인 세계관이라 방을 만들 수 없을 때 서버가 주는 코드(409). 작성자도 막힌다. */
export const CHAT_ROOM_REVIEW_PENDING_CODE = "CHAT_ROOM_REVIEW_PENDING";

const postRoom = async (request: CreateRoomRequest) => {
  try {
    const response = await authAxios.post<CreateRoomResponse>("/rooms", request);

    return response.data;
  } catch (error) {
    // 이 실패는 부르는 쪽이 안내 창으로 말하므로, 같은 내용이 전역 토스트로 또 뜨지 않게 한다.
    if (isAppError(error) && error.code === CHAT_ROOM_REVIEW_PENDING_CODE) {
      error.suppressToast = true;
    }
    throw error;
  }
};

/** 채팅방 생성. 생성된 roomId로 채팅 화면에 진입합니다. */
export const usePostRoomMutation = () => {
  const queryClient = useQueryClient();

  return useMutation<CreateRoomResponse, AppError, CreateRoomRequest>({
    mutationKey: ["post-room"],
    mutationFn: postRoom,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: roomQueryKeys.lists() });
    },
  });
};
