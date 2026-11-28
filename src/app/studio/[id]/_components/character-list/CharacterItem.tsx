"use client";

import { AnimatePresence } from "framer-motion";
import React, { useRef } from "react";
import ResourceImage from "@/components/ResourceImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUniverseDeleteMutation } from "@/api/universe/deleteUniverse";
import CharacterMenuPopover from "@/components/popover/CharacterMenuPopover";
import IconButton from "@/components/ui/IconButton";
import useToggle from "@/hooks/common/useToggle";
import { ChatFill, Dots } from "@/icons";
import { formatStatCount } from "@/lib/utils";
import { showAppToast } from "@/lib/toast";
import { useLocaleStore } from "@/store/useLocaleStore";
import { useFillViewerName } from "@/hooks/data/useFillViewerName";

interface CharacterItemProps {
  chatCount: number;
  id: string;
  isPublic: boolean;
  tagList: string[];
  thumbnail: string;
  title: string;
  description: string;
  onDeleted?: () => void;
}

const CharacterItem = ({
  chatCount,
  id,
  isPublic,
  tagList,
  thumbnail,
  title: rawTitle,
  description: rawDescription,
  onDeleted,
}: CharacterItemProps) => {
  const fillViewerName = useFillViewerName();
  const title = fillViewerName(rawTitle);
  const description = fillViewerName(rawDescription);
  const t = useTranslations();
  const locale = useLocaleStore((state) => state.locale);
  const selectorT = useTranslations("selector");
  const profileT = useTranslations("profile");
  const studioT = useTranslations("studio");
  const router = useRouter();
  const { mutate: deleteUniverse, isPending: isDeleting } =
    useUniverseDeleteMutation();
  const triggerRef = useRef(null);
  const { isOpen, toggle } = useToggle();

  const handleDeleteConfirm = () => {
    if (isDeleting) return;

    deleteUniverse(id, {
      onSuccess: () => {
        showAppToast("success", t("toast.characterDeleted"));
        onDeleted?.();
      },
      onError: () => {
        showAppToast("error", t("toast.characterDeleteFailed"));
      },
    });
  };

  const handleDeleteClick = () => {
    handleDeleteConfirm();
  };

  const handleEditClick = () => {
    router.push(`/character-creat?universeId=${id}`);
  };

  return (
    <article className="relative flex gap-2 rounded-2xl px-3 py-2.5 transition-colors hover:bg-card">
      {/*
        카드 전체를 덮는 링크. router.push 로는 미리 받기가 없어 누른 뒤에야 상세를 받기 시작했다.
        메뉴 버튼은 링크 위(z-10)에 둔다. 메뉴가 열려 있을 때 카드를 누르면 메뉴만 닫히게 이동을 막는다.
      */}
      <Link
        href={`/characters/${id}`}
        aria-label={title}
        onClick={(event) => {
          if (isOpen) event.preventDefault();
        }}
        className="absolute inset-0 rounded-2xl"
      />
      <ResourceImage
        src={thumbnail}
        alt={studioT("characterImageAlt", { title })}
        width={82}
        height={82}
        className="h-20.5 w-20.5 rounded-xl"
      />

      <div
        id="character-info-container"
        className="flex flex-1 flex-col justify-between"
      >
        <section className="flex flex-col">
          <header className="flex items-center justify-between">
            <h3 className="title-3">{title}</h3>
            <div className="relative z-10">
              <IconButton
                ref={triggerRef}
                size="sm"
                onClick={(event) => {
                  event.stopPropagation();
                  toggle();
                }}
                aria-label={profileT("moreMenu")}
              >
                <Dots className="size-3.5" />
              </IconButton>

              <AnimatePresence>
                {isOpen && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <CharacterMenuPopover
                      onClose={toggle}
                      triggerRef={triggerRef}
                      onDelete={handleDeleteClick}
                      onEdit={handleEditClick}
                    />
                  </div>
                )}
              </AnimatePresence>
            </div>
          </header>

          <p className="body-7 line-clamp-1 whitespace-pre-line pr-5 text-font-2">
            {description}
          </p>

          <footer className="body-7 flex gap-1 pb-0.5 pt-1 text-font-2">
            <span className="flex items-center gap-1">
              <ChatFill className="h-3.5 w-3.5" />
              {formatStatCount(chatCount, locale)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{isPublic ? selectorT("public") : selectorT("private")}</span>
          </footer>
        </section>

        <aside className="flex items-center gap-1.5 text-font-2">
          <ul className="flex gap-0.5">
            {tagList.map((tag, index) => (
              <li key={index} className="body-8 text-brand-dark">
                #{tag}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </article>
  );
};

export default CharacterItem;
