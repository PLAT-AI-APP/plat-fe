/*
 * 목업이 가로채는 API 서버 주소.
 *
 * 경로 끝만 보는 endpoint() 는 같은 이름의 화면 주소(/customer-service/qna 의 서버 컴포넌트 요청 등)까지
 * 잡을 수 있어, 새 핸들러는 API 서버 주소에만 건다.
 */
const trimSlash = (value: string | undefined) => (value ?? "").trim().replace(/\/+$/, "");

const API_BASE = trimSlash(process.env.NEXT_PUBLIC_BASE_URI);
const CHAT_BASE = trimSlash(process.env.NEXT_PUBLIC_CHAT_BASE_URI) || API_BASE;

/** 주소 설정이 없으면 경로만으로 맞춘다("*" 접두). */
export const apiUrl = (path: string) => `${API_BASE || "*"}${path}`;
export const chatUrl = (path: string) => `${CHAT_BASE || "*"}${path}`;

/** 목업에 없으면 실제 서버로 보내면 안 되는 서버들. 주소 설정이 없으면 비어 있다. */
export const API_BASES = [...new Set([API_BASE, CHAT_BASE])].filter(Boolean);
