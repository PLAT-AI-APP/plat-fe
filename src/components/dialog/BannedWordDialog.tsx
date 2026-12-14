"use client";

import { useTranslations } from "next-intl";
import type { BannedWordDialogProps } from "@/type/dialog";
import Dialog from "./Dialog";

/** 금지어 때문에 저장되지 않았을 때, 어떤 단어를 고쳐야 하는지 알린다. */
const BannedWordDialog = ({ onClose, words }: BannedWordDialogProps) => {
  const t = useTranslations("dialog.bannedWord");

  return (
    <Dialog
      onClose={onClose}
      label="dialog.bannedWord.title"
      description={
        <div className="flex w-full flex-col gap-4">
          <p className="body-5 whitespace-pre-line break-keep text-font-2">{t("description")}</p>
          <ul className="flex max-h-[30dvh] flex-wrap gap-2 overflow-y-auto">
            {words.map((word) => (
              <li key={word} className="body-6 break-all rounded-lg bg-card px-3 py-1.5 text-font-error">
                {word}
              </li>
            ))}
          </ul>
        </div>
      }
      confirmFn={onClose}
    />
  );
};

export default BannedWordDialog;
