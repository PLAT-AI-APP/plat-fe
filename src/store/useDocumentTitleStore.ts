import { create } from "zustand";

interface DocumentTitleState {
  /** 화면이 받아 온 데이터로 정하는 탭 제목(캐릭터 이름 등). 아직 모르면 null. */
  pageTitle: string | null;
  setPageTitle: (pageTitle: string | null) => void;
}

export const useDocumentTitleStore = create<DocumentTitleState>((set) => ({
  pageTitle: null,
  setPageTitle: (pageTitle) => set({ pageTitle }),
}));
