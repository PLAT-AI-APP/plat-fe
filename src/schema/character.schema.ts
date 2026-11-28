import * as z from "zod";
import { FIELD_ERROR_MESSAGES } from "@/constants/fieldMessages";
import { encodeScenarioContent } from "@/lib/scenarioContent";

// 백엔드 scenarios[].content 자체의 상한(PostUniverseRequest.java @Size(max=5000))과 맞춥니다.
const SCENARIO_CONTENT_TOTAL_MAX_LENGTH = 5000;

// 파일 업로드 ID는 백엔드 직렬화 정책에 따라 숫자 또는 문자열로 올 수 있어 두 타입을 모두 허용합니다.
const fileUploadIdSchema = z.union([z.number(), z.string()]);

/** 채팅방 기본 보기. 말풍선(대화형) 또는 소설 문장(소설형). */
export const CHAT_VIEW_MODES = ["CHAT", "NOVEL"] as const;

/** 시나리오 난이도. 자유 서술 대신 정해진 네 단계 중 하나를 고릅니다. */
export const SCENARIO_DIFFICULTY_LEVELS = [
  "EASY",
  "NORMAL",
  "HARD",
  "VERY_HARD",
] as const;
export type ScenarioDifficulty = (typeof SCENARIO_DIFFICULTY_LEVELS)[number];

