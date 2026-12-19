"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useProductsQuery } from "@/api/product/getProducts";
import { useFadeInAfterLoading } from "@/hooks/common/useFadeInAfterLoading";
import { usePostPaymentOrderMutation } from "@/api/payment/postPaymentOrder";
import { useFirstPurchaseEligibilityQuery } from "@/api/payment/getFirstPurchaseEligibility";
import { paymentQueryKeys } from "@/api/payment/queryKeys";
import { showAppToast } from "@/lib/toast";
import Token from "@/icons/Token";
import { cn, formatWithCommas, toMajorAmount } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { useRequireLogin } from "@/hooks/common/useRequireLogin";
import { useWalletStore } from "@/store/useWalletStore";
import { useUserStore } from "@/store/useUserStore";
import { useModalStore } from "@/store/useModalStore";
import type { Product } from "@/type/product";
import PolicyGuide from "./PolicyGuide";
import PurchaseConfirmDialog from "./PurchaseConfirmDialog";
import PaymentWindowOverlay, {
  type PendingPaymentWindow,
} from "./PaymentWindowOverlay";
import {
  canUsePaymentWindow,
  isMobileDevice,
  openBlankPaymentWindow,
  providerSegment,
} from "@/lib/paymentWindow";
import {
  isPaymentPreparing,
  isPortOneConfigured,
  loadSdk,
  requestPortOnePayment,
  type PayMethod,
} from "@/lib/portOnePayment";
import PaymentOpeningOverlay from "./PaymentOpeningOverlay";
import PageTitle from "@/components/PageTitle";
import { EmptyState, ErrorState } from "@/components/state";

/** 서버가 준 결제창 주소는 http(s) 일 때만 따른다. javascript: 같은 주소로는 이동하지 않는다. */
const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

/** 첫 충전 라벨의 네 갈래 반짝임. 이 카드에서만 쓰므로 아이콘 모음에 올리지 않는다. */
const Sparkle = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden className={className}>
    <path d="M6 0c.35 2.9 2.1 4.65 5 5-2.9.35-4.65 2.1-5 5-.35-2.9-2.1-4.65-5-5 2.9-.35 4.65-2.1 5-5Z" />
  </svg>
);

interface ProductListItemProps {
  product: Product;
  disabled: boolean;
  /** 로그인했지만 본인인증 전이다. 첫 충전 카드에 인증이 먼저라고 알린다. */
  needsIdentity: boolean;
  onPurchase: (product: Product) => void;
}

const ProductListItem = ({
  product,
  disabled,
  needsIdentity,
  onPurchase,
}: ProductListItemProps) => {
  const t = useTranslations();
  const { credits, price } = product;
  const displayPrice = toMajorAmount(price.amountMinor, price.currency);

  return (
    // 목록 항목(li) 자체를 버튼 역할로 쓰면 목록 구조가 보조기술에서 사라진다. 항목 안에 진짜 버튼을 둔다.
    <li>
      <button
        type="button"
        disabled={disabled}
        aria-busy={disabled || undefined}
        onClick={() => onPurchase(product)}
        className={cn(
          "relative flex w-full cursor-pointer flex-col gap-3 rounded-2xl px-5 py-4 text-left transition-colors disabled:cursor-wait disabled:opacity-60",
          product.firstPurchaseOnly
            ? "first-charge-card"
            : "border border-main hover:bg-btn-hover",
        )}
      >
        {product.firstPurchaseOnly && (
          <span className="flex items-center justify-between">
            <span className="first-charge-sheen inline-flex items-center gap-1 rounded-full bg-brand-opacity px-2.5 py-1 title-7 leading-none text-brand-dark">
              <Sparkle className="h-3 w-3" />
              {t("tokenCharge.badges.firstCharge")}
            </span>
            <span className="caption-2 text-font-2">
              {needsIdentity
                ? t("tokenCharge.firstChargeIdentityRequired")
                : t("tokenCharge.firstChargeOnce")}
            </span>
          </span>
        )}
        <span className="flex items-center justify-between">
          <span className="flex items-center gap-3">
            <Token className="h-8 w-8" />
            <span className="flex items-center gap-2">
              <span className="body-3 flex gap-1">
                <span>{formatWithCommas(credits.base)}</span>
                <span>{t("tokenCharge.noteUnit")}</span>
              </span>

              {credits.bonus > 0 && (
                <span className="title-3 text-brand-dark">
                  +{formatWithCommas(credits.bonus)}
                  {t("tokenCharge.bonusNoteUnit")}
                </span>
              )}
            </span>
          </span>

          <span className="title-3">
              {formatWithCommas(displayPrice)}
              {t("tokenCharge.priceUnit")}
          </span>
        </span>
      </button>
    </li>
  );
};

