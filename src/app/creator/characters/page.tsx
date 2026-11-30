import React, { Suspense } from "react";
import { Metadata } from "next";
import CharacterEarningList from "./CharacterEarningList";

export const metadata: Metadata = {
  title: "캐릭터별 수익",
};

// 목록이 주소의 정렬·검색어·쪽을 읽어(useSearchParams) 정적 생성에는 Suspense 경계가 필요하다.
const CharacterEarningListPage = () => (
  <Suspense>
    <CharacterEarningList />
  </Suspense>
);

export default CharacterEarningListPage;