/** 캐릭터 생성 form의 필수값과 입력 제한을 한 곳에서 검증합니다. */
export const characterCreateSchema = z.object({
  representativeImage: z
    .string()
    .min(1, FIELD_ERROR_MESSAGES.representativeImageRequired),
  representativeImageId: fileUploadIdSchema.nullable(),
  characterProfileImage: z
    .string()
    .min(1, FIELD_ERROR_MESSAGES.characterProfileImageRequired),
  characterProfileImageId: fileUploadIdSchema.nullable(),
  title: z
    .string()
    .min(1, FIELD_ERROR_MESSAGES.characterTitleRequired)
    .max(40, FIELD_ERROR_MESSAGES.characterTitleMaxLength),
  name: z
    .string()
    .min(1, FIELD_ERROR_MESSAGES.characterNameRequired)
    .max(20, FIELD_ERROR_MESSAGES.characterNameMaxLength),
  characterIntroduce: z
    .string()
    .min(1, FIELD_ERROR_MESSAGES.characterIntroduceRequired)
    .max(200, FIELD_ERROR_MESSAGES.characterIntroduceMaxLength),
  // 프롤로그 소개는 긴 도입부 설명을 받을 수 있어 한 줄 소개와 별도 길이로 검증합니다.
  profileSituationDescription: z
    .string()
    .max(2000, FIELD_ERROR_MESSAGES.profileSituationMaxLength),

  characterDetailSetting: z
    .string()
    .min(1, FIELD_ERROR_MESSAGES.characterDetailSettingRequired)
    .max(2000, FIELD_ERROR_MESSAGES.characterDetailSettingMaxLength),

  asset: z
    .array(
      z.object({
        assetFile: z.any().nullable(),
        assetImage: z.string(),
        assetImageFileId: fileUploadIdSchema.nullable(),
        assetName: z
          .string()
          .min(1, FIELD_ERROR_MESSAGES.assetNameRequired)
          .max(15, FIELD_ERROR_MESSAGES.assetNameMaxLength),
        assetSituation: z
          .string()
          .min(1, FIELD_ERROR_MESSAGES.assetSituationRequired)
          .max(50, FIELD_ERROR_MESSAGES.assetSituationMaxLength),
        assetVisibility: z.enum(["PUBLIC", "PRIVATE"]),
      }),
    )
    .max(50, FIELD_ERROR_MESSAGES.assetMaxCount)
    .optional(),

  scenarios: z
    .array(
      z
        .object({
          name: z.string().min(1, FIELD_ERROR_MESSAGES.scenarioNameRequired),
          // 시나리오 설명은 선택 입력값이지만 저장 전 최대 길이는 스키마에서 함께 검증합니다.
          description: z
            .string()
            .max(100, FIELD_ERROR_MESSAGES.scenarioDescriptionMaxLength),
          // 난이도 UI/전송을 임시로 껐습니다. 폼에 남은 기본값은 계속 허용하되
          // 필수는 아니게 해서, 이 값을 더 이상 채우지 않는 복원 로직도 통과합니다.
          difficulty: z.enum(SCENARIO_DIFFICULTY_LEVELS).optional(),
          // 응답 형식(채팅형·소설형 등). 비우면 서버가 소설형 하나로 둔다. 기본은 늘 허용 안에 있도록 화면이 맞춘다.
          // 지금은 고르는 화면을 꺼 두고 저장할 때 소설형으로 고정한다(constants/responseFormat). 그래서 검증하지 않는다.
          defaultResponseFormat: z.string().optional(),
          allowedResponseFormats: z.array(z.string()).optional(),
          contents: z.array(
            z
              .object({
                id: z.string(),
                type: z.enum(["chat", "userChat", "action", "asset"]),
                // asset 의 value 는 미리보기 이미지 주소라 비어 있어도(이미지 반려·로드 실패) 그 자체로 오류가 아니다.
                // 텍스트 항목의 필수 검사는 아래 refine 이 맡는다.
                value: z.string(),
                // asset 타입만 갖는 값. value는 미리보기 표시용 이미지(base64/URL)라
                // 그대로 백엔드에 보낼 수 없어, 임시 업로드 API가 내려준 식별자를 따로 들고 다닌다.
                assetImageFileId: fileUploadIdSchema.nullable().optional(),
              })
              // 공백·줄바꿈만 있는 글은 서버(@NotBlank)가 거절한다. 길이 1 이상이어도 통과시키지 않는다.
              .refine((item) => item.type === "asset" || item.value.trim().length > 0, {
                message: FIELD_ERROR_MESSAGES.scenarioContentRequired,
                path: ["value"],
              })
              // asset의 value는 base64 미리보기라 수만 자를 넘기기 일쑤라, 실제
              // 텍스트를 쓰는 타입(action/chat/userChat)에만 길이 제한을 건다.
              .refine((item) => item.type === "asset" || item.value.length <= 5000, {
                message: FIELD_ERROR_MESSAGES.scenarioContentMaxLength,
                path: ["value"],
              }),
          )
            // 글이 하나도 없으면 합친 content 가 빈 문자열이라 서버가 400(크기 1~5000)으로 거절한다.
            .min(1, FIELD_ERROR_MESSAGES.scenarioContentsRequired),
        })
        // 항목 하나하나는 5000자 이하여도, encodeScenarioContent로 합친 뒤 백엔드에
        // 실제로 나가는 content 문자열은 이 항목들을 다 이어붙인 값이라 따로 합산 검증이 필요합니다.
        .refine(
          (scenario) =>
            encodeScenarioContent(scenario).length <=
            SCENARIO_CONTENT_TOTAL_MAX_LENGTH,
          {
            message: FIELD_ERROR_MESSAGES.scenarioContentTotalMaxLength,
            path: ["contents"],
          },
        ),
    )
    .max(5, FIELD_ERROR_MESSAGES.scenarioMaxCount),

  isPublic: z.boolean(),
  allowComments: z.boolean(),
  /** 채팅방에 처음 들어왔을 때 보이는 형식(대화형·소설형). 유저가 채팅방에서 바꿀 수 있다. */
  defaultViewMode: z.enum(CHAT_VIEW_MODES),
  /** 성인 세계관. 성인인증이 유효한 제작자만 켤 수 있고, 성인 해시태그는 켰을 때만 붙일 수 있다. */
  adult: z.boolean().optional(),
  /**
   * 권리 책임 동의(새로 만들 때만). 업로드 콘텐츠가 남의 권리를 침해하지 않으며 책임은 본인에게 있다는 동의다.
   * 수정 화면에는 없어 스키마로 막지 않고, 등록 버튼을 잠가 막는다. 임시저장에는 싣지 않는다.
   */
  rightsAgreed: z.boolean().optional(),
  characterDescription: z
    .string()
    .min(1, FIELD_ERROR_MESSAGES.characterDescriptionRequired)
    .max(1000, FIELD_ERROR_MESSAGES.characterDescriptionMaxLength),

  tendency: z.string().min(1, FIELD_ERROR_MESSAGES.tendencyRequired),
  tagIds: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
      }),
    )
    .min(1, FIELD_ERROR_MESSAGES.tagRequired)
    .max(5, FIELD_ERROR_MESSAGES.tagMaxCount),
});

export type CharacterCreateFormValues = z.input<typeof characterCreateSchema>;
