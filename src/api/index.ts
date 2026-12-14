import { useAuthStore } from "@/store/useAuthStore";
import { useDialogStore } from "@/store/useDialogStore";
import { useModalStore } from "@/store/useModalStore";
import { isProtectedPath } from "@/constants/auth";
import { showAppToast } from "@/lib/toast";
import { reportError } from "@/lib/monitoring";
import { clearSession } from "@/lib/session";
import {
  NETWORK_ERROR_CODE,
  TIMEOUT_ERROR_CODE,
  UNKNOWN_ERROR_CODE,
  formatErrorDetail,
  getApiErrorMessage,
} from "@/lib/apiError";
import axios, {
  InternalAxiosRequestConfig,
  AxiosInstance,
  AxiosError,
  AxiosResponse,
} from "axios";
import { refreshAccessToken } from "./auth/postRefresh";
import { useLocaleStore } from "@/store/useLocaleStore";
import type { ApiErrorResponse, ApiSuccessResponse } from "@/type/api";
import { installGetThrottle } from "./requestThrottle";

/** 1. Axios 모듈 확장: _retry 속성 정의 */
declare module "axios" {
  interface InternalAxiosRequestConfig {
    _retry?: boolean;
  }
}

/**
 * 최종 에러 객체 타입.
 *
 * 화면과 로그가 "어디에서 무엇이 실패했는지"를 말할 수 있어야 하므로,
 * 서버가 준 code/message 뿐 아니라 요청 자체의 정보도 함께 싣는다.
 */
export interface AppError {
  code: string;
  fields: Record<string, string>;
  message: string;
  /** 금지어에 걸렸을 때 서버가 알려 주는 단어들. */
  words?: string[];
  /** 인터셉터가 AxiosError를 가공한 뒤에도 상태 코드로 인증 만료를 판별하기 위해 보존합니다. */
  status?: number;
  /** 실패한 요청 경로(baseURL 제외). 예: /home/today-pick */
  requestUrl?: string;
  /** 실패한 요청 메서드. 예: GET */
  requestMethod?: string;
  /** 세션 만료처럼 이미 Dialog 등 다른 UI로 안내한 에러라 전역 토스트를 건너뛰어야 함을 표시합니다. */
  suppressToast?: boolean;
}


/** 응답 없는 실패를 하염없이 기다리지 않도록 상한을 둡니다. */
const REQUEST_TIMEOUT_MS = 10_000;
const API_ERROR_TOAST_COOLDOWN_MS = 1_000;
/**
 * 연결 실패만 창을 길게 잡는다.
 *
 * 서버가 죽거나 네트워크가 끊기면 한 화면의 여러 요청이 동시에 같은 이유로
 * 깨진다. 홈 탭만 해도 쿼리가 5개 함께 나간다. 그런데 열쇠가 문구였던 탓에,
 * 다섯 응답의 문구가 조금씩만 달라도 토스트가 그만큼 쌓였다. 지금까지 그게
 * 안 보였던 건 다섯 요청이 전부 똑같은 네트워크 문구를 돌려줘서였을 뿐이다.
 *
 * 이 부류는 문구가 아니라 에러 코드를 열쇠로 삼는다. 원인이 하나면 알림도
 * 하나여야 한다.
 */
const CONNECTIVITY_TOAST_COOLDOWN_MS = 10_000;

const CONNECTIVITY_ERROR_CODES: readonly string[] = [
  NETWORK_ERROR_CODE,
  TIMEOUT_ERROR_CODE,
];

let lastApiErrorToast:
  | {
      key: string;
      shownAt: number;
    }
  | undefined;

/**
 * AI 채팅(`/chat/**`) 오리진. 백엔드에서 채팅은 별도 앱(ai 도메인)이 받는다.
 * 비어 있으면 일반 API 오리진을 그대로 쓴다(목업·단일 서버 환경).
 */
export const CHAT_BASE_URI =
  process.env.NEXT_PUBLIC_CHAT_BASE_URI?.trim() ||
  process.env.NEXT_PUBLIC_BASE_URI;

