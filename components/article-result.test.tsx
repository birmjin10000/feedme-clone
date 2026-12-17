import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ArticleResult } from "@/components/article-result";

test("게시일은 실행 환경의 시간대와 무관하게 한국 시간 기준 날짜로 보인다 (서버와 브라우저가 같은 날짜를 그려야 한다)", () => {
  render(
    <ArticleResult
      doc={{
        title: "글",
        author: "",
        // 한국 시간 2026-11-28 01:00 = UTC 2026-11-27 16:00
        published: "2026-11-27T16:00:00Z",
        wordCount: 10,
        site: "a.example.com",
        markdown: "본문",
      }}
    />,
  );
  expect(screen.getByText("2026년 11월 28일")).toBeInTheDocument();
});
