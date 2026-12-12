import { http, HttpResponse } from "msw";
import { apiUrl } from "../apiBase";
import { endpoint } from "../utils";
import { loadMockState, saveMockState } from "../mockStorage";
import { mockProducts } from "./product";
import { addRefundQna } from "./qna";
import type { PaymentOrder } from "@/type/payment";

const STORAGE_KEY = "payment-orders";
const DAY = 1000 * 60 * 60 * 24;
/** 환불을 신청할 수 있는 기간(결제일로부터). */
const REFUND_WINDOW_DAYS = 7;

/*
 * 실패를 재현하는 값
 * - 승인 토큰이 "fail": 결제사 거절(502)
 */
const FAIL_PG_TOKEN = "fail";

interface MockOrder extends PaymentOrder {
  /** 승인 요청의 멱등키. 같은 키로 다시 오면 처음 결과를 그대로 돌려준다. */
  idempotencyKey?: string;
  refundId?: string;
  qnaId?: string;
}

const isoFromNow = (days: number) => new Date(Date.now() + DAY * days).toISOString();

/** 한 쪽(10개)을 넘기는 14건. 환불 가능 · 기간 지남 · 환불됨 · 미결제가 섞여 있다. */
const createSeedOrders = (): MockOrder[] =>
  Array.from({ length: 14 }, (_, index) => {
    const isUnpaid = index === 2;
    const isRefunded = index === 4;
    const daysAgo = index * 2;

    return {
      orderUid: `mock-order-${index}`,
      productName: "노트 10,000",
      amountMinor: 9900,
      currency: "KRW",
      creditAmount: 10500,
      paymentStatus: isUnpaid ? "EXPIRED" : isRefunded ? "REFUNDED" : "CAPTURED",
      fulfillmentStatus: isUnpaid ? "PENDING" : "GRANTED",
      paidAt: isUnpaid ? null : isoFromNow(-daysAgo),
      refundableUntil: isUnpaid ? null : isoFromNow(REFUND_WINDOW_DAYS - daysAgo),
      refundedAmountMinor: isRefunded ? 9900 : 0,
      refundStatus: isRefunded ? "COMPLETED" : null,
    };
  });

const loadOrders = () => loadMockState<MockOrder[]>(STORAGE_KEY, createSeedOrders);

/** 이 브라우저에서 목업으로 새로 결제해 늘어난 노트. 지갑 목업이 더한다. */
export const getMockPurchasedCredits = () =>
  loadOrders()
    .filter((order) => order.orderUid.startsWith("mock-new-") && order.paymentStatus === "CAPTURED")
    .reduce((sum, order) => sum + order.creditAmount, 0);

const toPaymentOrder = (order: MockOrder): PaymentOrder => ({
  orderUid: order.orderUid,
  productName: order.productName,
  amountMinor: order.amountMinor,
  currency: order.currency,
  creditAmount: order.creditAmount,
  paymentStatus: order.paymentStatus,
  fulfillmentStatus: order.fulfillmentStatus,
  paidAt: order.paidAt,
  refundableUntil: order.refundableUntil,
  refundedAmountMinor: order.refundedAmountMinor,
  refundStatus: order.refundStatus,
});

const error = (code: string, message: string, status: number) =>
  HttpResponse.json({ code, message }, { status });

const orderNotFound = () => error("PAYMENT_ORDER_NOT_FOUND", "결제 내역을 찾을 수 없습니다.", 404);