const BASE_CONFIG = {
  baseURL: process.env.NEXT_PUBLIC_BASE_URI,
  headers: { "Content-Type": "application/json" },
  timeout: REQUEST_TIMEOUT_MS,
};

const isAuthExpiredStatus = (status?: number) =>
  status === 401 || status === 403;

/** 가공 전(AxiosError)·가공 후(AppError) 모두에서 인증 만료를 판별합니다. */
export const isAuthExpiredError = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    return isAuthExpiredStatus(error.response?.status);
  }

  if (typeof error === "object" && error !== null && "status" in error) {
    return isAuthExpiredStatus((error as AppError).status);
  }

  return false;
};

export const SERVICE_MAINTENANCE_CODE = "SERVICE_MAINTENANCE";
export const MAINTENANCE_PATH = "/maintenance";

const isMaintenanceError = (err: AxiosError<ApiErrorResponse>) =>
  err.response?.status === 503 &&
  err.response.data?.code === SERVICE_MAINTENANCE_CODE;

/**
 * 점검으로 막힌 요청이 온 화면은 점검 안내로 옮긴다. 한 화면의 요청 여럿이 함께 막혀도 한 번만 옮긴다.
 *
 * 소프트 종료 중에도 끝까지 가는 흐름은 가리지 않는다.
 * - 결제 결과 화면: 결제 승인은 통과하므로, 승인 뒤 곁들인 조회(잔액 등)가 막혔다고 결과를 가리면
 *   사용자는 결제가 됐는지 알 수 없다.
 * - 답변을 받는 중의 조회: 스트림은 끝까지 오는데 곁들인 조회(잔액 등) 때문에 화면이 넘어가면 답변을 못 본다.
 *   스트림이 끝난 뒤의 요청이나 새 메시지 전송(POST)이 막히면 그때 옮긴다.
 */
let isMaintenanceRedirecting = false;
let activeChatStreams = 0;

/** 채팅 답변 스트림을 받는 동안을 표시한다. 그동안 막힌 조회는 화면을 옮기지 않는다. */
export const trackChatStream = async <T>(run: () => Promise<T>) => {
  activeChatStreams += 1;
  try {
    return await run();
  } finally {
    activeChatStreams -= 1;
  }
};
const redirectToMaintenance = (config?: InternalAxiosRequestConfig) => {
  if (typeof window === "undefined" || isMaintenanceRedirecting) return;

  const { pathname, search } = window.location;
  if (pathname === MAINTENANCE_PATH || pathname.startsWith("/payments/")) {
    return;
  }
  if (activeChatStreams > 0 && isReadRequest(config)) {
    return;
  }

  isMaintenanceRedirecting = true;
  const from = encodeURIComponent(`${pathname}${search}`);
  window.location.assign(`${MAINTENANCE_PATH}?from=${from}`);
};

/** 만료 응답이 여러 요청에서 동시에 와도 안내는 한 번만 노출합니다. */
let isSessionExpiredHandled = false;

/**
 * 화면을 채우려는 조회(GET)인지.
 *
 * 조회가 만료로 실패했다고 사용자를 막아설 이유는 없다. 캐릭터 상세처럼 로그인 없이 볼 수 있는 화면은
 * 로그아웃된 채로 계속 보여 주면 되고, 로그인이 필요한 화면은 인증 가드가 로그인 창을 띄운다.
 * 반대로 사용자가 직접 누른 동작(댓글 등록·찜 등)이 실패하면 아무 반응이 없는 것처럼 보이므로 알린다.
 */
const isReadRequest = (config?: InternalAxiosRequestConfig) =>
  (config?.method ?? "get").toLowerCase() === "get";

/**
 * 만료된 토큰으로 보낸 조회를 비로그인 요청으로 다시 보낸다.
 * 요청 인터셉터는 토큰이 있을 때 헤더를 "붙이기만" 해서, 이미 실린 만료 토큰은 직접 지워야 한다.
 * 로그인이 필요한 API 라면 다시 401 이 오고, 그때는 이미 로그아웃된 뒤라 안내 없이 실패로 끝난다.
 */
