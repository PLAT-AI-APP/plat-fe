import { http, HttpResponse, delay } from "msw";
import { endpoint, pathValue } from "../utils";
import { chatUrl } from "../apiBase";
import type {
  ChatAssetGalleryItem,
  ChatAssetGalleryResponse,
  ChatCatalog,
  ChatRegenerateRequest,
  ChatStartRequest,
} from "@/type/chat";
import { rooms, nextMessageId } from "./room";
import type { MessageSender, RoomMessage } from "@/type/room";

/** 채팅방 에셋 갤러리 목 이미지 목록. 서버처럼 해금된 4개 다음 잠긴 것(내용을 비운 채)이 온다. */
const chatAssetGalleryItems: ChatAssetGalleryItem[] = Array.from(
  { length: 12 },
  (_, index) => {
    const isLocked = index >= 4;
    return {
      id: `asset-${index + 1}`,
      fileId: isLocked ? null : `file-${index + 1}`,
      imageUrl: isLocked ? null : "/images/sample.png",
      name: isLocked ? null : `장면 ${index + 1}`,
      situation: isLocked ? null : "비 오는 골목에서 우산을 건네는 장면",
      isLocked,
      unlockedAt: isLocked
        ? null
        : new Date(Date.UTC(2026, 8, 1 + index)).toISOString(),
    };
  },
);

/** 에셋 갤러리 목 카운트와 목록 응답 */
const chatAssetGallery: ChatAssetGalleryResponse = {
  items: chatAssetGalleryItems,
  totalCount: 12,
  visibleCount: 4,
};

/** 백엔드 ChatModel enum 중 화면 테스트에 필요한 일부만 추립니다. */
const CHAT_CATALOG: ChatCatalog = {
  models: [
    {
      name: "CLAUDE_SONNET_5_5",
      value: "claude-sonnet-5-5",
      provider: "ANTHROPIC",
      displayName: "Claude Sonnet 5.5",
      description: "자연스럽고 세심한 대화와 균형 잡힌 창작 응답에 적합한 모델.",
      estimatedNotes: 22,
    },
    {
      name: "CLAUDE_HAIKU_4_5",
      value: "claude-haiku-4-5-20251001",
      provider: "ANTHROPIC",
      displayName: "Claude Haiku 4.5",
      description: "빠른 응답이 필요한 가벼운 일상 대화에 적합한 모델.",
      estimatedNotes: 11,
    },
    {
      name: "GEMINI_3_8_FLASH",
      value: "gemini-3.8-flash",
      provider: "GOOGLE",
      displayName: "Gemini 3.8 Flash",
      description: "빠른 속도로 아이디어를 주고받는 경쾌한 대화에 적합한 모델.",
      estimatedNotes: 9,
    },
    {
      name: "GPT_6_SOL",
      value: "gpt-6-sol",
      provider: "OPENAI",
      displayName: "GPT-6 Sol",
      description: "복잡한 요청을 이해하고 안정적으로 대화를 이어가는 데 적합한 모델.",
      estimatedNotes: 22,
    },
  ],
};

const SUPPORTED_CHAT_MODELS = new Set(CHAT_CATALOG.models.map((model) => model.name));
/** 안전 정책 위반을 재현해 볼 수 있는 트리거 문구. 실제 판단 로직은 흉내 내지 않습니다. */
const SAFETY_BLOCKED_KEYWORD = "금지어테스트";

interface MockChatTurn {
  roomId: string;
  /** SSE로 흘려보낼 토큰 조각들. 인덱스가 곧 이벤트 id(Last-Event-ID)입니다. */
  tokens: string[];
  /** 다시 만들기면 답이 끝난 뒤 바꿔 끼울 옛 답의 id. */
  replacesMessageId?: string;
}

/** room.ts 의 MockRoom.messages 뒤에 이어 붙일 다음 메시지를 만듭니다. */
const buildMessage = (type: MessageSender, content: string): RoomMessage => ({
  messageId: nextMessageId(),
  type,
  content,
});

/** chatTurnId(클라이언트가 만든 멱등키) → 턴. 서버도 같은 값을 그대로 turnId로 쓴다. */
const chatTurns = new Map<string, MockChatTurn>();

const MOCK_RECOMMENDATIONS = [
  "그 말을 듣고 조금 안심했어.",
  "그래도 네 생각이 궁금해.",
  "그럼 우리 조금 더 이야기할래?",
];

