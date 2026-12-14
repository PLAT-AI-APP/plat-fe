/** 약관 관련 캐시 키의 단일 출처. */
export const legalQueryKeys = {
  /** documentId 가 없으면 지금 시행 중인 버전이다. */
  terms: (type: string, documentId: string | undefined, lang: string) =>
    ["terms", type, documentId ?? "current", lang] as const,
};