const retryAsGuest = (
  config: InternalAxiosRequestConfig,
  instance: AxiosInstance,
) => {
  delete config.headers.Authorization;
  return instance(config);
};

/**
 * 클라이언트는 로그인 상태인데 서버가 401을 준 경우의 공통 처리.
 * 저장된 인증 상태를 비우고, 사용자가 누른 동작이 실패한 경우에만 다시 로그인하도록 안내합니다.
 */
const handleSessionExpired = ({ notify }: { notify: boolean }) => {
  const { isLoggedIn } = useAuthStore.getState();

  // 인증 상태만이 아니라 저장된 내 정보·잔액·로그인에 딸린 캐시까지 함께 비운다.
  clearSession({ reason: "expired" });

  if (!notify) return;

  if (typeof window === "undefined" || isSessionExpiredHandled) return;

  // 애초에 로그아웃 상태였다면 만료 안내가 아니라 일반 권한 에러이므로 건너뜁니다.
  if (!isLoggedIn) return;

  // 보호 경로에서는 ClientLayout의 인증 가드가 로그인 모달을 직접 띄운다.
  // 여기서도 별도 안내 Dialog를 띄우면, 로그인 모달이 먼저 뜨고 그 뒤에 남아있던
  // 이 Dialog가 확인 버튼으로 로그인 모달을 한 번 더 여는 중복 팝업이 생긴다.
  if (isProtectedPath(window.location.pathname)) return;

  isSessionExpiredHandled = true;

  const { clearModals, openModal } = useModalStore.getState();
  clearModals();

  useDialogStore.getState().openDialog("LOGIN_REQUIRED", {
    label: "dialog.sessionExpired.title",
    description: "dialog.sessionExpired.description",
    confirmText: "dialog.loginRequired.confirm",
    onConfirm: () => {
      isSessionExpiredHandled = false;
      openModal("LOGIN", { triggerRef: undefined });
    },
  });
};

/** 재로그인 이후 만료 안내를 다시 띄울 수 있도록 초기화합니다. */
export const resetSessionExpiredNotice = () => {
  isSessionExpiredHandled = false;
};

// 안내를 닫고 헤더에서 로그인한 경우에도 플래그가 남지 않도록 로그인 전환을 감시합니다.
useAuthStore.subscribe((state, prevState) => {
  if (!prevState.isLoggedIn && state.isLoggedIn) {
    resetSessionExpiredNotice();
  }
});

const showGlobalApiErrorToast = (error: AppError, detail?: string) => {
  if (typeof window === "undefined") return;

  const normalizedMessage = error.message?.trim();
  if (!normalizedMessage) return;

  const isConnectivity = CONNECTIVITY_ERROR_CODES.includes(error.code);
  // 연결 실패는 코드가, 나머지는 문구가 같은 알림인지 판단하는 기준이다.
  const key = isConnectivity ? `code:${error.code}` : `message:${normalizedMessage}`;
  const cooldown = isConnectivity
    ? CONNECTIVITY_TOAST_COOLDOWN_MS
    : API_ERROR_TOAST_COOLDOWN_MS;

  const now = Date.now();
  if (lastApiErrorToast?.key === key && now - lastApiErrorToast.shownAt < cooldown) {
    return;
  }

  lastApiErrorToast = { key, shownAt: now };

  showAppToast("error", normalizedMessage, { description: detail });
};

const isAppError = (error: unknown): error is AppError =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  "fields" in error &&
  "message" in error;

/**
 * react-query의 QueryCache/MutationCache onError에 연결합니다.
 * 인터셉터가 아니라 여기서 토스트를 띄워야, 실패한 요청이 자동 재시도되는 동안에는
 * 조용히 있다가 재시도를 모두 마치고 최종 실패가 확정된 시점에 딱 한 번만 노출됩니다.
 * (인터셉터에서 바로 띄우면 재시도 횟수만큼 같은 에러 토스트가 중복으로 뜹니다.)
 */
export const notifyApiError = (error: unknown) => {
  if (!isAppError(error) || error.suppressToast) return;

  const detail = logApiError(error);

  showGlobalApiErrorToast(error, detail);
};

