const universeCommentsRootKey = ["get-universe-comments"] as const;
const repliesRootKey = ["get-comment-replies"] as const;

/**
 * 댓글 관련 캐시 키의 단일 출처.
 *
 * 두 키 모두 로그인 여부(liked 유무가 달라진다)가 뒤에 붙어 캐시가 갈리므로, 조회 훅은
 * 이 접두사 뒤에 그 값을 덧붙이고 변경 쪽은 접두사만 써서 두 캐시를 함께 무효화한다.
 */
export const commentQueryKeys = {
  /** 모든 세계관의 댓글 목록. 작성자(나)의 닉네임·사진이 바뀐 뒤 통째로 무효화합니다. */
  allUniverseComments: () => universeCommentsRootKey,
  /** 세계관의 댓글 목록 */
  universeComments: (universeId?: string) =>
    [...universeCommentsRootKey, universeId] as const,
  /** 모든 답글 목록 */
  allReplies: () => repliesRootKey,
  /** 댓글의 답글 목록 */
  replies: (commentId?: string) => [...repliesRootKey, commentId] as const,
};
