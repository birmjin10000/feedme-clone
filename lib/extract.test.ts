// @vitest-environment node
import { describe, expect, test } from "vitest";

import { ExtractError, extractMarkdown } from "@/lib/extract";

const ARTICLE_HTML = `<!doctype html>
<html lang="ko"><head>
  <title>RSC 도입 회고 | 달파 엔지니어링</title>
  <meta name="author" content="박지훈">
</head><body>
  <nav><a href="/">홈</a><a href="/about">소개</a></nav>
  <article>
    <h1>RSC 도입 회고</h1>
    <p>${"서버 컴포넌트를 도입하고 번들 크기를 줄였습니다. ".repeat(12)}</p>
    <h2>결과</h2>
    <p>${"도입 이후 첫 화면 번들과 상호작용 시간이 눈에 띄게 줄었습니다. ".repeat(8)}</p>
    <ul><li>번들 412KB에서 168KB로 감소</li><li>빌드 시간은 늘었습니다</li></ul>
    <p>${"측정은 저사양 기기에서 같은 조건으로 반복했습니다. ".repeat(8)} 자세한 내용은 <a href="/guide">성능 측정 가이드</a>를 보세요.</p>
  </article>
  <footer>저작권</footer>
</body></html>`;

describe("extractMarkdown", () => {
  test("제목, 저자와 Markdown 본문을 뽑는다 (인수 기준 1)", async () => {
    const result = await extractMarkdown(ARTICLE_HTML, "https://blog.example.com/rsc");

    expect(result.author).toBe("박지훈");
    expect(result.title).toContain("RSC 도입 회고");
    expect(result.markdown).toContain("## 결과");
    expect(result.markdown).toContain("- 번들 412KB에서 168KB로 감소");
    expect(result.markdown).toContain("[성능 측정 가이드](https://blog.example.com/guide)");
  });

  test("메뉴와 푸터는 본문에서 뺀다", async () => {
    const result = await extractMarkdown(ARTICLE_HTML, "https://blog.example.com/rsc");
    expect(result.markdown).not.toContain("소개");
    expect(result.markdown).not.toContain("저작권");
  });

  test("저자가 페이지에 없으면 빈 문자열이다 (인수 기준 1)", async () => {
    const html = ARTICLE_HTML.replace('<meta name="author" content="박지훈">', "");
    const result = await extractMarkdown(html, "https://blog.example.com/rsc");
    expect(result.author).toBe("");
  });

  test("본문이 없는 페이지는 ExtractError로 알린다 (인수 기준 9)", async () => {
    const shell = '<html><head><title>앱</title></head><body><div id="root"></div></body></html>';
    await expect(extractMarkdown(shell, "https://app.example.com/")).rejects.toBeInstanceOf(
      ExtractError,
    );
  });
});