/**
 * 토스트 없이 기록만 남긴다.
 *
 * 화면에 실패를 표시할 자리가 있는 요청(대부분의 조회)은 그 자리에서 알리는
 * 것이 맞고, 전역 토스트는 오히려 같은 실패를 두 번 말하게 된다. 다만 개발
 * 중에는 어느 호출이 왜 깨졌는지 알아야 하므로 한 줄은 남긴다.
 */
export const logApiError = (error: unknown): string | undefined => {
  if (!isAppError(error)) return undefined;

  // 개발 모드에서는 어느 요청이 왜 깨졌는지 한 줄로 함께 남긴다.
  const detail = formatErrorDetail(error);
  if (detail) console.error(`[API] ${detail}`, error);
  // 4xx 는 대부분 입력·권한 문제라 수집하지 않는다. 서버가 깨진 5xx 만 모은다.
  // 점검 503 은 예정된 차단이라 뺀다. 넣으면 점검 동안의 모든 요청이 오류로 쌓인다.
  if (
    error.status !== undefined &&
    error.status >= 500 &&
    error.code !== SERVICE_MAINTENANCE_CODE
  ) {
    const path = error.requestUrl?.split("?")[0] ?? "";
    reportError(
      new Error(`[API ${error.status}] ${error.requestMethod ?? ""} ${path}`),
      { code: error.code, status: error.status },
    );
  }

  return detail;
};

/** 기존 공통 응답 봉투만 골라내는 가드입니다. */
const isLegacyApiSuccessEnvelope = <T>(
  responseData: ApiSuccessResponse<T>,
): responseData is { data: T; result?: "OK" } =>
  Boolean(
    responseData &&
    typeof responseData === "object" &&
    "result" in responseData &&
    responseData.result === "OK" &&
    "data" in responseData,
  );

/** 신규 DTO 응답과 기존 { result: "OK", data } 봉투 응답을 함께 해석합니다. */
export const unwrapApiData = <T>(responseData: ApiSuccessResponse<T>): T => {
  if (isLegacyApiSuccessEnvelope(responseData)) return responseData.data;

  return responseData as T;
};

/** 응답 data를 API 함수들이 바로 사용할 DTO 형태로 정규화합니다. */
const onResponseSuccess = (response: AxiosResponse): AxiosResponse => {
  response.data = unwrapApiData(response.data);

  return response;
};

/** 실패한 요청 자체의 정보. 어느 화면의 어떤 호출이 깨졌는지 추적하는 근거가 됩니다. */
const describeRequest = (err: AxiosError) => ({
  requestUrl: err.config?.url,
  requestMethod: err.config?.method?.toUpperCase(),
});

/**
 * AxiosError를 항상 AppError로 변환합니다.
 *
 * 예전에는 응답 본문이 없으면 undefined를 반환했는데, 그러면 네트워크 단절·CORS·타임아웃처럼
 * "서버에 닿지도 못한" 실패가 AppError가 아니게 되어 전역 토스트 가드(isAppError)에 걸러졌다.
 * 사용자 입장에서는 아무 일도 일어나지 않은 것처럼 보였다 — 가장 자주 겪는 실패가 가장 조용했다.
 * 이제 응답 유무와 무관하게 항상 AppError를 만든다.
 */
const buildAppError = (err: AxiosError<ApiErrorResponse>): AppError => {
  const request = describeRequest(err);

  if (!err.response) {
    const isTimeout =
      err.code === "ECONNABORTED" || err.code === "ETIMEDOUT";

    return {
      code: isTimeout ? TIMEOUT_ERROR_CODE : NETWORK_ERROR_CODE,
      fields: {},
      message: getApiErrorMessage(isTimeout ? "timeout" : "network"),
      ...request,
    };
  }

  const { code, fields, message, words } = err.response.data ?? {};

  return {
    code: code || UNKNOWN_ERROR_CODE,
    fields: fields || {},
    message: message || getApiErrorMessage("default"),
    words,
    status: err.response.status,
    ...request,
  };
};

/** 인터셉터 없는 순수 axios. 토큰 재발급(refresh) 등 401 재시도 루프를 타면 안 되는 요청에 사용합니다. */
export const plainAxios = axios.create(BASE_CONFIG);

