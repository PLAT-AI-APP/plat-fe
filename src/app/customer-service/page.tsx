import React, { Suspense } from "react";
import { Metadata } from "next";
import FaqContents from "./_components/FaqContents";

export const metadata: Metadata = {
  title: "고객센터",
};

// FaqContents 가 주소의 분류를 읽어(useSearchParams) 정적 생성에는 Suspense 경계가 필요하다.
const CustomerServicePage = () => (
  <Suspense>
    <FaqContents />
  </Suspense>
);

export default CustomerServicePage;
