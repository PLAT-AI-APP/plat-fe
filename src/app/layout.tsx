import type { Metadata } from "next";
import { Suspense } from "react";
import "@/app/globals.css";
import IntlProvider from "@/providers/IntlProvider";
import ReactQueryProvider from "@/providers/ReactQueryProvider";
import ThemeProvider from "@/providers/ThemeProvider";
import SonnerProvider from "@/providers/SonnerProvider";
import ClientLayout from "./ClientLayout";
// 가변(variable) 폰트의 글자 범위별 조각. 굵기마다 따로 선언하는 정적 버전은 @font-face 가
// 828개(CSS 473KB)라 첫 화면을 막았다. 가변 버전은 한 파일로 모든 굵기를 내 92개로 충분하다.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { NavigationGuardProvider } from "next-navigation-guard";
import MSWProvider from "@/providers/MSWProvider";
import MotionProvider from "@/providers/MotionProvider";
import { ALLOW_INDEXING, SITE_URL, TITLE_PREFIX } from "@/constants/seo";

/*
 * 링크를 공유할 때 보이는 대표 이미지. 미리보기를 만드는 서비스들이 SVG 는 대체로 그리지 못해 래스터를 쓰고,
 * 그림 위주라 PNG(약 1MB) 대신 JPG(약 120KB)로 둔다. 디자인 원본은 피그마의 "OG Image · 1200×630 · 카드 배경".
 */
const OG_IMAGE = {
  url: "/images/og-default.jpg",
  width: 1200,
  height: 630,
  alt: "PLAT - 소설 속 주인공이 되는 AI 채팅",
};

export const metadata: Metadata = {
  // 1. 기본 메타데이터 및 타이틀 템플릿 (dev·local 빌드는 앞에 "dev: " 등이 붙는다)
  title: {
    default: `${TITLE_PREFIX}PLAT | 나만의 AI 페르소나 플랫폼`,
    template: `${TITLE_PREFIX}%s | PLAT`, // 하위 페이지에서 "회원가입" 입력 시 "회원가입 | PLAT"으로 표시
  },
  description:
    "PLAT에서 당신만의 AI 페르소나를 생성하고, 깊이 있는 대화를 통해 새로운 영감을 얻으세요. 당신의 상상이 현실이 되는 AI 공간입니다.",
  keywords: [
    "AI 페르소나",
    "인공지능 대화",
    "AI 캐릭터",
    "플랫",
    "PLAT",
    "대화형 AI",
    "커스텀 AI",
  ],

  // 2. 검색 엔진 로봇 제어 (클로즈베타 동안은 수집 차단, NEXT_PUBLIC_ALLOW_INDEXING=true 로 연다)
  robots: {
    index: ALLOW_INDEXING,
    follow: ALLOW_INDEXING,
    googleBot: {
      index: ALLOW_INDEXING,
      follow: ALLOW_INDEXING,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // 3. 경로 기준점 및 파비콘
  // 전역 canonical 은 두지 않는다. 두면 모든 페이지가 "/" 를 원본이라 주장해 하위 페이지가 검색에서 빠진다.
  metadataBase: new URL(SITE_URL),
  // 파비콘(app/icon.png)·애플 터치 아이콘(app/apple-icon.png)·manifest(app/manifest.ts)는 Next 파일 규칙으로 자동 연결된다.

  // 4. Open Graph (전역 공통)
  openGraph: {
    type: "website",
    siteName: "PLAT",
    locale: "ko_KR",
    title: "PLAT | 나만의 AI 페르소나 플랫폼",
    description: "당신만의 AI 페르소나와 대화를 시작하세요.",
    images: [OG_IMAGE],
  },

  // 5. Twitter (전역 공통)
  twitter: {
    card: "summary_large_image",
    title: "PLAT | 나만의 AI 페르소나 플랫폼",
    description: "당신만의 AI 페르소나와 대화를 시작하세요.",
    images: [OG_IMAGE],
    creator: "@PLAT_Official",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body className="antialiased">
        {/* ThemeProvider가 가장 바깥이어야 한다. next-themes는 자기 트리 안에
            테마 복원 스크립트를 심는데, 목업이 켜지면 MSWProvider가 준비 전까지
            자식을 렌더하지 않아 그 스크립트까지 초기 마크업에서 빠진다. */}
        <ThemeProvider>
          <MSWProvider>
            <ReactQueryProvider>
              <IntlProvider>
                <NavigationGuardProvider>
                  <MotionProvider>
                    <Suspense fallback={null}>
                      <ClientLayout>{children}</ClientLayout>
                      <SonnerProvider />
                    </Suspense>
                  </MotionProvider>
                </NavigationGuardProvider>
              </IntlProvider>
            </ReactQueryProvider>
          </MSWProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
