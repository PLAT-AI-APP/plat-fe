import { http, HttpResponse, passthrough } from "msw";
import { API_BASES } from "../apiBase";

/**
 * 목업에 없는 API 요청을 여기서 끝낸다. 반드시 핸들러 목록의 맨 뒤에 둔다.
 *
 * 통과시키면 목업 토큰이 실제 서버에 거절돼 로그인이 풀리고, 목업인 줄 알고 실제 데이터를 만지게 된다.
 * (onUnhandledRequest 의 error 는 지금 버전에서 메시지만 찍고 요청을 그대로 보내 핸들러로 막는다.)
 */
export const notMockedHandlers = API_BASES.map((base) =>
  http.all(`${base}/*`, ({ request }) => {
    // API 서버가 주는 이미지·파일은 그대로 받는다. 데이터 요청(fetch·XHR)은 destination 이 비어 있다.
    if (request.destination !== "") return passthrough();

    console.error(`[MSW] 목업에 없는 API 요청: ${request.method} ${request.url}`);

    return HttpResponse.json(
      { code: "MOCK_NOT_IMPLEMENTED", message: "목업에 없는 API 요청이에요." },
      { status: 501 },
    );
  }),
);
