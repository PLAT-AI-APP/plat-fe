"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ModalLayout } from "../ModalLayout";
import { Close } from "@/icons";
import { BirthDateInput } from "../BirthDateInput";
import ActiveButton from "../ActiveButton";
import { useUserStore } from "@/store/useUserStore";
import { useUpdateMyInfoMutation } from "@/api/user/patchMyInfo";
import { useFormServerError } from "@/hooks/form/useFormServerError";
import {
  profileEditFormSchema,
  ProfileEditFormType,
} from "@/schema/profile.schema";
import ProfileImageField from "../field/ProfileImageField";
import NicknameField from "../field/NicknameField";
import BioField from "../field/BioField";
import GenderField from "../field/GenderField";
import AccountField from "../field/AccountField";
import VerificationField from "../field/VerificationField";
import { ProfileEditModalProps } from "@/type/modal";
import { useModalStore } from "@/store/useModalStore";
import { focusFirstFieldError } from "@/lib/formError";
import { useTranslateText } from "@/hooks/i18n/useTranslateText";

const ProfileEditForm = ({ onClose }: ProfileEditModalProps) => {
  const t = useTranslations("modalUi.profileEdit");
  const commonT = useTranslations("modalUi.common");
  const translateText = useTranslateText();
  const {
    handleSubmit,
    watch,
    setFocus,
    formState: { isValid },
  } = useFormContext<ProfileEditFormType>();
  const { mutate: updateMyInfo, isPending: isUpdating } =
    useUpdateMyInfoMutation();
  const { setFieldErrors } = useFormServerError<ProfileEditFormType>();
  const openModal = useModalStore((state) => state.openModal);
  const birth = watch("birth");
  // 본인인증으로 확정된 생년월일은 바꿀 수 없다(서버도 거절한다).
  const isBirthLocked = useUserStore((state) => state.user?.birthLocked === true);
  const verificationT = useTranslations("adultVerification.field");

  const onSave = (data: ProfileEditFormType) => {
    updateMyInfo(
      {
        bio: data.bio || "",
        // 잠긴 생년월일은 보내지 않는다(빈 값이면 요청에서 빠진다).
        birth: isBirthLocked ? "" : data.birth,
        gender: data.gender,
        profileImgFile: data.profileImgFile || "",
        nickname: data.nickname,
      },
      {
        onSuccess: () => onClose(),
        onError: (err) => {
          setFieldErrors(err.fields);
        },
      },
    );
  };

  return (
    <form
      onSubmit={handleSubmit(onSave, (formErrors) =>
        focusFirstFieldError(formErrors, setFocus, translateText),
      )}
      className="flex flex-col"
    >
      <header className="flex items-center justify-between pb-8">
        <h2 className="title-1">{t("title")}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={commonT("close")}
          className="flex size-5 items-center justify-center"
        >
          <Close className="h-5 w-5" />
        </button>
      </header>

      {/* 스크롤은 배경 모달(ModalLayout)이 이미 처리합니다 — 여기서 또 걸면 이중 스크롤이 생깁니다. */}
      <section id="profile-form-body" className="flex flex-1 flex-col">
        <ProfileImageField />

        <div className="flex flex-col gap-6">
          <NicknameField />
          <BioField />
          <div className="flex flex-col gap-2">
            <BirthDateInput
              value={birth}
              disabled={isBirthLocked}
              aria-readonly={isBirthLocked}
              className={isBirthLocked ? "opacity-70" : undefined}
            />
            {isBirthLocked && (
              <p className="body-7 text-font-2">{verificationT("birthLocked")}</p>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <GenderField />
            {/* 선택 개인정보는 수집·이용 목적과 거부 권리를 입력하는 곳에서 알린다(개인정보보호법 제15·22조). */}
            <p className="body-7 text-font-2">{t("optionalInfoNotice")}</p>
          </div>
          <AccountField />
          <VerificationField />
        </div>

        <footer className="mt-4 flex justify-end gap-9">
          <button
            type="button"
            onClick={() => openModal("FIND_PASSWORD")}
            className="body-5 w-fit text-font-2 underline hover:text-font-1"
          >
            {t("changePassword")}
          </button>
        </footer>

        <ActiveButton
          text={t("submit")}
          type="submit"
          isActive={isValid}
          isPending={isUpdating}
          className="mt-10 mb-5 rounded-xl"
        />
      </section>
    </form>
  );
};

const ProfileEditModal = ({ onClose }: ProfileEditModalProps) => {
  const user = useUserStore((state) => state.user);

  const methods = useForm<ProfileEditFormType>({
    mode: "onChange",
    resolver: zodResolver(profileEditFormSchema),
    defaultValues: {
      profileImg: user?.profileImage || "",
      profileImgFile: "",
      birth: user?.birth || "",
      email: user?.email || "",
      gender: user?.gender || "",
      bio: user?.bio || "",
      nickname: user?.nickname || "",
      provider: user?.provider || "EMAIL",
    },
  });

  return (
    <ModalLayout
      onClose={onClose}
      hasBackground
      className="min-h-[min(28.125rem,90dvh)] max-h-160 w-150 max-w-[80vw] p-5"
    >
      <FormProvider {...methods}>
        <ProfileEditForm onClose={onClose} />
      </FormProvider>
    </ModalLayout>
  );
};

export default ProfileEditModal;
