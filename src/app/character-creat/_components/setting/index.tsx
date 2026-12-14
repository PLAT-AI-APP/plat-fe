"use client";

import Link from "next/link";
import AdultBadge from "@/components/adult/AdultBadge";
import Switch from "@/components/ui/Switch";
import React, { MouseEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormContext, useWatch } from "react-hook-form";
import TagAddModal from "@/components/modal/TagAddModal";
import { ArrowRight } from "@/icons";
import CheckboxEmpty from "@/icons/CheckboxEmpty";
import CheckboxFill from "@/icons/CheckboxFill";
import { LEGAL_LINKS } from "@/constants/legal";
import { cn } from "@/lib/utils";
import { CharacterCreateFormValues } from "@/schema/character.schema";
import { useHashtagListQuery } from "@/api/hashtag/getHashtagList";
import Button from "@/components/ui/Button";
import { useAdultAccess, useAdultVerified } from "@/hooks/data/useAdultAccess";
import { useAdultUnlock } from "@/hooks/data/useAdultUnlock";
import { ADULT_FEATURE_ENABLED, isVerificationValid } from "@/lib/adultAccess";
import { showAppToast } from "@/lib/toast";
import { useModalStore } from "@/store/useModalStore";
import { useUserStore } from "@/store/useUserStore";
import type { UniverseCreateTendency } from "@/api/universe/postUniverseCreate";
import type { ChatViewMode } from "@/type/chat";

const VIEW_MODE_LIST: ChatViewMode[] = ["CHAT", "NOVEL"];

const TENDENCY_LIST: UniverseCreateTendency[] = [
  "ALL",
  "MALE_ORIENTED",
  "FEMALE_ORIENTED",
];

interface SettingProps {
  /** 수정 화면에는 권리 책임 동의 항목이 없다. */
  isEditMode: boolean;
  /** 저장된 세계관이 성인이었는지. 스위치를 끄면 검수 대기로 돌아간다는 안내의 기준이다. */
  wasAdult?: boolean;
  /** 수정 화면에서만 넘긴다. 있으면 맨 아래에 캐릭터 삭제 항목이 붙는다. */
  onDelete?: () => void;
}

