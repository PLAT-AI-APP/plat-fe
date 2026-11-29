"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { DragDropContext, DropResult } from "@hello-pangea/dnd";
import { FormProvider, useFieldArray, useForm } from "react-hook-form";
import { useNavigationGuard } from "next-navigation-guard";
import { useRouter } from "next/navigation";
import { decodeScenarioContent } from "@/lib/scenarioContent";
import { showAppToast } from "@/lib/toast";
import { ModalLayout } from "@/components/ModalLayout";
import SkeletonCharacterCreate from "@/components/skeleton/SkeletonCharacterCreate";
import { Close, Eye, Pen } from "@/icons";
import IconButton from "@/components/ui/IconButton";
import CharacterCardPreviewPanel from "./CharacterCardPreviewPanel";
import CharacterPreview from "./CharacterPreview";
import CreateHeader from "./CreateHeader";
import CreateModals from "./CreateModals";
import CreateTabs, { TabId } from "./CreateTabs";
import { ImageReviewBanner, ImageReviewContext } from "./imageReview";
import {
  characterCreateSchema,
  CharacterCreateFormValues,
} from "@/schema/character.schema";
import { useScenarioPreviewHistoryStore } from "@/store/useScenarioPreviewHistoryStore";
import { useUnsavedChangesFallbackGuard } from "@/hooks/navigation/useUnsavedChangesFallbackGuard";
import { useMediaQuery } from "@/hooks/dom/useMediaQuery";
import { useUniverseDraft } from "@/hooks/draft/useUniverseDraft";
import { LOGOUT_REDIRECT_IN_PROGRESS_KEY } from "@/constants/auth";
import {
  UniverseDetailResponse,
  useUniverseDetailQuery,
  unlockedAssets,
} from "@/api/universe/getUniverseDetail";
import { useUniverseReviewQuery } from "@/api/review/getContentReview";
import { useUniverseDeleteMutation } from "@/api/universe/deleteUniverse";
import { invalidateUniverseLists } from "@/api/universe/invalidateUniverseLists";
import { getAssetReviewElementId } from "@/lib/imageReview";
import { useQueryClient } from "@tanstack/react-query";
import { useDialogStore } from "@/store/useDialogStore";
import { useUserStore } from "@/store/useUserStore";

/** 검수 창의 "이미지 바꾸기"가 넘긴 reviewFocus 를 열 탭과 칸으로 바꾼다. */
const getReviewFocusTarget = (
  reviewFocus?: string,
): { tabId: TabId; elementId: string } | null => {
  if (reviewFocus === "profile") {
    return { tabId: "profile", elementId: "representative-image-field" };
  }
  if (reviewFocus === "character") {
    return { tabId: "details", elementId: "character-profile-image-field" };
  }
  if (reviewFocus?.startsWith("asset:")) {
    return {
      tabId: "assets",
      elementId: getAssetReviewElementId(reviewFocus.slice("asset:".length)),
    };
  }
  return null;
};

const createCharacterCreateDefaultValues = (
  defaultScenarioName: string,
): CharacterCreateFormValues => ({
  representativeImage: "",
  representativeImageId: null,
  characterProfileImage: "",
  characterProfileImageId: null,
  title: "",
  name: "",
  characterIntroduce: "",
  profileSituationDescription: "",
  characterDetailSetting: "",
  asset: [],
  scenarios: [
    {
      name: defaultScenarioName,
      description: "",
      difficulty: "NORMAL",
      contents: [],
    },
  ],
  isPublic: true,
  allowComments: true,
  defaultViewMode: "CHAT",
  adult: false,
  rightsAgreed: false,
  characterDescription: "",
  tendency: "",
  tagIds: [],
});

