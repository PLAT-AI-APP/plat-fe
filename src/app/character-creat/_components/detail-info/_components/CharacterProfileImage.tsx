"use client";

import React from "react";
import UploadStatusOverlay from "@/components/motion/UploadStatusOverlay";
import ResourceImage from "@/components/ResourceImage";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useFormContext, useWatch } from "react-hook-form";
import { Close, ImageIcon, Plus } from "@/icons";
import { CharacterCreateFormValues } from "@/schema/character.schema";
import { cn } from "@/lib/utils";
import { useCroppedImageUpload } from "../../profile/useCroppedImageUpload";
import {
  ImageReviewMark,
  REVIEW_RING_CLASS,
  SlotReviewNotice,
  useSlotReviewImage,
} from "../../imageReview";

const RepresentativeImageCropModal = dynamic(
  () => import("../../profile/RepresentativeImageCropModal"),
  { ssr: false },
);

const CharacterProfileImage = () => {
  const t = useTranslations("characterCreate.details");
  const representativeT = useTranslations(
    "characterCreate.representativeImage",
  );
  const { control } = useFormContext<CharacterCreateFormValues>();
  const preview = useWatch({ control, name: "characterProfileImage" });
  const characterProfileImageId = useWatch({
    control,
    name: "characterProfileImageId",
  });
  const reviewImage = useSlotReviewImage(
    "CHARACTER_PROFILE",
    preview,
    characterProfileImageId,
  );
  const uploadingLabel = representativeT("uploading");
  const {
    cropTarget,
    isUploading,
    handleImageChange,
    handleCropApply,
    closeCrop,
    handleDelete: handlePreviewDelete,
  } = useCroppedImageUpload({
    imageField: "characterProfileImage",
    idField: "characterProfileImageId",
    fileType: "CHARACTER_PROFILE",
    fileBaseName: "character-profile-image",
    invalidTypeMessage: representativeT("invalidType"),
    invalidSizeMessage: representativeT("invalidSize"),
  });

  return (
    <section className="flex flex-col gap-3">
      <div className="title-3 flex items-center gap-1">
        <span>{t("profileImageLabel")}</span>
        <span className="text-font-accents">*</span>
      </div>

      <input
        id="character-profile-image"
        className="hidden"
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.jfif"
        onChange={handleImageChange}
      />

      <div className="group relative size-32">
        <button
          type="button"
          id="character-profile-image-field"
          aria-label={t("uploadProfileImage")}
          onClick={() =>
            document.getElementById("character-profile-image")?.click()
          }
          className={cn(
            "relative flex size-full cursor-pointer items-center justify-center rounded-xl bg-card",
            reviewImage && REVIEW_RING_CLASS[reviewImage.status],
          )}
        >
          {reviewImage && (
            <ImageReviewMark image={reviewImage} variant="pill" />
          )}
          <span className="relative flex size-full items-center justify-center overflow-hidden rounded-xl">
            {preview ? (
              <ResourceImage
                src={preview}
                alt={t("profileImagePreviewAlt")}
                width={128}
                height={128}
                unoptimized
                className="size-full object-cover"
              />
            ) : (
              <ImageIcon className="h-7.5 w-7.5 text-font-disabled" />
            )}
            {/* 미리보기는 이미 바뀌었고 업로드만 뒤에서 이어진다. 끝날 때까지 등록은 막힌다. */}
            <UploadStatusOverlay
              isUploading={isUploading}
              label={uploadingLabel}
            />
          </span>
          {!preview && (
            <span className="absolute right-0 top-0 flex size-9 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-brand/10 text-brand backdrop-blur-[2px] transition-transform group-hover:scale-105">
              <Plus className="size-4" />
            </span>
          )}
        </button>

        {/* 지우기는 올리기 버튼 안에 둘 수 없어 겹쳐 놓은 형제 버튼이다. */}
        {preview && (
          <button
            type="button"
            aria-label={t("deleteProfileImage")}
            onClick={() => {
              handlePreviewDelete();
              // 이 버튼은 사라지므로 포커스를 올리기 버튼으로 옮긴다.
              document.getElementById("character-profile-image-field")?.focus();
            }}
            className="absolute right-0 top-0 flex size-9 translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl bg-danger-bg text-font-error backdrop-blur-[2px] transition-transform group-hover:scale-105"
          >
            <Close className="size-4" />
          </button>
        )}
      </div>

      {reviewImage && (
        <SlotReviewNotice
          image={reviewImage}
          onReplace={() =>
            document.getElementById("character-profile-image")?.click()
          }
        />
      )}

      {cropTarget && (
        <RepresentativeImageCropModal
          imageSrc={cropTarget.src}
          imageType={cropTarget.type}
          onApply={handleCropApply}
          onClose={closeCrop}
        />
      )}
    </section>
  );
};

export default CharacterProfileImage;
