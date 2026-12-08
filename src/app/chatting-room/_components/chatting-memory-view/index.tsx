"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRoomMemoryQuery, type RoomMemory } from "@/api/room/getRoomMemory";
import {
  CHAT_MEMORY_CHANGED_CODE,
  usePatchRoomMemoryMutation,
} from "@/api/room/patchRoomMemory";
import { ArrowLeft, Storage } from "@/icons";
import { useAutoResizeTextarea } from "@/hooks/form/useAutoResizeTextarea";
import { showAppToast } from "@/lib/toast";

/** 서버 PatchRoomMemoryRequest.MAX_LENGTH 와 같다. */
const MEMORY_MAX_LENGTH = 2000;
const MEMORY_MIN_ROWS = 6;
/** 유저노트보다 긴 글이라 더 늘린다. 넘치면 입력칸 안에서 스크롤한다. */
const MEMORY_MAX_ROWS = 20;

interface ChattingMemoryViewProps {
  roomId: string;
  onBack: () => void;
  /** 저장하지 않은 수정이 있는지. 사이드바가 이 화면을 벗어나기 전에 물어볼지 정한다. */
  onDirtyChange?: (isDirty: boolean) => void;
}

const ChattingMemoryView = ({
  roomId,
  onBack,
  onDirtyChange,
}: ChattingMemoryViewProps) => {
  const t = useTranslations("chatRoom.sidebar");
  const { data: saved, refetch } = useRoomMemoryQuery(roomId);
  const { mutate: patchMemory, isPending } = usePatchRoomMemoryMutation();
  // 고치기 시작한 시점의 throughMessageId 를 함께 쥔다. 그 뒤 새로 요약된 기억을 옛 내용으로 덮지 않기 위해서다.
  const [draft, setDraft] = useState<RoomMemory | null>(null);

  const value = draft?.memory ?? saved?.memory ?? "";
  const isDirty = draft !== null && draft.memory.trim() !== saved?.memory.trim();
  const { textareaRef } = useAutoResizeTextarea({
    maxRows: MEMORY_MAX_ROWS,
    value,
  });

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);
  // 화면이 닫히면 더는 고치던 내용이 없다.
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const handleChange = (memory: string) => {
    setDraft({
      memory,
      throughMessageId: (draft ?? saved)?.throughMessageId ?? null,
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || isPending) return;

    patchMemory(
      { roomId, ...draft, memory: draft.memory.trim() },
      {
        onSuccess: () => {
          setDraft(null);
          showAppToast("success", t("memorySavedToast"));
        },
        onError: async (error) => {
          if (error.code !== CHAT_MEMORY_CHANGED_CODE) return;
          await refetch();
          setDraft(null);
          showAppToast("info", t("memoryChangedToast"));
        },
      },
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full flex-col gap-5 overflow-hidden bg-dark p-5"
    >
      <button
        type="button"
        onClick={onBack}
        className="flex size-5 items-center justify-center text-font-2 transition-colors hover:text-font-1"
        aria-label={t("backToSettings")}
      >
        <ArrowLeft className="size-5" />
      </button>

      <section className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
        <header className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Storage className="size-6 text-font-2" />
            <h2 className="body-3 text-font-1">{t("pastConversations")}</h2>
          </div>
          <p className="body-6 text-font-2">{t("memoryDescription")}</p>
        </header>

        <div className="flex flex-col gap-3">
          <div className="flex rounded-lg border border-main bg-darkest px-2 py-3 transition-colors focus-within:field-focus!">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(event) => handleChange(event.target.value)}
              readOnly={!saved || isPending}
              rows={MEMORY_MIN_ROWS}
              maxLength={MEMORY_MAX_LENGTH}
              placeholder={t("memoryPlaceholder")}
              aria-label={t("pastConversations")}
              className="focus-ring-none body-6 custom-scrollbar w-full resize-none bg-transparent text-font-1 outline-none placeholder:text-font-disabled"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="body-7 text-font-2">
              {value.length}/{MEMORY_MAX_LENGTH}
            </span>

            <button
              type="submit"
              disabled={isPending || !isDirty}
              className="body-7 rounded border border-main bg-btn-hover px-3 py-1 text-font-1 transition-colors hover:bg-card-selected disabled:cursor-default disabled:opacity-50"
            >
              {t("memorySaveButton")}
            </button>
          </div>
        </div>
      </section>
    </form>
  );
};

export default ChattingMemoryView;