/** 로그인 여부와 무관한 일반 API용. 요청 시 X-Device-ID는 붙이지만 Authorization 헤더는 붙이지 않으며, 애초에 인증 토큰을 싣지 않으므로 401도 재발급 대상이 아닌 일반 에러로 처리합니다. */
export const axiosInstance: AxiosInstance = axios.create(BASE_CONFIG);

/** 로그인이 필요한 API용. Authorization 헤더를 자동으로 싣고 withCredentials로 쿠키를 함께 보내며, 401 시 재발급 후 재시도합니다. */
export const authAxios: AxiosInstance = axios.create({
  ...BASE_CONFIG,
  withCredentials: true,
});

/** AI 채팅 API용. 오리진만 다르고 인증·재발급 동작은 authAxios와 같습니다(토큰 재발급은 일반 API 오리진으로 나갑니다). */
export const chatAxios: AxiosInstance = axios.create({
  ...BASE_CONFIG,
  baseURL: CHAT_BASE_URI,
  withCredentials: true,
});

/** 요청 인터셉터 */
const onRequest = (
  config: InternalAxiosRequestConfig,
  addAuth = false,
): InternalAxiosRequestConfig => {
  if (typeof window !== "undefined") {
    const deviceId =
      localStorage.getItem("plat_device_id") || crypto.randomUUID();
    if (!localStorage.getItem("plat_device_id")) {
      localStorage.setItem("plat_device_id", deviceId);
    }
    config.headers["X-Device-ID"] = deviceId;

    // 데이터 언어는 body/queryParam이 아닌 Accept-Language 헤더로만 전달합니다.
    config.headers["Accept-Language"] = useLocaleStore.getState().locale;
  }

  const token = useAuthStore.getState().accessToken;
  if (addAuth && token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    delete config.headers["Content-Type"];
    delete config.headers["content-type"];
  }

  return config;
};

/** 응답 에러 처리 (완전한 타입 지원) */
const onResponseError = async (
  err: AxiosError<ApiErrorResponse>,
  instance: AxiosInstance,
): Promise<AxiosResponse | never> => {
  const originalRequest = err.config;
  const { setAccessToken, setLoggedIn } = useAuthStore.getState();

  // 현재 에러가 발생한 API의 URL 경로를 추출합니다.
  const requestUrl = originalRequest?.url || "";
  const isAuthEndpoint =
    requestUrl.includes("/auth/login") || requestUrl.includes("/auth/refresh");

  // [A] 토큰 갱신 로직 (401 에러 시)
  if (
    err.response?.status === 401 &&
    originalRequest &&
    !originalRequest._retry &&
    // ✨ [수정 포인트] 로그인 실패(/auth/login) 시에는 토큰 재발급(리프레시) 루프를 타지 않고 즉시 에러를 반환합니다.
    !isAuthEndpoint
  ) {
    originalRequest._retry = true;

    // 이 요청이 나간 뒤 이미 다른 요청(또는 다른 탭 동기화)이 토큰을 새로 받았다면, 늦게 도착한 401 이다.
    // 재발급을 또 하지 않고 지금 토큰으로 한 번 다시 보낸다.
    const currentToken = useAuthStore.getState().accessToken;
    const sentAuthorization = originalRequest.headers.Authorization;
    if (currentToken && sentAuthorization !== `Bearer ${currentToken}`) {
      originalRequest.headers.Authorization = `Bearer ${currentToken}`;
      return instance(originalRequest);
    }

    try {
      const newAccessToken = await refreshAccessToken();

      if (!newAccessToken) {
        const isRead = isReadRequest(originalRequest);
        handleSessionExpired({ notify: !isRead });
        if (isRead) return retryAsGuest(originalRequest, instance);
        return Promise.reject(err);
      }

      // 2. Zustand 스토어 업데이트
      setAccessToken(newAccessToken);
      setLoggedIn(true);
      resetSessionExpiredNotice();

      // 3. 실패했던 기존 요청의 헤더를 새 토큰으로 교체
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

      // 4. 원래의 요청 재시도
      return instance(originalRequest);
    } catch (refreshError) {
      // 재발급까지 실패하면 서버 세션이 끊긴 상태이므로 클라이언트 인증 상태도 비웁니다.
      if (isAuthExpiredError(refreshError)) {
        const isRead = isReadRequest(originalRequest);
        handleSessionExpired({ notify: !isRead });
        if (isRead) return retryAsGuest(originalRequest, instance);
        return Promise.reject(refreshError);
      }
      // 재발급 요청 자체가 네트워크·타임아웃으로 실패했다. 재발급 오류는 토스트를 끄고 오므로(onPlainResponseError),
      // 그대로 넘기면 사용자가 누른 요청이 아무 안내 없이 실패한다. 원 요청의 실패로 바꿔 알린다.
      const refreshAppError = refreshError as Partial<AppError>;
      return Promise.reject({
        ...buildAppError(err),
        ...(refreshAppError.code && refreshAppError.message
          ? { code: refreshAppError.code, message: refreshAppError.message }
          : {}),
        suppressToast: false,
      });
    }
  }

  // [A-1] 재시도 후에도 남은 401은 더 이상 복구할 수 없는 만료 상태입니다.
  if (err.response?.status === 401 && !isAuthEndpoint) {
    handleSessionExpired({ notify: !isReadRequest(originalRequest) });
  }

  // [B] 에러 포맷팅
  const formattedError = buildAppError(err);

  // 세션 만료 안내는 Dialog로 보여주므로 토스트까지 겹치지 않게 합니다.
  // 로그인 실패(/auth/login) 401은 사유를 알려야 하므로 그대로 노출합니다.
  const isSessionExpired = err.response?.status === 401 && !isAuthEndpoint;
  // 점검은 화면을 점검 안내로 옮겨 알리므로 토스트를 겹치지 않는다.
  const isMaintenance = isMaintenanceError(err);
  if (isMaintenance) redirectToMaintenance(err.config);

  return Promise.reject({
    ...formattedError,
    suppressToast: isSessionExpired || isMaintenance,
  });
};