/** 유저 메시지를 그대로 되비추는 짧은 캐릭터 답변을 만들어 토큰 단위로 쪼갭니다. */
const buildReplyTokens = (userMessage: string): string[] => {
  const reply = `"${userMessage.slice(0, 30)}"... 라고 말했구나. 흥미로운걸.`;
  return reply.match(/.{1,3}/g) ?? [reply];
};

const chatStartError = (code: string, message: string, status: number) =>
  HttpResponse.json({ code, message }, { status });

export const chatHandlers = [
  http.get(/\/rooms\/([^/]+)\/assets(?:\?.*)?$/, () => {
    return HttpResponse.json(chatAssetGallery);
  }),

  // 채팅 모델·프롬프트 배수 카탈로그
  http.get(endpoint("/chat/models"), () => {
    return HttpResponse.json(CHAT_CATALOG);
  }),

  /**
   * 턴 시작. 실제 서버 순서(필수값 → 방/캐릭터/페르소나 컨텍스트 → 안전 정책 → 멱등키 중복)를 그대로 흉내 냅니다.
   */
  http.post(endpoint("/chat"), async ({ request }) => {
    const body = (await request.json()) as Partial<ChatStartRequest>;

    if (!body.chatTurnId) {
      return chatStartError("CHAT_TURN_ID_REQUIRED", "chatTurnId가 없습니다.", 400);
    }
    if (!body.context?.roomId) {
      return chatStartError("CHAT_ROOM_ID_REQUIRED", "채팅방 정보가 없습니다.", 400);
    }
    if (!body.context?.universeCharacterId) {
      return chatStartError(
        "CHAT_UNIVERSE_CHARACTER_ID_REQUIRED",
        "세계관 캐릭터 정보가 없습니다.",
        400,
      );
    }
    if (!body.context?.personaId) {
      return chatStartError("CHAT_PERSONA_ID_REQUIRED", "페르소나 정보가 없습니다.", 400);
    }
    if (!body.generation?.message) {
      return chatStartError("CHAT_MESSAGE_REQUIRED", "메시지를 입력해주세요.", 400);
    }
    if (body.generation.message.length > 4000) {
      return chatStartError(
        "CHAT_MESSAGE_TOO_LONG",
        "메시지가 너무 깁니다. 최대 4000자까지 입력할 수 있습니다.",
        400,
      );
    }
    if (!body.generation?.model) {
      return chatStartError("CHAT_MODEL_REQUIRED", "사용할 AI 모델을 선택해주세요.", 400);
    }
    if (!SUPPORTED_CHAT_MODELS.has(body.generation.model)) {
      return chatStartError("CHAT_MODEL_UNSUPPORTED", "지원하지 않는 모델입니다.", 400);
    }

    // 컨텍스트 검증: 방이 없으면 채팅방 목록에서 쓰는 코드와 같은 CHAT_ROOM_NOT_FOUND.
    const room = rooms.get(body.context!.roomId!);
    if (!room) {
      return chatStartError("CHAT_ROOM_NOT_FOUND", "채팅방을 찾을 수 없습니다.", 404);
    }

    if (body.generation.message.includes(SAFETY_BLOCKED_KEYWORD)) {
      return chatStartError(
        "CHAT_SAFETY_BLOCKED",
        "요청하신 내용은 안전 정책상 처리할 수 없습니다.",
        400,
      );
    }

    // 멱등 게이트: 같은 chatTurnId 재요청은 스트리밍 특성상 재생이 아니라 거부(409)로 처리한다.
    if (chatTurns.has(body.chatTurnId)) {
      return chatStartError("CHAT_TURN_DUPLICATED", "이미 처리 중이거나 종료된 채팅 턴입니다.", 409);
    }

    chatTurns.set(body.chatTurnId, {
      roomId: room.roomId,
      tokens: buildReplyTokens(body.generation.message),
    });
    // 최근 대화 미리보기에 유저 메시지를 바로 반영합니다(AI 응답은 스트림이 끝나야 확정됩니다).
    room.messages.push(buildMessage("USER", body.generation.message));
    room.lastUsedAt = new Date().toISOString();

    return HttpResponse.json({ turnId: body.chatTurnId });
  }),

  // 마지막 답 다시 만들기. 스트림은 일반 턴과 같고, 끝나면 옛 답이 새 답으로 바뀐다.
  http.post(chatUrl("/chat/regenerate"), async ({ request }) => {
    const body = (await request.json()) as Partial<ChatRegenerateRequest>;

    if (!body.chatTurnId) {
      return chatStartError("CHAT_TURN_ID_REQUIRED", "chatTurnId가 없습니다.", 400);
    }
    const room = body.context?.roomId ? rooms.get(body.context.roomId) : undefined;
    if (!room) {
      return chatStartError("CHAT_ROOM_NOT_FOUND", "채팅방을 찾을 수 없습니다.", 404);
    }
    if (!body.generation?.model || !SUPPORTED_CHAT_MODELS.has(body.generation.model)) {
      return chatStartError("CHAT_MODEL_UNSUPPORTED", "지원하지 않는 모델입니다.", 400);
    }

    const index = room.messages.findIndex((message) => message.messageId === body.messageId);
    if (index < 0) {
      return chatStartError("CHAT_MESSAGE_NOT_FOUND", "메시지를 찾을 수 없습니다.", 404);
    }
    const question = room.messages[index - 1];
    const isLastAnswer = index === room.messages.length - 1 && room.messages[index].type === "AI";
    if (!isLastAnswer || question?.type !== "USER") {
      return chatStartError("CHAT_REGENERATE_NOT_ANSWER", "다시 만들 수 없는 메시지입니다.", 400);
    }
    if (chatTurns.has(body.chatTurnId)) {
      return chatStartError("CHAT_TURN_DUPLICATED", "이미 처리 중이거나 종료된 채팅 턴입니다.", 409);
    }

    chatTurns.set(body.chatTurnId, {
      roomId: room.roomId,
      tokens: buildReplyTokens(`(다시 생각해 보며) ${question.content}`),
      replacesMessageId: body.messageId,
    });

    return HttpResponse.json({ turnId: body.chatTurnId });
  }),

  /**
   * 턴 출력 스트림(SSE). msw는 별도 SSE 헬퍼도 제공하지만, 실제 fetch+ReadableStream 클라이언트
   * (chatStream.ts)의 파싱 로직을 그대로 검증할 수 있도록 원시 ReadableStream으로 text/event-stream을
   * 직접 흉내 냅니다. Last-Event-ID를 보내면 그 다음 토큰부터 이어 보냅니다.
   */
  http.get(/\/chat\/([^/]+)\/stream(?:\?.*)?$/, ({ request }) => {
    const turnId = pathValue(request.url, /\/chat\/([^/]+)\/stream$/);
    const turn = turnId ? chatTurns.get(turnId) : undefined;
    if (!turn) {
      return chatStartError("CHAT_TURN_NOT_FOUND", "존재하지 않는 채팅 턴입니다.", 404);
    }

    const lastEventId = request.headers.get("Last-Event-ID");
    const startIndex = lastEventId ? Number(lastEventId) + 1 : 0;
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        // 서버처럼 콜론 뒤에 공백을 두지 않습니다. 클라이언트가 공백을 값의 일부로 읽습니다.
        for (let index = startIndex; index < turn.tokens.length; index++) {
          controller.enqueue(encoder.encode(`id:${index}\ndata:${turn.tokens[index]}\n\n`));
          await delay(30);
        }
        // 실제 서버 순서: 토큰 → answer_done → (추천 ON이면 recommendations) → done.
        // answer_done 시점에 답변은 이미 저장됐으니 목록에도 먼저 반영합니다.
        const room = rooms.get(turn.roomId);
        if (room) {
          if (turn.replacesMessageId) {
            room.messages = room.messages.filter(
              (message) => message.messageId !== turn.replacesMessageId,
            );
          }
          room.messages.push(buildMessage("AI", turn.tokens.join("")));
        }

        let eventId = turn.tokens.length;
        controller.enqueue(encoder.encode(`id:${eventId++}\nevent:answer_done\ndata:\n\n`));
        // 방에서 추천을 켠 경우에만 보냅니다. 별도 생성이라 조금 늦게 옵니다.
        if (room?.answerRecommendationEnabled ?? true) {
          await delay(400);
          controller.enqueue(
            encoder.encode(
              `id:${eventId++}\nevent:recommendations\ndata:${JSON.stringify({ items: MOCK_RECOMMENDATIONS })}\n\n`,
            ),
          );
        }
        controller.enqueue(encoder.encode(`id:${eventId}\nevent:done\ndata:\n\n`));
        if (turnId) chatTurns.delete(turnId);
        controller.close();
      },
    });

    return new HttpResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }),
];
