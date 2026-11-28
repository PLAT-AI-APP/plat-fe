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
import { REPRESENTATIVE_IMAGE_ASPECT } from "@/constants/imageCrop";
import { useCroppedImageUpload } from "./useCroppedImageUpload";
import {
  ImageReviewMark,
  REVIEW_RING_CLASS,
  SlotReviewNotice,
  useSlotReviewImage,
} from "../imageReview";

const RepresentativeImageCropModal = dynamic(
  () => import("./RepresentativeImageCropModal"),
  { ssr: false },
);

const RepresentativeImage = () => {
  const t = useTranslations("characterCreate.representativeImage");
  const { control } = useFormContext<CharacterCreateFormValues>();
  const preview = useWatch({ control, name: "representativeImage" });
  const representativeImageId = useWatch({
    control,
    name: "representativeImageId",
  });
  const reviewImage = useSlotReviewImage(
    "UNIVERSE_PROFILE",
    preview,
    representativeImageId,
  );
  const uploadingLabel = t("uploading");
  const {
    cropTarget,
    isUploading,
    handleImageChange,
    handleCropApply,
    closeCrop,
    handleDelete: handlePreviewDelete,
  } = useCroppedImageUpload({
    imageField: "representativeImage",
    idField: "representativeImageId",
    fileType: "UNIVERSE_PROFILE",
    fileBaseName: "representative-image",
    invalidTypeMessage: t("invalidType"),
    invalidSizeMessage: t("invalidSize"),
  });

  return (
    <section className="flex flex-col gap-3">
      <header className="flex flex-col gap-1 pb-3">
        <div className="title-3 flex items-center gap-1">
          <span>{t("label")}</span>
          <span className="text-font-accents">*</span>
        </div>
        <p className="body-6 text-font-2">{t("guide")}</p>
      </header>

      <div
        id="image-upload-wrapper"
        className="flex h-[175px] w-[138px] flex-col justify-end"
      >
        <input
          id="representative-image"
          className="hidden"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.jfif"
          onChange={handleImageChange}
        />

        <div className="group relative h-[157px] w-[120px]">
          {/* 안내 문구가 말하는 대로 1:1.13 이다. aspect-square 는 w/h 에 덮여 아무 일도 하지 않으면서 정사각형처럼 읽혔다. */}
          <button
            type="button"
            id="representative-image-field"
            aria-label={`${t("label")} ${t("upload")}`}
            onClick={() =>
              document.getElementById("representative-image")?.click()
            }
            className={cn(
              "relative flex size-full cursor-pointer items-center justify-center rounded-xl bg-card",
              reviewImage && REVIEW_RING_CLASS[reviewImage.status],
            )}
          >
            {reviewImage && <ImageReviewMark image={reviewImage} variant="pill" />}
            <span className="relative flex size-full items-center justify-center overflow-hidden rounded-xl">
              {preview ? (
                <ResourceImage
                  src={preview}
                  alt={t("previewAlt")}
                  width={120}
                  height={157}
                  unoptimized
                  className="h-full w-full object-cover"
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
              aria-label={t("delete")}
              onClick={() => {
                handlePreviewDelete();
                // 이 버튼은 사라지므로 포커스를 올리기 버튼으로 옮긴다.
                document.getElementById("representative-image-field")?.focus();
              }}
              className="absolute right-0 top-0 flex size-9 translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl bg-danger-bg text-font-error backdrop-blur-[2px] transition-transform group-hover:scale-105"
            >
              <Close className="size-4" />
            </button>
          )}
        </div>
      </div>

      {reviewImage && (
        <SlotReviewNotice
          image={reviewImage}
          onReplace={() => document.getElementById("representative-image")?.click()}
        />
      )}

      {cropTarget && (
        <RepresentativeImageCropModal
          imageSrc={cropTarget.src}
          imageType={cropTarget.type}
          aspect={REPRESENTATIVE_IMAGE_ASPECT}
          onApply={handleCropApply}
          onClose={closeCrop}
        />
      )}
    </section>
  );
};

export default RepresentativeImage;