// 인터셉터 연결
const onPlainResponseError = (
  err: AxiosError<ApiErrorResponse>,
): Promise<never> => {
  const formattedError = buildAppError(err);
  const requestUrl = err.config?.url || "";
  const isMaintenance = isMaintenanceError(err);
  if (isMaintenance) redirectToMaintenance(err.config);

  return Promise.reject({
    ...formattedError,
    suppressToast: requestUrl.includes("/auth/refresh") || isMaintenance,
  });
};

// plainAxios는 재시도 로직은 타지 않지만, 에러 메시지 언어는 다른 인스턴스와 동일하게 맞춥니다.
// 조회 1차 속도 제한(같은 조회 묶기·순간 폭주 늦추기). 서버의 RateLimitFilter 가 2차로 막는다.
[plainAxios, axiosInstance, authAxios, chatAxios].forEach(installGetThrottle);

plainAxios.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    config.headers["Accept-Language"] = useLocaleStore.getState().locale;
  }
  return config;
});
plainAxios.interceptors.response.use(onResponseSuccess, onPlainResponseError);

axiosInstance.interceptors.request.use(onRequest);
// axiosInstance는 Authorization을 싣지 않으므로 401도 세션 만료가 아닌 일반 에러입니다.
// plainAxios와 동일하게 재발급/재시도 없이 에러 포맷팅 + 토스트만 수행합니다.
axiosInstance.interceptors.response.use(
  onResponseSuccess,
  onPlainResponseError,
);

// 인증이 필요한 API용 인터셉터
authAxios.interceptors.request.use((c) => onRequest(c, true));
authAxios.interceptors.response.use(
  onResponseSuccess,
  (err: AxiosError<ApiErrorResponse>) => onResponseError(err, authAxios),
);

chatAxios.interceptors.request.use((c) => onRequest(c, true));
chatAxios.interceptors.response.use(
  onResponseSuccess,
  (err: AxiosError<ApiErrorResponse>) => onResponseError(err, chatAxios),
);
