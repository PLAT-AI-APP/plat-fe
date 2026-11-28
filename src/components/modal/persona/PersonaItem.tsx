import { AnimatePresence, m } from "framer-motion";
import { LIST_ITEM_MOTION } from "@/components/motion/ListMotion";
import React, { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Dots } from "@/icons";
import { Persona } from "@/type/persona";
import { useDialogStore } from "@/store/useDialogStore";
import { useModalStore } from "@/store/useModalStore";
import PersonaMenuPopover from "@/components/popover/PersonaMenuPopover";
import { useDeletePersonaMutation } from "@/api/persona/deletePersona";
import { isAppError, resolveErrorMessage } from "@/lib/apiError";

/** 채팅방이 쓰고 있는 페르소나는 지울 수 없습니다(PersonaService.deletePersona). */
const PERSONA_IN_USE_CODE = "PERSONA_IN_USE";

interface PersonaItemProps {
  persona: Persona;
  isActive: boolean;
  hasSelectedPersona: boolean;
  onSelect: (personaId: string) => void;
}

const PersonaItem = ({
  persona,
  isActive,
  hasSelectedPersona,
  onSelect,
}: PersonaItemProps) => {
  const t = useTranslations("modalUi.personaList");
  const commonT = useTranslations("modalUi.common");
  const deleteDialogT = useTranslations("dialog.personaDelete");
  const { name, description, isDefault } = persona;
  const openModal = useModalStore((state) => state.openModal);
  const openDialog = useDialogStore((state) => state.openDialog);
  const closeDialog = useDialogStore((state) => state.closeDialog);
  const { mutate: deletePersona } = useDeletePersonaMutation();
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isDimmed = hasSelectedPersona && !isActive;

  const openEditModal = () => {
    openModal("PERSONA_ADD", {
      isEditMode: true,
      personaId: persona.personaId,
      name,
      description,
    });
  };

  /**
   * 서버 메시지는 한국어 한 벌만 내려오므로(messages_ko.properties), 미리 아는 사유는
   * 프론트 번역으로 바꿔 말하고 나머지만 서버 문구를 그대로 씁니다.
   */
  const resolveDeleteErrorMessage = (error: unknown) =>
    isAppError(error) && error.code === PERSONA_IN_USE_CODE
      ? deleteDialogT("inUse")
      : resolveErrorMessage(error);

  const handleDeleteConfirm = () => {
    deletePersona(persona.personaId, {
      onSuccess: closeDialog,
      // 확인 다이얼로그까지 거친 흐름이라, 실패하면 닫지 않고 그 자리에서 이유를 말합니다.
      onError: (error) =>
        openDialog("PERSONA_DELETE", {
          personaName: name,
          errorMessage: resolveDeleteErrorMessage(error),
          onConfirm: handleDeleteConfirm,
        }),
    });
  };

  return (
    <m.li
      {...LIST_ITEM_MOTION}
      className={cn(
        "group flex w-full items-center rounded-2xl border pr-4 transition-colors",
        isActive
          ? "border-brand-dark bg-brand-opacity"
          : "border-transparent bg-card hover:bg-brand-opacity",
        isDimmed && "bg-darkest",
      )}
    >
      {/* 메뉴 버튼과 나란히 둔다. 항목 전체를 누르게 하면 키보드로는 고를 수 없었다. */}
      <button
        type="button"
        aria-pressed={isActive}
        onClick={() => onSelect(persona.personaId)}
        className="flex min-w-0 flex-1 cursor-pointer flex-col gap-2 rounded-2xl py-3 pr-2 pl-4 text-left"
      >
        <span className="flex items-center gap-2">
          <span
            className={cn(
              "title-3 truncate transition-colors",
              isActive ? "text-brand-dark" : "text-font-1",
            )}
          >
            {name}
          </span>
          {isDefault && (
            <span
              className={cn(
                "caption-2 shrink-0 rounded-lg px-1.5 py-1 text-brand",
                isDimmed ? "bg-card" : "bg-dark",
              )}
            >
              {commonT("defaultBadge")}
            </span>
          )}
        </span>
        {description && (
          <span className="body-5 line-clamp-1 min-w-full whitespace-nowrap text-font-2">
            {description}
          </span>
        )}
      </button>

      <div className="relative shrink-0">
        <button
          ref={menuTriggerRef}
          type="button"
          aria-label={t("menuAria", { name })}
          aria-expanded={isMenuOpen}
          className="flex items-center text-font-2 transition-colors hover:text-brand-dark"
          onClick={() => setIsMenuOpen((prev) => !prev)}
        >
          <Dots className="size-4 -rotate-90" aria-hidden="true" />
        </button>

        <AnimatePresence>
          {isMenuOpen && (
            <PersonaMenuPopover
              triggerRef={menuTriggerRef}
              onClose={() => setIsMenuOpen(false)}
              onEdit={openEditModal}
              onDelete={() =>
                openDialog("PERSONA_DELETE", {
                  personaName: name,
                  onConfirm: handleDeleteConfirm,
                })
              }
            />
          )}
        </AnimatePresence>
      </div>
    </m.li>
  );
};

export default PersonaItem;