export const paymentHandlers = [
  // 아래 "/payments/orders/:orderUid" 가 first-purchase 까지 삼키므로 먼저 둔다.
  // 목업으로 새로 결제하기 전까지는 첫 구매 대상이다.
  http.get(endpoint("/payments/orders/first-purchase"), () =>
    HttpResponse.json({ eligible: getMockPurchasedCredits() === 0 }),
  ),

  http.get(apiUrl("/payments/orders"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") ?? 0);
    const size = Number(params.get("size") ?? 10);
    const paidOnly = params.get("paidOnly") === "true";
    const orders = loadOrders().filter((order) => !paidOnly || order.paidAt);
    const content = orders.slice(page * size, (page + 1) * size).map(toPaymentOrder);

    return HttpResponse.json({
      page: {
        number: page,
        size,
        numberOfElements: content.length,
        hasNext: (page + 1) * size < orders.length,
      },
      content,
    });
  }),

  http.post(apiUrl("/payments/orders"), async ({ request }) => {
    const { productId } = (await request.json()) as { productId?: number };
    const product = mockProducts.find((item) => item.productId === productId);

    if (!product) return error("PRODUCT_NOT_FOUND", "상품을 찾을 수 없습니다.", 404);
    if (product.firstPurchaseOnly && getMockPurchasedCredits() > 0) {
      return error("PAYMENT_FIRST_PURCHASE_USED", "첫 구매 상품은 한 번만 살 수 있습니다.", 409);
    }

    const orderUid = `mock-new-${Date.now()}`;
    saveMockState<MockOrder[]>(STORAGE_KEY, [
      {
        orderUid,
        productName: product.display.name,
        amountMinor: product.price.amountMinor,
        currency: product.price.currency,
        creditAmount: product.credits.total,
        paymentStatus: "READY",
        fulfillmentStatus: "PENDING",
        paidAt: null,
        refundableUntil: null,
        refundedAmountMinor: 0,
        refundStatus: null,
      },
      ...loadOrders(),
    ]);

    // 결제사 창 대신 곧바로 이 앱의 성공 화면으로 보낸다. 실패를 보려면 주소의 success 를 fail·cancel 로 바꾼다.
    const redirectUrl = `${location.origin}/payments/mock/success?orderUid=${orderUid}&pg_token=mock-pg-token`;

    return HttpResponse.json(
      {
        orderUid,
        orderName: product.display.name,
        pgProvider: "MOCK",
        amountMinor: product.price.amountMinor,
        currency: product.price.currency,
        creditAmount: product.credits.total,
        expiresAt: isoFromNow(1),
        redirectPcUrl: redirectUrl,
        redirectMobileUrl: redirectUrl,
      },
      { status: 201 },
    );
  }),

  http.get(apiUrl("/payments/orders/:orderUid"), ({ params }) => {
    const order = loadOrders().find((item) => item.orderUid === params.orderUid);
    return order ? HttpResponse.json(toPaymentOrder(order)) : orderNotFound();
  }),

  http.post(apiUrl("/payments/orders/:orderUid/confirm"), async ({ params, request }) => {
    const body = (await request.json()) as {
      pgTransactionId?: string;
      amountMinor?: number;
      idempotencyKey?: string;
    };
    const orders = loadOrders();
    const order = orders.find((item) => item.orderUid === params.orderUid);

    if (!order) return orderNotFound();
    if (body.amountMinor !== order.amountMinor) {
      return error("PAYMENT_AMOUNT_MISMATCH", "결제 금액이 주문과 다릅니다.", 400);
    }
    if (body.pgTransactionId === FAIL_PG_TOKEN) {
      return error("PAYMENT_GATEWAY_FAILED", "결제사에서 승인하지 않았습니다.", 502);
    }
    if (order.paymentStatus === "CAPTURED" && order.idempotencyKey !== body.idempotencyKey) {
      return error("PAYMENT_ALREADY_CONFIRMED", "이미 승인된 결제입니다.", 409);
    }

    if (order.paymentStatus !== "CAPTURED") {
      order.paymentStatus = "CAPTURED";
      order.fulfillmentStatus = "GRANTED";
      order.paidAt = new Date().toISOString();
      order.refundableUntil = isoFromNow(REFUND_WINDOW_DAYS);
      order.idempotencyKey = body.idempotencyKey;
      saveMockState(STORAGE_KEY, orders);
    }

    return HttpResponse.json({
      orderUid: order.orderUid,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      creditAmount: order.creditAmount,
      paidAt: order.paidAt,
    });
  }),

  http.post(apiUrl("/payments/orders/:orderUid/cancel"), async ({ params, request }) => {
    const { reason } = (await request.json()) as { reason?: string | null };
    const orders = loadOrders();
    const order = orders.find((item) => item.orderUid === params.orderUid);

    if (!order) return orderNotFound();

    const toRefund = (status: number) =>
      HttpResponse.json(
        {
          refundId: order.refundId,
          refundUid: `refund-${order.orderUid}`,
          status: "REQUESTED",
          qnaId: order.qnaId ?? null,
        },
        { status },
      );

    // 같은 결제로 다시 신청하면 새로 만들지 않고 기존 결과를 200 으로 돌려준다.
    if (order.refundId) return toRefund(200);
    if (order.paymentStatus !== "CAPTURED") {
      return error("PAYMENT_STATUS_TRANSITION_INVALID", "환불할 수 없는 결제 상태입니다.", 409);
    }
    if (order.refundableUntil && new Date(order.refundableUntil).getTime() < Date.now()) {
      return error("PAYMENT_REFUND_WINDOW_EXPIRED", "환불 신청 기간이 지났습니다.", 422);
    }

    order.refundId = String(Date.now());
    order.refundStatus = "REQUESTED";
    order.qnaId = addRefundQna(
      {
        orderUid: order.orderUid,
        productName: order.productName,
        amountMinor: order.amountMinor,
        currency: order.currency,
        creditAmount: order.creditAmount,
      },
      reason ?? null,
    );
    saveMockState(STORAGE_KEY, orders);

    return toRefund(201);
  }),
];
