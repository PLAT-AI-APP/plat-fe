"use client";

import { useEffect } from "react";
import { useDocumentTitleStore } from "@/store/useDocumentTitleStore";

/** 데이터를 받아야 알 수 있는 탭 제목을 알린다. 실제로 쓰는 일은 DocumentTitle 한 곳이 맡는다. */
export const usePageTitle = (pageTitle: string | undefined) => {
  const setPageTitle = useDocumentTitleStore((state) => state.setPageTitle);

  useEffect(() => {
    setPageTitle(pageTitle || null);

    // 다른 화면으로 옮겼을 때 지난 제목이 따라가지 않게 비운다.
    return () => setPageTitle(null);
  }, [pageTitle, setPageTitle]);
};
