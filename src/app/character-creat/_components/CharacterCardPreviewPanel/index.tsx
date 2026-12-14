"use client";

import { useTranslations } from "next-intl";
import { useFormContext, useWatch } from "react-hook-form";
import { useFillViewerName } from "@/hooks/data/useFillViewerName";
import { CharacterCreateFormValues } from "@/schema/character.schema";
import PreviewCard from "./_components/PreviewCard";

const CharacterCardPreviewPanel = () => {
  const t = useTranslations("characterCreate.cardPreview");
  const { control } = useFormContext<CharacterCreateFormValues>();
  const fillViewerName = useFillViewerName();
  const title = useWatch({ control, name: "title" });
  const description = useWatch({ control, name: "characterIntroduce" });
  const image = useWatch({ control, name: "representativeImage" });

  // 카드 미리보기는 프로필 탭에서 입력한 값이 홈/목록 카드에 어떻게 보이는지 즉시 보여줍니다.
  const previewTitle = fillViewerName(title?.trim() || t("titleFallback"));
  const previewDescription = fillViewerName(
    description?.trim() || t("descriptionFallback"),
  );
  const previewCreatorName = t("creatorFallback");

  return (
    <section className="flex h-full min-h-0 w-full max-w-[693px] flex-col overflow-y-auto rounded-3xl bg-darker p-4">
      <header className="flex h-12 items-center rounded-2xl bg-darkest px-4">
        <h2 className="title-3 text-font-1">{t("cardPreview")}</h2>
        <span className="body-3 px-3 text-font-2" aria-hidden="true">
          |
        </span>
        <p className="body-3 text-font-2">{t("detailPreview")}</p>
      </header>

      {/* 두 카드가 한 줄에 안 들어가면 아래로 내린다. 가운데 정렬로 넘치면 왼쪽 카드는 스크롤로도 볼 수 없다. */}
      <div className="flex flex-1 flex-wrap content-start items-start justify-center gap-10 pt-[145px] max-sm:pt-8">
        <div className="flex flex-col gap-3">
          <p className="title-5 text-font-disabled">{t("cardOne")}</p>
          <PreviewCard
            size="S"
            image={image}
            title={previewTitle}
            description={previewDescription}
            creatorName={previewCreatorName}
            chatCount={235}
          />
        </div>

        <div className="flex flex-col gap-3">
          <p className="title-5 text-font-disabled">{t("cardTwo")}</p>
          <PreviewCard
            size="M"
            image={image}
            title={previewTitle}
            description={previewDescription}
            creatorName={previewCreatorName}
            chatCount={235}
          />
        </div>
      </div>
    </section>
  );
};

export default CharacterCardPreviewPanel;
