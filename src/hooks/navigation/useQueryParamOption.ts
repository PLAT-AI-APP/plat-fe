import { useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { buildSearchHref, navigateShallow } from "@/lib/shallowUrl";

/**
 * 정해진 선택지 중 하나(탭·정렬·분류)를 주소의 쿼리에 둔다. 화면 안에만 두면 상세페이지에 다녀오거나
 * 새로고침했을 때 처음 값으로 돌아간다.
 *
 * 주소는 누구나 고칠 수 있어 선택지에 없는 값은 기본값으로 본다. 기본값은 주소에서 뺀다.
 */
export const useQueryParamOption = <T extends string>(
  key: string,
  options: readonly T[],
  fallback: T,
) => {
  const raw = useSearchParams().get(key);
  const value = options.find((option) => option === raw) ?? fallback;

  const setValue = useCallback(
    (next: T) => {
      navigateShallow(
        buildSearchHref({ [key]: next === fallback ? null : next }),
        "replace",
      );
    },
    [key, fallback],
  );

  return [value, setValue] as const;
};