const createCharacterEditDefaultValues = (
  universe: UniverseDetailResponse,
  defaultScenarioName: string,
): CharacterCreateFormValues => ({
  representativeImage: universe.profileImageUrl,
  representativeImageId: null,
  characterProfileImage: universe.character.profileImageUrl,
  characterProfileImageId: null,
  title: universe.title,
  name: universe.character.name ?? "",
  characterIntroduce: universe.introduce,
  profileSituationDescription: universe.detailSetting,
  characterDetailSetting: universe.character.detailSetting ?? "",
  asset: unlockedAssets(universe.assets).map((asset) => ({
    assetFile: null,
    assetImage: asset.originalUrl,
    assetImageFileId: asset.assetImageFileId,
    assetName: asset.assetName,
    assetSituation: asset.assetSituation,
    assetVisibility: "PUBLIC",
  })),
  scenarios:
    universe.scenarios.length > 0
      ? universe.scenarios.map((scenario) => ({
          name: scenario.name,
          description: scenario.description,
          defaultResponseFormat: scenario.defaultResponseFormat,
          allowedResponseFormats: scenario.allowedResponseFormats,
          // 성인 세계관 에셋은 보호 경로라 세계관 상세가 준 서명 URL 로 미리 보여 준다.
          ...decodeScenarioContent(
            scenario.content,
            Object.fromEntries(
              unlockedAssets(universe.assets).map((asset) => [asset.assetImageFileId, asset.originalUrl]),
            ),
          ),
        }))
      : [
          {
            name: defaultScenarioName,
            description: "",
            difficulty: "NORMAL",
            contents: [],
          },
        ],
  isPublic: universe.visibility === "PUBLIC",
  allowComments: universe.commentEnabled,
  // 서버가 아직 주지 않으면 대화형으로 채운다.
  defaultViewMode: universe.defaultViewMode ?? "CHAT",
  adult: universe.adult ?? false,
  characterDescription: universe.description,
  tendency: universe.tendency,
  tagIds: universe.hashtags.map((hashtag) => ({
    id: hashtag.hashtagId,
    label: hashtag.label,
  })),
});

interface CharacterCreateFormProps {
  universeId?: string;
  /** 검수 창에서 넘어올 때 바로 보여 줄 이미지 칸 */
  reviewFocus?: string;
}

