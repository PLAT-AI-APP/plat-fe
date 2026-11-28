const universeDetailRootKey = ["get-universe-detail"] as const;

/** 세계관 관련 캐시 키의 단일 출처. */
export const universeQueryKeys = {
  /** 모든 세계관 상세 */
  details: () => universeDetailRootKey,
  detail: (universeId?: string) =>
    [...universeDetailRootKey, universeId] as const,
};
