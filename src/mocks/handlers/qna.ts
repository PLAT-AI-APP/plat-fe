import { http, HttpResponse } from "msw";
import { apiUrl } from "../apiBase";
import { loadMockState, saveMockState } from "../mockStorage";
import {
  FAQ_CATEGORIES,
  QNA_WRITABLE_CATEGORIES,
  type FaqItem,
  type MyQnaItem,
  type QnaCreateRequest,
  type QnaRefundSummary,
} from "@/type/qna";

const STORAGE_KEY = "qna";
const HOUR = 1000 * 60 * 60;

const hoursAgo = (hours: number) => new Date(Date.now() - HOUR * hours).toISOString();

/** 분류마다 2개씩. 분류 칩으로 걸렀을 때 서로 다른 목록이 보이게 한다. */
const FAQ_ITEMS: FaqItem[] = FAQ_CATEGORIES.flatMap((category, categoryIndex) =>
  [1, 2].map((order) => ({
    faqId: String(categoryIndex * 10 + order),
    category,
    question: `[${category}] 자주 하는 질문 ${order}`,
    answer: `**${category}** 분류의 ${order}번째 답변이에요.\n\n- 목업 데이터입니다.`,
  })),
);

const createQna = (index: number): MyQnaItem => {
  const base: MyQnaItem = {
    qnaId: String(5000 - index),
    category: "ETC",
    title: `문의 제목 ${index + 1}`,
    content: `문의 내용 ${index + 1}`,
    status: "OPEN",
    createdAt: hoursAgo(index + 1),
    answer: null,
    answeredAt: null,
    cancelledAt: null,
    refund: null,
    redemption: null,
  };

  // 상태·유형별 화면을 모두 볼 수 있게 섞는다.
  if (index % 4 === 1) {
    return { ...base, status: "ANSWERED", answer: "확인 후 처리해 드렸어요.", answeredAt: hoursAgo(index) };
  }
  if (index % 4 === 2) return { ...base, status: "CANCELLED", cancelledAt: hoursAgo(index) };
  if (index % 4 === 3) {
    return {
      ...base,
      category: "REFUND",
      title: "환불 신청",
      refund: {
        orderUid: `mock-order-${index}`,
        productName: "노트 10,000",
        amountMinor: 9900,
        currency: "KRW",
        creditAmount: 10500,
      },
    };
  }
  return { ...base, category: "BUG" };
};

/** 한 쪽(20개)을 넘겨 다음 쪽 불러오기를 확인할 수 있게 25개를 둔다. */
const loadQnaList = () =>
  loadMockState<MyQnaItem[]>(STORAGE_KEY, () =>
    Array.from({ length: 25 }, (_, index) => createQna(index)),
  );

const addQna = (item: Partial<MyQnaItem> & Pick<MyQnaItem, "category" | "title" | "content">) => {
  const list = loadQnaList();
  const qnaId = String(Date.now());

  saveMockState(STORAGE_KEY, [
    {
      qnaId,
      status: "OPEN",
      createdAt: new Date().toISOString(),
      answer: null,
      answeredAt: null,
      cancelledAt: null,
      refund: null,
      redemption: null,
      ...item,
    } satisfies MyQnaItem,
    ...list,
  ]);

  return qnaId;
};

/** 환불을 신청하면 서버가 환불 문의를 함께 연다. 결제 목업이 부른다. */
export const addRefundQna = (refund: QnaRefundSummary, reason: string | null) =>
  addQna({
    category: "REFUND",
    title: "환불 신청",
    content: reason ?? "환불을 신청합니다.",
    refund,
  });

const error = (code: string, message: string, status: number) =>
  HttpResponse.json({ code, message }, { status });

export const qnaHandlers = [
  http.get(apiUrl("/faqs"), () => HttpResponse.json(FAQ_ITEMS)),

  http.get(apiUrl("/qna/me"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 20);
    const list = loadQnaList();
    const content = list.slice(page * size, (page + 1) * size);

    return HttpResponse.json({
      page: {
        number: page,
        size,
        numberOfElements: content.length,
        hasNext: (page + 1) * size < list.length,
      },
      content,
    });
  }),

  http.post(apiUrl("/qna"), async ({ request }) => {
    const body = (await request.json()) as Partial<QnaCreateRequest>;

    if (!QNA_WRITABLE_CATEGORIES.some((category) => category === body.category)) {
      return error("QNA_CATEGORY_NOT_WRITABLE", "직접 등록할 수 없는 문의 유형입니다.", 400);
    }
    if (!body.title?.trim() || !body.content?.trim()) {
      return HttpResponse.json(
        {
          code: "INVALID_INPUT",
          message: "요청 값이 올바르지 않습니다.",
          fields: {
            ...(!body.title?.trim() && { title: "제목을 입력해 주세요." }),
            ...(!body.content?.trim() && { content: "내용을 입력해 주세요." }),
          },
        },
        { status: 400 },
      );
    }

    const qnaId = addQna({
      category: body.category!,
      title: body.title.trim(),
      content: body.content.trim(),
      redemption: body.redemptionNo
        ? { redemptionNo: body.redemptionNo, productName: "상품권" }
        : null,
    });

    return HttpResponse.json({ qnaId }, { status: 201 });
  }),

  http.post(apiUrl("/qna/me/:qnaId/cancel"), ({ params }) => {
    const list = loadQnaList();
    const target = list.find((item) => item.qnaId === params.qnaId);

    if (!target) return error("QNA_NOT_FOUND", "문의를 찾을 수 없습니다.", 404);
    if (target.category === "REFUND") {
      return error("QNA_REFUND_NOT_CANCELLABLE", "환불 문의는 취소할 수 없습니다.", 409);
    }
    if (target.status === "ANSWERED") {
      return error("QNA_ALREADY_ANSWERED", "이미 답변이 달린 문의입니다.", 409);
    }
    if (target.status === "CANCELLED") {
      return error("QNA_CANCELLED", "이미 취소한 문의입니다.", 409);
    }

    target.status = "CANCELLED";
    target.cancelledAt = new Date().toISOString();
    saveMockState(STORAGE_KEY, list);

    return new HttpResponse(null, { status: 204 });
  }),
];
