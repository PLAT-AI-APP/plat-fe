import type { AppLocale } from "@/i18n/config";
import type { ChatViewMode, ResponseFormatOption } from "@/type/chat";

/** 백엔드 LanguageType. 채팅방 응답 언어를 가리킵니다. */
export type RoomLanguage = "KO" | "EN" | "JA" | "ZH" | "TH" | "VI";

/** 앱 로케일을 채팅방 언어 코드로 변환합니다. */
export const toRoomLanguage = (locale: AppLocale): RoomLanguage =>
  locale.toUpperCase() as RoomLanguage;

/** 채팅방 목록에서 내용을 가린 이유. 성인인증이 만료된 성인 세계관 방이다. */
export type RoomLockReason = "ADULT_VERIFICATION_REQUIRED";

/** 대화가 막힌 이유. CLOSED 는 삭제·비활성, MODERATED 는 운영 제한 또는 검수 반려, REVIEW_PENDING 은 검수 대기다. */
export type ChatBlockedReason = "CLOSED" | "MODERATED" | "REVIEW_PENDING";

/** 채팅방 목록의 한 줄 */
export interface ThumbnailRoom {
  roomId: string;
  /** locked 면 null. */
  title: string | null;
  thumbnailUrl: string | null;
  personaName: string;
  /** 아직 주고받은 말이 없는 방은 null. */
  lastMessage: string | null;
  lastUsedAt: string | null;
  isPinned: boolean;
  /** 방을 열 때 남긴 캐릭터 이름. locked 면 null. */
  characterName: string | null;
  /** 대화가 막힌 방. 대화는 볼 수 있고 새 대화만 막힌다. 이유는 chatBlockedReason 이 말한다. */
  isClosed: boolean;
  /** 열린 방은 null. 서버가 아직 주지 않으면 없다. */
  chatBlockedReason?: ChatBlockedReason | null;
  /**
   * 내용을 가린 방. 목록에는 남지만 title·characterName·thumbnailUrl·lastMessage 가 null 로 오고,
   * 들어가면 403 ADULT_CONTENT_RESTRICTED 다. 다시 성인인증하면 풀린다.
   */
  locked?: RoomLockReason | null;
}

/** 소설형 답변 길이. 소설형이 아니면 고르지 않는다. */
export type ResponseLength = "SHORT" | "MEDIUM" | "LONG";

export const RESPONSE_LENGTHS: ResponseLength[] = ["SHORT", "MEDIUM", "LONG"];

/** 채팅방 단건 */
export interface Room {
  roomId: string;
  /** 이 방이 붙어 있는 세계관. 캐릭터 이름·프로필은 세계관 상세에서 가져옵니다. */
  universeId: string;
  /** 이 방에서 쓰는 페르소나. 페르소나 선택 모달의 현재 선택 상태로 씁니다. */
  personaId: string;
  /**
   * 이 방이 지금 쓰는 응답 형식 코드. 고르지 않았거나 지금 시나리오가 허용하지 않으면 시나리오 기본 형식이다.
   */
  responseFormatCode: string;
  /** 지금 시나리오가 허용하는 응답 형식. 방에서 고를 수 있는 목록이다. */
  allowedResponseFormats: ResponseFormatOption[];
  /**
   * 소설형 답변 길이. 소설형이면 유효 선택값(고른 적 없으면 MEDIUM), 그 밖의 형식이면 null 이다.
   * 서버가 아직 주지 않으면 없다.
   */
  responseLength?: ResponseLength | null;
  /**
   * 이 방 세계관의 채팅방 기본 보기(제작자가 정한 값). 유저가 그 세계관에서 보기를 바꾼 적이 없을 때 쓴다.
   * 서버가 아직 주지 않으면 대화형(CHAT)으로 본다.
   */
  defaultViewMode?: ChatViewMode | null;
  /** AI 가 대화를 요약해 쌓은 장기기억. 사용자가 고칠 수 있고 다음 요약은 고친 내용 위에 합쳐진다. */
  memory: string;
  /** 사용자가 적은 유저노트. 매 턴 프롬프트에 들어간다. */
  userNote: string;
  /** 방을 열 때 남긴 캐릭터 이름. 캐릭터가 지워져도 이 이름을 보여 준다. */
  characterName: string;
  /** 대화가 막힌 방. 대화는 볼 수 있고 새 대화·다시 만들기·신고는 막힌다. 이유는 chatBlockedReason 이 말한다. */
  closed: boolean;
  /** 열린 방은 null. 서버가 아직 주지 않으면 없다. */
  chatBlockedReason?: ChatBlockedReason | null;
  /** 채팅 요청에 쓰는 세계관 안 캐릭터 ID. 닫힌 방은 null. */
  universeCharacterId: string | null;
  /** 캐릭터 프로필 이미지(정사각 140px). 세계관 상세를 부르지 못하는 방(운영 심사 중)도 이 값으로 그린다. */
  characterProfileImageUrl: string | null;
  /**
   * 제작자가 탈퇴하며 남긴 캐릭터가 운영 심사를 기다리는 방. 대화는 이어지지만
   * 세계관 상세는 닫혀 있어(404) 부르지 않고, 이름은 characterName 스냅샷을 쓴다.
   */
  handoverPending: boolean;
  /**
   * 성인 세계관 에셋 이미지의 서명 URL(파일 ID → URL). 대화 속 {{img:파일 ID}} 를 그릴 때 먼저 쓴다.
   * 성인 에셋은 보호 경로라 파일 ID 로 만든 주소로는 열리지 않는다. 일반 세계관은 비어 있다.
   */
  assetImageUrls?: Record<string, string>;
  /** 이 방의 대화 언어. PATCH /rooms/{roomId}/language 로 바꾼다. */
  language: string;
  /** 켜면 응답 끝에 추천 문장 3개가 함께 온다. */
  answerRecommendationEnabled: boolean;
}

export type MessageSender = "USER" | "AI";

/** 채팅방 메시지 한 건 */
export interface RoomMessage {
  messageId: string;
  type: MessageSender;
  content: string;
}

/** 채팅방 생성 요청 */
export interface CreateRoomRequest {
  universeId: string;
  personaId: string;
  scenarioId: string;
}
