import { http, HttpResponse } from "msw";
import { apiUrl } from "../apiBase";
import type {
  PublicTerms,
  TermsDocumentType,
  TermsHistoryItem,
} from "@/api/legal/getTerms";

const TERMS_TITLES: Record<TermsDocumentType, string> = {
  TERMS_OF_SERVICE: "이용약관",
  PRIVACY_POLICY: "개인정보처리방침",
  YOUTH_PROTECTION: "청소년 보호정책",
  REFUND_POLICY: "환불정책",
  IDENTITY_VERIFICATION_CONSENT: "본인인증 정보 수집·이용 동의",
};

const VERSIONS = [
  { version: "2.0", effectiveAt: "2026-09-01T00:00:00Z" },
  { version: "1.0", effectiveAt: "2026-01-01T00:00:00Z" },
];

const isTermsType = (value: unknown): value is TermsDocumentType =>
  typeof value === "string" && value in TERMS_TITLES;

/** 문서 id 는 "종류--버전". 지난 버전 보기에서 그대로 되짚는다. */
const toDocumentId = (type: TermsDocumentType, version: string) => `${type}--${version}`;

const historyOf = (type: TermsDocumentType): TermsHistoryItem[] =>
  VERSIONS.map(({ version, effectiveAt }) => ({
    documentId: toDocumentId(type, version),
    documentType: type,
    version,
    effectiveAt,
  }));

const createTerms = (type: TermsDocumentType, version: string): PublicTerms | null => {
  const found = VERSIONS.find((item) => item.version === version);
  if (!found) return null;

  return {
    documentId: toDocumentId(type, version),
    documentType: type,
    version,
    effectiveAt: found.effectiveAt,
    // 목업은 번역본이 없어, 서버처럼 원문(KO)을 준다.
    language: "KO",
    availableLanguages: ["KO"],
    content: `# ${TERMS_TITLES[type]} (v${version})\n\n## 제1조(목적)\n\n목업 약관 본문이에요.\n\n## 제2조(적용)\n\n1. 첫 번째 항목\n2. 두 번째 항목`,
    history: historyOf(type),
  };
};

const notFound = () =>
  HttpResponse.json(
    { code: "TERMS_DOCUMENT_NOT_FOUND", message: "약관을 찾을 수 없습니다." },
    { status: 404 },
  );

export const legalHandlers = [
  http.get(apiUrl("/terms/documents/:documentId"), ({ params }) => {
    const [type, version] = String(params.documentId).split("--");
    const terms = isTermsType(type) ? createTerms(type, version) : null;
    return terms ? HttpResponse.json(terms) : notFound();
  }),

  http.get(apiUrl("/terms/:type"), ({ params }) => {
    // "/terms/current" 처럼 종류가 아닌 값은 404 다.
    if (!isTermsType(params.type)) return notFound();
    return HttpResponse.json(createTerms(params.type, VERSIONS[0].version));
  }),
];
