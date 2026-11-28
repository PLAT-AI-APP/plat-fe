"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import React, { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import EmailVerifySection from "@/app/(auth)/signup/_components/EmailVerifySection";
import ActiveButton from "@/components/ActiveButton";
import { ModalLayout } from "@/components/ModalLayout";
import IconButton from "@/components/ui/IconButton";
import { Close } from "@/icons";
import {
  passwordResetFormSchema,
  PasswordResetFormSchemaValues,
} from "@/schema/auth.schema";
import { FindPasswordModalProps } from "@/type/modal";
import PasswordReset from "./PasswordReset";

const FindPasswordModal = ({ onClose, stackIndex }: FindPasswordModalProps) => {
  const t = useTranslations("modalUi.passwordReset");
  const commonT = useTranslations("modalUi.common");
  const [step, setStep] = useState(1);
  const [isEmailVerified, setIsEmailVerified] = useState(false);

  const methods = useForm<PasswordResetFormSchemaValues>({
    mode: "onChange",
    reValidateMode: "onChange",
    resolver: zodResolver(passwordResetFormSchema),
    defaultValues: {
      email: "",
      code: "",
      password: "",
      passwordCheck: "",
    },
  });

  const onNextStep = () => {
    if (!isEmailVerified) return;
    setStep((prev) => prev + 1);
  };

  return (
    <ModalLayout
      onClose={onClose}
      hasBackground
      stackIndex={stackIndex}
      // 데스크톱은 안쪽 카드가 모양을 갖고, 좁은 화면은 바텀시트(껍데기)가 배경을 갖는다.
      className="border-none bg-transparent p-0 shadow-none max-sm:bg-darker"
    >
      <FormProvider {...methods}>
        <div className="relative">
          {step === 1 ? (
            <section className="w-screen max-w-97 rounded-3xl border border-main bg-darker px-6 py-9 max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0">
              <header className="flex flex-col gap-1.5 pr-8 pb-9">
                <h2 className="heading-3">{t("title")}</h2>
                <p className="body-5 text-font-2">{t("description")}</p>
              </header>

              <EmailVerifySection
                purpose="PASSWORD_RESET"
                onVerifiedChange={(isVerified) => {
                  setIsEmailVerified(isVerified);
                }}
              />

              <ActiveButton
                type="button"
                text={t("next")}
                isActive={isEmailVerified}
                onClick={onNextStep}
                className="mt-9 h-[45px] rounded-xl"
                textClassName="title-5"
              />
            </section>
          ) : (
            <PasswordReset />
          )}
          {/* 좁은 화면에서도 끌어 내리지 않고 바로 닫을 수 있게 둔다. 두 단계가 같은 버튼을 쓴다. */}
          <IconButton
            size="xs"
            onClick={onClose}
            aria-label={commonT("close")}
            className="absolute top-5 right-5"
          >
            <Close className="size-3.5" />
          </IconButton>
        </div>
      </FormProvider>
    </ModalLayout>
  );
};

export default FindPasswordModal;