const Setting =({ isEditMode, wasAdult = false, onDelete }: SettingProps) => {
  const t = useTranslations("characterCreate.settings");
  const selectorT = useTranslations("selector");
  const { setValue, control } = useFormContext<CharacterCreateFormValues>();
  const tagList = useWatch({ control, name: "tagIds" });
  const isTagFull = tagList.length >= 5;
  const isPublicWatch = useWatch({ control, name: "isPublic" });
  const allowComments = useWatch({ control, name: "allowComments" });
  const tendency = useWatch({ control, name: "tendency" });
  const defaultViewMode = useWatch({ control, name: "defaultViewMode" });
  const rightsAgreed = useWatch({ control, name: "rightsAgreed" }) ?? false;
  const adultT = useTranslations("adultVerification.create");
  const isAdult = useWatch({ control, name: "adult" }) ?? false;
  const openModal = useModalStore((state) => state.openModal);
  // /users/me 가 오기 전에는 토큰 클레임으로 판단한다. 서버도 토큰으로 판단한다.
  const adultVerifiedUntil = useUserStore((state) => state.user?.adultVerifiedUntil);
  const adultContentEnabled = useUserStore((state) => state.user?.adultContentEnabled);
  const tokenAdultVerified = useAdultVerified();
  const tokenAdultAccess = useAdultAccess();
  const isAdultVerified =
    adultVerifiedUntil !== undefined
      ? isVerificationValid(adultVerifiedUntil)
      : tokenAdultVerified;
  // 19 토글을 끄면 미인증과 같다 — 성인 세계관을 만들 수도 없다.
  const isAdultAccessible =
    adultVerifiedUntil !== undefined
      ? isAdultVerified && (adultContentEnabled ?? false)
      : tokenAdultAccess;
  const { unlock: unlockAdult } = useAdultUnlock();
  // 켜기는 성인인증 + 19 토글이 있어야 한다. 이미 켜진 세계관을 끄는 것은 언제나 된다.
  const isAdultToggleDisabled = !isAdultAccessible && !isAdult;
  const { data: hashtagList } = useHashtagListQuery();
  const tendencyLabelByValue: Record<UniverseCreateTendency, string> = {
    ALL: selectorT("all"),
    MALE_ORIENTED: selectorT("male"),
    FEMALE_ORIENTED: selectorT("female"),
  };

  const handleIsPublic = (isPublic: boolean) => {
    setValue("isPublic", isPublic, { shouldDirty: true, shouldValidate: true });
  };

  const handleAllowComments = (nextAllowComments: boolean) => {
    setValue("allowComments", nextAllowComments, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleAdult = (nextAdult: boolean) => {
    if (nextAdult && !isAdultAccessible) {
      unlockAdult();
      return;
    }
    setValue("adult", nextAdult, { shouldDirty: true, shouldValidate: true });

    if (nextAdult) return;
    // 성인 해시태그는 성인 세계관에만 붙는다(서버 400). 끄면 고른 성인 태그를 함께 뺀다.
    const adultTagIds = new Set(
      (hashtagList?.tags ?? []).filter((tag) => tag.isAdult).map((tag) => tag.id),
    );
    const remainingTags = tagList.filter((tag) => !adultTagIds.has(tag.id));
    if (remainingTags.length !== tagList.length) {
      setValue("tagIds", remainingTags, { shouldDirty: true, shouldValidate: true });
      showAppToast("info", adultT("adultTagsRemoved"));
    }
  };

  // 임시저장 기준과 비교하지 않도록 dirty 로 치지 않는다(초안에 싣지 않는 값이다).
  const toggleRightsAgreed = () => {
    setValue("rightsAgreed", !rightsAgreed);
  };

  const handleDefaultViewMode = (nextViewMode: ChatViewMode) => {
    setValue("defaultViewMode", nextViewMode, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const viewModeLabelByValue: Record<ChatViewMode, string> = {
    CHAT: t("defaultViewModeChat"),
    NOVEL: t("defaultViewModeNovel"),
  };

  const handleTendency = (nextTendency: UniverseCreateTendency) => {
    setValue("tendency", nextTendency, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const [isTagModal, setIsTagModal] = useState(false);
  const toggleIsTagModal = (e?: MouseEvent) => {
    e?.stopPropagation();
    setIsTagModal((prev) => !prev);
  };

  return (
    <section className="flex flex-col gap-9">
      <section className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="title-3 text-font-1">{t("publicLabel")}</h3>
          <p className="body-6 text-font-2">{t("publicHelp")}</p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isPublicWatch}
          onClick={() => handleIsPublic(!isPublicWatch)}
          className={cn(
            "relative flex h-6 w-11 shrink-0 items-center rounded-full bg-card p-0.5 transition-colors",
            isPublicWatch && "bg-brand",
          )}
        >
          <span
            className={cn(
              "size-5 rounded-full bg-font-1 transition-transform",
              isPublicWatch ? "translate-x-5" : "translate-x-0",
            )}
            aria-hidden="true"
          />
        </button>
      </section>

      <section className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="title-3 text-font-1">{t("commentAllowLabel")}</h3>
          <p className="body-7 text-font-2">{t("commentAllowHelp")}</p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={allowComments}
          onClick={() => handleAllowComments(!allowComments)}
          className={cn(
            // 설명이 두 줄이 되면 토글이 눌려 동그라미가 밖으로 나간다.
            "relative h-6 w-[45px] shrink-0 rounded-full bg-card transition-colors",
            allowComments && "bg-brand",
          )}
        >
          <span
            className={cn(
              "absolute left-[3px] top-1/2 size-[18px] -translate-y-1/2 rounded-full bg-font-1 transition-transform",
              allowComments && "translate-x-[21px]",
            )}
            aria-hidden="true"
          />
        </button>
      </section>

      {ADULT_FEATURE_ENABLED && (
        <section className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="title-3 flex items-center gap-1.5 text-font-1">
                {adultT("label")}
                <AdultBadge />
              </span>
              <p className="body-7 text-font-2">{adultT("help")}</p>
            </div>

            <Switch
              size="label"
              tone="danger"
              checked={isAdult}
              label={adultT("label")}
              disabled={isAdultToggleDisabled}
              onChange={handleAdult}
              themeIcon={false}
              className="mt-1 disabled:cursor-not-allowed"
              thumbContent={
                <span aria-hidden="true" className="text-[11px] font-extrabold leading-none tracking-[-0.04em]">
                  19
                </span>
              }
            />
          </div>

          {/* 성인이던 세계관의 분류를 풀면 일반 목록에 바로 섞이지 않도록 검수 대기로 돌아간다. */}
          {isEditMode && wasAdult && !isAdult && (
            <p
              role="note"
              className="body-7 rounded-xl border border-main px-4 py-3 text-font-1"
            >
              {adultT("releaseNotice")}
            </p>
          )}

          {!isAdultAccessible && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-darkest px-4 py-3">
              <p className="body-7 text-font-2">
                {isAdultVerified ? adultT("requiresToggle") : adultT("requiresVerification")}
              </p>
              <Button size="sm" variant="brandSoft" onClick={unlockAdult}>
                {isAdultVerified ? adultT("enableToggle") : adultT("verify")}
              </Button>
            </div>
          )}
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="title-3 text-font-1">
            {t("tendencyLabel")} <span className="text-font-accents">*</span>
          </h3>
          <p className="body-6 text-font-2">{t("tendencyHelp")}</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {TENDENCY_LIST.map((item) => {
            const isActive = tendency === item;

            return (
              <button
                key={item}
                type="button"
                onClick={() => handleTendency(item)}
                className={cn(
                  "body-5 flex h-10 items-center justify-center rounded-xl",
                  isActive
                    ? "bg-brand/10 text-brand-dark"
                    : "bg-darkest text-font-2",
                )}
              >
                {tendencyLabelByValue[item]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="title-3 text-font-1">{t("defaultViewModeLabel")}</h3>
          <p className="body-6 text-font-2">{t("defaultViewModeHelp")}</p>
        </div>

        <div role="radiogroup" aria-label={t("defaultViewModeLabel")} className="grid grid-cols-2 gap-2">
          {VIEW_MODE_LIST.map((item) => {
            const isActive = defaultViewMode === item;

            return (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => handleDefaultViewMode(item)}
                className={cn(
                  "body-5 flex h-10 items-center justify-center rounded-xl",
                  isActive
                    ? "bg-brand/10 text-brand-dark"
                    : "bg-darkest text-font-2",
                )}
              >
                {viewModeLabelByValue[item]}
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-2">
        <section className="flex flex-col gap-2">
          <h3 className="title-3 text-font-1">
            {t("tagLabel", { count: tagList.length })}{" "}
            <span className="text-font-accents">*</span>
          </h3>

          <button
            type="button"
            onClick={toggleIsTagModal}
            className="body-5 flex h-11 items-center justify-between rounded-xl border border-main bg-darkest px-4 text-font-2 hover:bg-btn-hover hover:text-font-1"
          >
            <span>
              {isTagFull ? t("tagFullPlaceholder") : t("tagPlaceholder")}
            </span>
            <ArrowRight className="size-3 text-font-2" />
          </button>
        </section>

        <div className="body-7 flex items-center justify-between gap-3 text-font-2">
          <span className="shrink-0">
            {t("selectedTagCount", { count: tagList.length })}
          </span>

          {tagList.length > 0 && (
            <ul className="no-scrollbar flex min-w-0 justify-end gap-2 overflow-x-auto whitespace-nowrap">
              {tagList.map((tag) => (
                <li key={tag.id} className="shrink-0 text-brand">
                  #{tag.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 마지막 탭의 마지막 항목 = 등록 직전 단계. 동의해야 등록 버튼이 열린다. */}
      {!isEditMode && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4">
            <h3 className="title-3 text-font-1">
              {t("rightsLabel")} <span className="text-font-accents">*</span>
            </h3>
            <Link
              href={LEGAL_LINKS.terms}
              target="_blank"
              rel="noopener noreferrer"
              className="body-7 flex shrink-0 items-center gap-1 text-font-2 hover:text-font-1"
            >
              {t("rightsTermsLink")}
              <ArrowRight className="size-2.5" aria-hidden="true" />
            </Link>
          </div>

          <button
            id="rights-agreement"
            type="button"
            role="checkbox"
            aria-checked={rightsAgreed}
            onClick={toggleRightsAgreed}
            className={cn(
              "flex w-full items-start gap-2.5 rounded-xl border px-4 py-3.5 text-left transition-colors",
              rightsAgreed
                ? "border-font-disabled bg-card text-font-1"
                : "border-main bg-darkest text-font-2 hover:bg-btn-hover hover:text-font-1",
            )}
          >
            {rightsAgreed ? (
              <CheckboxFill className="size-5 shrink-0 text-brand" />
            ) : (
              <CheckboxEmpty className="size-5 shrink-0 text-font-2" />
            )}
            <span className="body-6 break-keep">{t("rightsAgreement")}</span>
          </button>

          <p className="body-7 text-font-2">{t("rightsHelp")}</p>
        </section>
      )}

      {isEditMode && onDelete && (
        <section className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="title-3 text-font-1">{t("deleteLabel")}</h3>
            <p className="body-7 text-font-2">{t("deleteHelp")}</p>
          </div>

          <Button
            variant="dangerSubtle"
            onClick={onDelete}
            className="h-[42px] px-[26px]"
          >
            {t("deleteButton")}
          </Button>
        </section>
      )}

      {isTagModal && <TagAddModal onClose={toggleIsTagModal} />}
    </section>
  );
};

export default Setting;