/** 상품 목록을 불러오는 동안 목록 자리를 유지하는 스켈레톤 */
const ProductListSkeleton = () => (
  <ul className="skeleton-motion flex flex-col gap-3">
    {Array.from({ length: 5 }).map((_, index) => (
      <li
        key={index}
        className="h-[74px] rounded-2xl border border-main bg-darker"
      />
    ))}
  </ul>
);

const subscribeNothing = () => () => {};

const TokenChargeContents = () => {
  const t = useTranslations();
  // 서버는 호스트를 모르므로 빌드 값으로만 판단하고, 브라우저에서 호스트까지 넣어 다시 본다.
  const preparing = useSyncExternalStore(
    subscribeNothing,
    () => isPaymentPreparing(window.location.host),
    () => isPaymentPreparing(null),
  );
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const availableBalance = useWalletStore(
    (state) => state.balance?.availableBalance ?? 0,
  );
  const {
    data: products,
    error,
    isLoading,
    isError,
    refetch,
  } = useProductsQuery();
  const { data: firstPurchase } = useFirstPurchaseEligibilityQuery();
  const buyer = useUserStore((state) => state.user);
  const identityVerifiedUntil = useUserStore(
    (state) => state.user?.identityVerifiedUntil,
  );
  // 본인인증은 1년 뒤 만료된다. 만료도 미인증으로 본다.
  const identityVerified =
    !!identityVerifiedUntil && new Date(identityVerifiedUntil) > new Date();
  const openModal = useModalStore((state) => state.openModal);
  const queryClient = useQueryClient();
  // 목록은 사람별로 거르지 않는다. 첫 구매 상품은 비로그인(누르면 로그인)이거나 대상일 때만 맨 위에 둔다.
  // 표시용 필터이고 실제로는 서버가 주문 단계에서 막는다.
  const showFirstPurchase = !isLoggedIn || !!firstPurchase?.eligible;
  const visibleProducts = products && [
    ...(showFirstPurchase
      ? products.filter((product) => product.firstPurchaseOnly)
      : []),
    ...products.filter((product) => !product.firstPurchaseOnly),
  ];
  const fadeInClassName = useFadeInAfterLoading(isLoading);
  const requireLogin = useRequireLogin();
  const { mutate: createPaymentOrder, isPending: isCreatingOrder } =
    usePostPaymentOrderMutation();

  const [pendingWindow, setPendingWindow] =
    useState<PendingPaymentWindow | null>(null);
  // 주문을 만들고 포트원 결제창으로 넘어가는 동안의 대기 화면.
  const [opening, setOpening] = useState(false);
  // 결제 전 확인 창에 띄운 상품. 동의하고 결제하기를 눌러야 주문을 만든다.
  const [confirmingProduct, setConfirmingProduct] = useState<Product | null>(
    null,
  );

  const handleSelectProduct = (product: Product) => {
    if (!requireLogin()) return;
    // 첫 충전은 본인인증한 계정만 산다. 인증을 마치면 같은 카드를 다시 누르면 된다(서버가 주문 때 다시 본다).
    if (product.firstPurchaseOnly && !identityVerified) {
      openModal("IDENTITY_VERIFICATION", { purpose: "identity" });
      return;
    }
    // 간편결제는 PC 에서 팝업으로만 열린다. 결제하기 클릭과 팝업 사이를 줄이려고 SDK 를 미리 받아 둔다.
    if (isPortOneConfigured()) loadSdk().catch(() => {});
    setConfirmingProduct(product);
  };

  // 주문을 만들면 서버가 PG 결제 준비까지 마친다. 결제창 주소가 오면(로컬 가짜 PG)
  // PC 는 새 창으로 띄우고 이 화면에서 결과를 기다리며, 휴대폰은 지금 창에서 이동한다.
  // 주소가 없으면(포트원) SDK 로 결제창을 띄운다.
  const handlePurchase = (product: Product, payMethod: PayMethod) => {
    setConfirmingProduct(null);

    // 포트원: 결제창은 새 창이 아니라 이 창에서 이동한다. 누르는 즉시 대기 화면을 띄우고 주문을 만든다.
    const portOne = isPortOneConfigured();
    if (portOne) setOpening(true);

    // 새 창은 클릭 순간에 열어야 팝업 차단에 걸리지 않는다. 막혔으면 null 이고, 지금 창에서 이동한다.
    const popup =
      !portOne && canUsePaymentWindow()
        ? openBlankPaymentWindow(t("tokenCharge.payment.popupOpening"))
        : null;

    createPaymentOrder(product.productId, {
      onSuccess: (order) => {
        // 포트원: SDK 가 이 창을 결제창으로 보낸다. 넘어갈 때까지 대기 화면을 그대로 둔다.
        if (
          order.pgProvider === "PORTONE" &&
          !order.redirectPcUrl &&
          !order.redirectMobileUrl
        ) {
          popup?.close();
          requestPortOnePayment({
            orderUid: order.orderUid,
            orderName: order.orderName || product.display.name,
            amountMinor: order.amountMinor,
            buyerName: buyer?.nickname ?? "",
            buyerEmail: buyer?.email ?? "",
            payMethod,
          }).catch(() => {
            setOpening(false);
            showAppToast("error", t("tokenCharge.payment.failed"));
          });
          return;
        }
        // 서버가 이동 주소로 답했다(로컬 가짜 PG). 대기 화면을 내리고 그 흐름으로 간다.
        setOpening(false);
        const redirectUrl = isMobileDevice()
          ? (order.redirectMobileUrl ?? order.redirectPcUrl)
          : (order.redirectPcUrl ?? order.redirectMobileUrl);
        if (!redirectUrl || !isHttpUrl(redirectUrl)) {
          popup?.close();
          showAppToast("error", t("tokenCharge.payment.failed"));
          return;
        }
        if (popup && !popup.closed) {
          popup.location.href = redirectUrl;
          setPendingWindow({
            orderUid: order.orderUid,
            provider: providerSegment(order.pgProvider),
            redirectUrl,
            popup,
          });
          return;
        }
        showAppToast("info", t("tokenCharge.payment.redirecting"));
        window.location.href = redirectUrl;
      },
      onError: (error) => {
        popup?.close();
        setOpening(false);
        // 다른 창에서 이미 결제했다. 대상 여부를 다시 받아 첫 구매 상품을 내린다(토스트는 전역 처리가 띄운다).
        if (error.code === "PAYMENT_FIRST_PURCHASE_USED") {
          queryClient.invalidateQueries({
            queryKey: paymentQueryKeys.firstPurchase(),
          });
        }
        // 인증이 그사이 만료됐다. 서버 문구 토스트와 함께 인증 창을 연다.
        if (error.code === "PAYMENT_IDENTITY_NOT_VERIFIED") {
          openModal("IDENTITY_VERIFICATION", { purpose: "identity" });
        }
      },
    });
  };

  return (
    <section className="w-full max-w-160 self-center pt-5">
      <PageTitle messageKey="tokenCharge.title" />

      {isLoggedIn && (
        <div className="mb-9 flex items-center justify-between gap-4 rounded-3xl border border-main bg-darker px-5 py-4">
          <div className="flex flex-col gap-2">
            <span className="body-5 text-font-2">
              {t("tokenCharge.myNote")}
            </span>
            <div className="title-1 flex items-center gap-2">
              <Token className="h-6 w-6" /> {formatWithCommas(availableBalance)}
            </div>
          </div>

          {/* 내역이 없으면 내역 페이지가 빈 상태를 안내하므로, 미리 조회해 버튼을 막지 않는다. */}
          <Link
            href="/usage-history"
            className="body-5 shrink-0 rounded-2xl bg-main px-4 py-2 text-font-1 transition-colors hover:bg-btn-hover"
          >
            {t("tokenCharge.viewUsageHistory")}
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-4">
        <h2 className="title-2 text-font-0">{t("tokenCharge.purchase")}</h2>

        {preparing && <EmptyState mood="peek" message={t("tokenCharge.preparing")} />}

        {!preparing && isLoading && <ProductListSkeleton />}

        {/* 서버가 준 사유와(개발 모드에서는) 실패한 요청까지 함께 보여주고 재시도를 제공한다. */}
        {!preparing && isError && <ErrorState error={error} onRetry={refetch} />}

        {!preparing && visibleProducts && visibleProducts.length === 0 && (
          <EmptyState mood="peek" message={t("tokenCharge.empty")} />
        )}

        {!preparing && visibleProducts && visibleProducts.length > 0 && (
          <ul className={cn("flex flex-col gap-3", fadeInClassName)}>
            {visibleProducts.map((product) => (
              <ProductListItem
                key={product.productId}
                product={product}
                disabled={isCreatingOrder || opening}
                needsIdentity={isLoggedIn && !identityVerified}
                onPurchase={handleSelectProduct}
              />
            ))}
          </ul>
        )}
      </div>

      <PolicyGuide />

      {confirmingProduct && (
        <PurchaseConfirmDialog
          product={confirmingProduct}
          onClose={() => setConfirmingProduct(null)}
          onConfirm={handlePurchase}
        />
      )}

      {opening && <PaymentOpeningOverlay onClose={() => setOpening(false)} />}

      {pendingWindow && (
        <PaymentWindowOverlay
          pending={pendingWindow}
          onClose={() => setPendingWindow(null)}
        />
      )}
    </section>
  );
};

export default TokenChargeContents;
