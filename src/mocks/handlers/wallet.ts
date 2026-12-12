import { http, HttpResponse } from "msw";
import { endpoint } from "../utils";
import { getMockPurchasedCredits } from "./payment";
import type { WalletBalance } from "@/type/wallet";

const mockWalletBalance: WalletBalance = {
  balance: 1234,
  lockedBalance: 0,
  availableBalance: 1234,
};

export const walletHandlers = [
  http.get(endpoint("/wallet/balance"), () => {
    // 목업으로 결제한 만큼 잔액이 늘어난다.
    const purchased = getMockPurchasedCredits();

    return HttpResponse.json({
      ...mockWalletBalance,
      balance: mockWalletBalance.balance + purchased,
      availableBalance: mockWalletBalance.availableBalance + purchased,
    });
  }),
];
