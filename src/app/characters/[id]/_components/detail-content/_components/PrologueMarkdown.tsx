"use client";

import type { Components } from "react-markdown";
import MarkdownDocument from "@/components/markdown/MarkdownDocument";

interface PrologueMarkdownProps {
  content: string;
}

/*
 * 프롤로그는 제작자가 쓴 글이라 문서용 기본 모양에서 두 가지를 바꾼다.
 * - 이미지와 링크는 글자로만 남긴다. 외부 이미지는 보는 사람의 접속 정보가 밖으로 나가고, 링크는 피싱에 쓰일 수 있다.
 * - 본문 제목이 구역 제목("프롤로그", title-3)보다 커지지 않게 한 단계씩 줄인다.
 */
const prologueComponents: Partial<Components> = {
  img: ({ alt }) => <>{alt}</>,
  a: ({ children }) => <>{children}</>,
  h1: ({ children }) => <h3 className="title-3 mt-3 first:mt-0">{children}</h3>,
  h2: ({ children }) => <h4 className="title-4 mt-3 first:mt-0">{children}</h4>,
  h3: ({ children }) => <h5 className="title-5 mt-2 first:mt-0">{children}</h5>,
};

const PrologueMarkdown = ({ content }: PrologueMarkdownProps) => (
  // 문단 사이 간격은 여기서 준다. 접는 상자에 직접 flex 를 걸면 표·코드 블록이 눌려 줄어들 수 있어 한 겹 둔다.
  <div className="flex flex-col gap-3 break-words">
    <MarkdownDocument
      content={content}
      singleTilde={false}
      components={prologueComponents}
    />
  </div>
);

export default PrologueMarkdown;
