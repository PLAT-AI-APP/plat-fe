"use client";

import { useDetailPersonaQuery } from "@/api/persona/detailPersons";

/**
 * 채팅방에서 쓰는 페르소나 이름. 방 안의 {{user}} 는 기본 페르소나가 아니라 이 이름이다.
 * 불러오는 동안이나 지워진 페르소나면 undefined 라서, 쓰는 쪽은 기본 표시 이름으로 대신한다.
 */
export const useRoomPersonaName = (personaId: string | null | undefined) => {
  const { data: persona } = useDetailPersonaQuery(personaId ?? "", {
    enabled: Boolean(personaId),
  });

  return persona?.name?.trim() || undefined;
};
