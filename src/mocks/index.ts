import { authHandlers } from "./handlers/auth";
import { personaHandlers } from "./handlers/persona";
import { userHandlers } from "./handlers/user";
import { followHandlers } from "./handlers/follow";
import { hashtagHandlers } from "./handlers/hashtag";
import { characterHandlers } from "./handlers/character";
import { chatHandlers } from "./handlers/chat";
import { fileHandlers } from "./handlers/file";
import { noticeHandlers } from "./handlers/notice";
import { noteHandler } from "./handlers/note";
import { walletHandlers } from "./handlers/wallet";
import { productHandlers } from "./handlers/product";
import { paymentHandlers } from "./handlers/payment";
import { homeHandlers } from "./handlers/home";
import { universeHandlers } from "./handlers/universe";
import { commentHandlers } from "./handlers/comment";
import { draftHandlers } from "./handlers/draft";
import { feedbackHandlers } from "./handlers/feedback";
import { reportHandlers } from "./handlers/report";
import { rankingHandlers } from "./handlers/ranking";
import { roomHandlers } from "./handlers/room";
import { searchHandlers } from "./handlers/search";
import { earningHandlers } from "./handlers/earning";
import { verificationHandlers } from "./handlers/verification";
import { systemHandlers } from "./handlers/system";
import { qnaHandlers } from "./handlers/qna";
import { legalHandlers } from "./handlers/legal";
import { notMockedHandlers } from "./handlers/notMocked";

/**
 * 모든 핸들러를 하나의 배열로 통합합니다.
 * 이 배열이 browser.ts와 server.ts에서 사용됩니다.
 */
export const handlers = [
  // /users/me/adult-content 가 user 핸들러의 /users/[^/]+ 정규식에 잡히지 않도록 먼저 둔다.
  ...verificationHandlers,
  ...systemHandlers,
  ...followHandlers,
  ...authHandlers,
  ...personaHandlers,
  ...userHandlers,
  ...hashtagHandlers,
  ...characterHandlers,
  ...chatHandlers,
  ...fileHandlers,
  ...noticeHandlers,
  ...noteHandler,
  ...walletHandlers,
  ...productHandlers,
  ...paymentHandlers,
  ...homeHandlers,
  // comment 가 universe 보다 먼저 와야 합니다. universe 상세 핸들러의 정규식이
  // 앞 세그먼트를 제한하지 않아 /comment/universe/:id 까지 잡아먹기 때문입니다.
  ...commentHandlers,
  ...universeHandlers,
  ...draftHandlers,
  ...feedbackHandlers,
  ...reportHandlers,
  ...rankingHandlers,
  ...roomHandlers,
  ...searchHandlers,
  ...earningHandlers,
  ...qnaHandlers,
  ...legalHandlers,
  // 맨 뒤: 위에서 아무도 받지 않은 API 요청을 실제 서버로 보내지 않는다.
  ...notMockedHandlers,
];