const CharacterCreateForm = ({
  universeId,
  reviewFocus,
}: CharacterCreateFormProps) => {
  const router = useRouter();
  const t = useTranslations("characterCreate");
  const scenarioT = useTranslations("characterCreate.scenario");
  const defaultScenarioName = scenarioT("fallbackName", { index: 1 });
  const isEditMode = Boolean(universeId);
  const { data: universeDetail, isError: isUniverseDetailError } =
    useUniverseDetailQuery(universeId);
  // 성인 분류를 풀면 검수 대기로 돌아가므로, 저장된 값이 성인이었는지 알아 둔다. 새로 만들 때는 해당 없다.
  const wasAdult = isEditMode && universeDetail?.adult === true;
  // 상세가 폼 값으로 옮겨진 뒤에야 수정 화면을 보여 주기 위한 표시. 데이터가 도착한 첫 렌더에는
  // 아직 빈 폼이라, 이걸 보지 않으면 빈 입력칸이 한 프레임 보였다가 값이 채워지며 튄다.
  const [appliedUniverse, setAppliedUniverse] =
    useState<UniverseDetailResponse | null>(null);
  const methods = useForm<CharacterCreateFormValues>({
    mode: "onChange",
    // 검증 실패 시 이동할 탭과 포커스 대상은 CreateHeader 가 화면 순서대로 직접 정한다.
    // RHF 기본 동작은 등록된 input 중 첫 오류(예: 대표 이미지가 아닌 제목)로 포커스를 덮어쓴다.
    shouldFocusError: false,
    resolver: zodResolver(characterCreateSchema),
    // 첫 시나리오 탭은 기본으로 노출되므로 input 값도 같은 이름으로 시작합니다.
    defaultValues: createCharacterCreateDefaultValues(defaultScenarioName),
  });
  const assetFieldArray = useFieldArray({
    control: methods.control,
    name: "asset",
  });
  const recordScenarioChange = useScenarioPreviewHistoryStore(
    (state) => state.recordChange,
  );

  const reviewFocusTarget = isEditMode ? getReviewFocusTarget(reviewFocus) : null;
  const { data: universeReview } = useUniverseReviewQuery(universeId);
  const [currentTabId, setCurrentTabId] = useState<TabId>(
    reviewFocusTarget?.tabId ?? "profile",
  );
  const imageReviewContext = useMemo(
    () => ({
      images: universeReview?.images ?? [],
      openSettings: () => setCurrentTabId("settings"),
    }),
    [universeReview],
  );
  const [activeScenarioIndex, setActiveScenarioIndex] = useState(0);
  // 탭을 옮기면 에셋 탭이 새로 그려진다. 닫은 안내가 다시 생기지 않게 탭 바깥에서 기억한다.
  const [isAssetGuideOpen, setIsAssetGuideOpen] = useState(true);
  const [activeModal, setActiveModal] = useState<
    "OVERWRITE" | "RESUME" | "SAVE_OVERWRITE" | "UNSAVED" | null
  >(null);
  // 이번 세션에서 이미 한 번 물어봤거나(임시저장 덮어쓰기 확인), 불러오기로 그 초안을
  // 직접 확인한 뒤라면 저장할 때마다 또 물어볼 필요가 없습니다.
  const [hasAcknowledgedDraftSave, setHasAcknowledgedDraftSave] =
    useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  // 등록/수정 성공 후의 router.push는 폼이 dirty해도 이탈 경고 없이 바로 이동해야 하므로,
  // 성공 시점에 이 플래그를 켜서 아래 useNavigationGuard의 enabled에서 건너뜁니다.
  const isSubmitSuccessRef = useRef(false);
  const markSubmitSuccess = () => {
    isSubmitSuccessRef.current = true;
  };

  const rootT = useTranslations();
  const queryClient = useQueryClient();
  const openDialog = useDialogStore((state) => state.openDialog);
  const closeDialog = useDialogStore((state) => state.closeDialog);
  const myUserId = useUserStore((state) => state.user?.id);
  const { mutate: deleteUniverse } = useUniverseDeleteMutation();

  const handleDeleteConfirm = () => {
    if (!universeId) return;

    deleteUniverse(universeId, {
      onSuccess: () => {
        closeDialog();
        invalidateUniverseLists(queryClient);
        showAppToast("success", rootT("toast.characterDeleted"));
        // 지운 세계관의 수정 화면에 남을 수 없으니, 고치던 중이어도 이탈 경고 없이 나간다.
        markSubmitSuccess();
        router.replace(myUserId ? `/profile/${myUserId}` : "/");
      },
      onError: () => {
        closeDialog();
        showAppToast("error", rootT("toast.characterDeleteFailed"));
      },
    });
  };

  const handleDeleteClick = () => {
    openDialog("UNIVERSE_DELETE", { onConfirm: handleDeleteConfirm });
  };
  // lg 미만(태블릿)에서는 폼과 미리보기를 나란히 둘 폭이 없어 미리보기를 모달 토글로 뺍니다.
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  // CSS(hidden lg:block)로만 숨기면 태블릿에서도 사이드 패널이 계속 마운트되어 있어,
  // 미리보기 모달을 열면 CreatePreviewList의 Droppable(id: create-preview-list)이
  // 두 번 마운트되며 dnd 라이브러리가 중복 id로 런타임 에러를 던집니다.
  // lg 미만에서는 사이드 패널 자체를 마운트하지 않도록 분기합니다.
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  // 프로필/상세정보/설정 탭은 시나리오 편집 대신 카드에 반영되는 값을 미리 보여줍니다.
  const shouldShowCardPreview =
    currentTabId === "profile" ||
    currentTabId === "details" ||
    currentTabId === "settings";
  // 좁은 화면에서 패널을 여는 버튼. 에셋·시나리오 탭의 패널은 보기만 하는 창이 아니라 시나리오를 입력하는 창이라,
  // 눌러 보기 전에 알 수 있게 열리는 창에 맞춰 이름과 아이콘을 바꾼다.
  const PanelButtonIcon = shouldShowCardPreview ? Eye : Pen;
  const panelButtonLabel = shouldShowCardPreview
    ? t("cardPreview.openCardPreview")
    : t("cardPreview.openScenarioEditor");
  const {
    formState: { isDirty },
    reset,
    getValues,
    setValue,
  } = methods;
  // 초안(임시저장)은 새로 만드는 흐름에만 있고, 이미 만들어진 세계관을 수정할 때는 없습니다.
  const {
    draftId,
    saveDraft,
    isSaving,
    loadDraft,
    isLoadingDraft,
    hasExistingDraft,
  } = useUniverseDraft({
    enabled: !isEditMode,
    defaultScenarioName,
    getValues,
    reset,
  });

  useEffect(() => {
    if (!universeDetail) return;

    reset(
      createCharacterEditDefaultValues(universeDetail, defaultScenarioName),
    );
    // reset 은 외부(RHF) 상태를 바꾸는 일이라 effect 에서 해야 하고, 그 완료를 화면에 알리려면 여기서 state 를 갱신해야 한다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAppliedUniverse(universeDetail);
  }, [defaultScenarioName, reset, universeDetail]);

  // 실패하면 스켈레톤이 영원히 남지 않도록 로딩으로 치지 않는다(빈 폼과 실패 토스트로 이어진다).
  const isEditLoading =
    isEditMode &&
    !isUniverseDetailError &&
    (!universeDetail || appliedUniverse !== universeDetail);

  // 폼이 채워져 칸이 그려진 뒤 한 번만 그 칸으로 스크롤한다.
  const hasFocusedReviewRef = useRef(false);
  const reviewFocusElementId = reviewFocusTarget?.elementId;
  useEffect(() => {
    if (isEditLoading || !reviewFocusElementId || hasFocusedReviewRef.current) {
      return;
    }
    hasFocusedReviewRef.current = true;
    requestAnimationFrame(() => {
      const element = document.getElementById(reviewFocusElementId);
      element?.scrollIntoView({ block: "center" });
      element?.focus({ preventScroll: true });
    });
  }, [isEditLoading, reviewFocusElementId]);

  useEffect(() => {
    if (!isEditMode || !isUniverseDetailError) return;
    // 방금 지워서 나가는 중이라 상세를 다시 받다 404 가 나도 알릴 일이 아니다.
    if (isSubmitSuccessRef.current) return;

    showAppToast("error", t("loadFailed"));
  }, [isEditMode, isUniverseDetailError]);

  // 페이지 진입 시 이미 저장해 둔 초안이 있으면(false→true로 바뀌는 그 순간 한 번만)
  // 이어서 작성할지 물어봅니다. 초안 존재 여부는 비동기로 뒤늦게 확정되므로, 그 변화를
  // 렌더 중에 바로 반영합니다(effect에서 setState하면 한 프레임 늦게 반영되어 깜빡입니다).
  const [prevHasExistingDraft, setPrevHasExistingDraft] =
    useState(hasExistingDraft);
  if (hasExistingDraft !== prevHasExistingDraft) {
    setPrevHasExistingDraft(hasExistingDraft);

    if (hasExistingDraft && !isEditMode) {
      setActiveModal("RESUME");
    }
  }

  const updateScenarioContentsFromDrag = (
    nextContents: CharacterCreateFormValues["scenarios"][number]["contents"],
  ) => {
    const currentContents =
      getValues(`scenarios.${activeScenarioIndex}.contents`) || [];

    recordScenarioChange(
      `scenario-${activeScenarioIndex}`,
      currentContents,
      nextContents,
    );
    setValue(`scenarios.${activeScenarioIndex}.contents`, nextContents, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleDragEnd = (result: DropResult) => {
    const { source, destination } = result;
    if (!destination) return;

    if (
      source.droppableId === "asset-list-droppable" &&
      destination.droppableId === "asset-list-droppable"
    ) {
      assetFieldArray.move(source.index, destination.index);
      return;
    }

    if (
      source.droppableId === "create-preview-list" &&
      destination.droppableId === "create-preview-list"
    ) {
      const currentContents =
        getValues(`scenarios.${activeScenarioIndex}.contents`) || [];
      const nextContents = Array.from(currentContents);
      const [movedContent] = nextContents.splice(source.index, 1);
      nextContents.splice(destination.index, 0, movedContent);
      updateScenarioContentsFromDrag(nextContents);
      return;
    }

    if (
      source.droppableId === "asset-list-droppable" &&
      destination.droppableId === "create-preview-list"
    ) {
      const asset = getValues(`asset.${source.index}`);
      // 아직 업로드 중인 에셋은 fileId 가 없어 시나리오에 넣으면 저장할 수 없다.
      if (!asset?.assetImage || !asset.assetImageFileId) return;

      const currentContents =
        getValues(`scenarios.${activeScenarioIndex}.contents`) || [];
      const nextContents = Array.from(currentContents);
      nextContents.splice(destination.index, 0, {
        id: String(Date.now()),
        type: "asset",
        value: asset.assetImage,
        assetImageFileId: asset.assetImageFileId,
      });
      updateScenarioContentsFromDrag(nextContents);
    }
  };

  const closeModal = () => {
    setActiveModal(null);
  };

  const handleLoadDraftClick = () => {
    // 편집 중인 내용이 있으면 덮어써도 되는지 먼저 확인부터 받습니다.
    if (isDirty) {
      setActiveModal("OVERWRITE");
      return;
    }

    void handleConfirmLoadDraft();
  };

  const handleConfirmLoadDraft = async () => {
    await loadDraft(createCharacterCreateDefaultValues(defaultScenarioName));
    // 초안 내용을 직접 확인했으니, 이제부터 저장해도 "이미 저장된 데이터가 있어요"를
    // 다시 물어볼 필요가 없습니다.
    setHasAcknowledgedDraftSave(true);
    closeModal();
  };

  const handleSaveClick = () => {
    // 이번 세션에서 처음 저장하는 거고, 들어오기 전부터 있던 초안을 아직 안 봤다면
    // 그 초안을 덮어쓴다는 걸 먼저 알려줍니다.
    if (hasExistingDraft && !hasAcknowledgedDraftSave) {
      setActiveModal("SAVE_OVERWRITE");
      return;
    }

    void saveDraft();
  };

  const handleConfirmSaveOverwrite = () => {
    setHasAcknowledgedDraftSave(true);
    closeModal();
    void saveDraft();
  };

  // next-navigation-guard가 router.push/back으로 가는 이동은 잘 잡지만, Next.js 16에서
  // <a> 클릭과 브라우저 뒤로가기는 감지하지 못해(라이브러리가 참조하는 Next.js private
  // API가 바뀐 것으로 보임) 직접 보완한다. 링크 클릭과 뒤로가기 둘 다 이 훅이
  // router.push로 대신 보내, 아래 useNavigationGuard가 그대로 잡도록 한다.
  const { leaveToBlockedTarget, isLeavingRef } = useUnsavedChangesFallbackGuard(
    {
      isDirty,
      onBlockedByBack: (targetPath) => {
        setPendingPath(targetPath);
        setActiveModal("UNSAVED");
      },
    },
  );

  const { reject } = useNavigationGuard({
    enabled: (info) => {
      // leaveToBlockedTarget()이 실제로 이탈을 실행하는 동안 발생하는 push까지 이
      // 가드가 다시 붙잡으면, confirm이 항상 동기적으로 false를 반환하는 방식이라
      // 라이브러리가 즉시 "취소"로 해석해 방금 시작한 이탈을 되돌려버린다.
      if (isLeavingRef.current) return false;

      // popstate(브라우저 뒤로가기)는 useUnsavedChangesFallbackGuard가 전담한다.
      // 이 라이브러리의 popstate 감지는 루트에 먼저 마운트돼 있어(NavigationGuardProvider)
      // 같은 이벤트를 우리 훅보다 먼저 받고 stopImmediatePropagation을 호출해버려,
      // 두 핸들러가 같이 popstate를 다루면 순서를 예측할 수 없는 충돌이 난다.
      if (info.type === "popstate") return false;

      // 등록/수정 성공 직후의 이동은 사용자가 의도한 이탈이라 경고 없이 통과시킵니다.
      if (isSubmitSuccessRef.current) return false;

      const isLogoutRedirecting =
        typeof window !== "undefined" &&
        sessionStorage.getItem(LOGOUT_REDIRECT_IN_PROGRESS_KEY) === "true";

      return isDirty && !isLogoutRedirecting;
    },
    confirm: (info) => {
      setPendingPath(info.to);
      setActiveModal("UNSAVED");
      return false;
    },
  });

  const handleConfirmExit = () => {
    setActiveModal(null);
    reset(getValues());
    if (pendingPath) {
      leaveToBlockedTarget(pendingPath);
      return;
    }
    router.back();
  };

  return (
    <FormProvider {...methods}>
      <ImageReviewContext.Provider value={imageReviewContext}>
        <CreateModals
          activeModal={activeModal}
          closeModal={closeModal}
          handleConfirmExit={handleConfirmExit}
          rejectNavigation={reject}
          handleLoadDraft={handleConfirmLoadDraft}
          handleSaveOverwrite={handleConfirmSaveOverwrite}
        />

        <div className="flex h-full min-h-0 flex-col gap-4">
          <CreateHeader
            universeId={universeId}
            wasAdult={wasAdult}
            draftId={draftId}
            onSave={handleSaveClick}
            isSaving={isSaving}
            onDraftClick={handleLoadDraftClick}
            setCurrentTabId={setCurrentTabId}
            setActiveScenarioIndex={setActiveScenarioIndex}
            markSubmitSuccess={markSubmitSuccess}
          />

          {!isEditLoading && <ImageReviewBanner />}

          {/* lg 미만에서는 폭이 부족해 미리보기를 숨기고 토글 모달로 확인합니다. */}
          <DragDropContext onDragEnd={handleDragEnd}>
            {/* lg 이상에서는 두 패널(폼 491px : 프리뷰 693px 비율)이 gap을 뺀 나머지 폭을
                끝까지 나눠 갖도록 grid로 전환합니다. flex로는 flex-basis가 auto인 wrapper div의
                내용 기반 크기 계산과 얽혀 정확히 맞아떨어지지 않았습니다. */}
            {isEditLoading || isLoadingDraft ? (
              <SkeletonCharacterCreate />
            ) : (
              <div className="flex min-h-0 min-w-0 flex-1 items-start justify-center gap-4 lg:grid lg:grid-cols-[491fr_693fr] lg:grid-rows-[minmax(0,1fr)]">
                <CreateTabs
                  isEditMode={isEditMode}
                  wasAdult={wasAdult}
                  onDelete={isEditMode ? handleDeleteClick : undefined}
                  currentTabId={currentTabId}
                  setCurrentTabId={setCurrentTabId}
                  activeScenarioIndex={activeScenarioIndex}
                  setActiveScenarioIndex={setActiveScenarioIndex}
                  assetFieldArray={assetFieldArray}
                  isAssetGuideOpen={isAssetGuideOpen}
                  onAssetGuideClose={() => setIsAssetGuideOpen(false)}
                />
                {isDesktop && (
                  <div className="hidden h-full min-h-0 lg:block">
                    {shouldShowCardPreview ? (
                      <CharacterCardPreviewPanel />
                    ) : (
                      <CharacterPreview
                        activeScenarioIndex={activeScenarioIndex}
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 미리보기 모달의 CharacterPreview도 Droppable을 렌더링하므로
                같은 DragDropContext 안에 있어야 합니다. */}
            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="fixed bottom-6 right-6 z-10 flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-on-brand shadow-card-heavy transition-opacity hover:opacity-90 lg:hidden"
            >
              <PanelButtonIcon className="size-5" aria-hidden="true" />
              {panelButtonLabel}
            </button>

            {isPreviewOpen && (
              <ModalLayout
                hasBackground
                onClose={() => setIsPreviewOpen(false)}
                className="flex h-[80dvh] w-full max-w-[693px] flex-col"
              >
                {/* 좁은 화면의 바텀시트에서는 위 20px 를 손잡이가 쓴다. */}
                <div className="flex shrink-0 justify-end px-3 pt-3 pb-1 max-sm:pt-6">
                  <IconButton
                    size="md"
                    aria-label={rootT("modalUi.common.close")}
                    onClick={() => setIsPreviewOpen(false)}
                  >
                    <Close className="size-5" />
                  </IconButton>
                </div>
                <div className="flex min-h-0 flex-1 flex-col">
                  {shouldShowCardPreview ? (
                    <CharacterCardPreviewPanel />
                  ) : (
                    <CharacterPreview
                      activeScenarioIndex={activeScenarioIndex}
                    />
                  )}
                </div>
              </ModalLayout>
            )}
          </DragDropContext>
        </div>
      </ImageReviewContext.Provider>
    </FormProvider>
  );
};

export default CharacterCreateForm;
