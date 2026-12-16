import { describe, expect, test } from "vitest";

import { markdownFilename } from "@/lib/filename";

describe("markdownFilename", () => {
  test("제목의 공백은 하이픈으로, 금지 문자는 지우고 .md를 붙인다 (인수 기준 4)", () => {
    expect(markdownFilename('git restore --staged로 스테이징만 취소하기')).toBe(
      "git-restore---staged로-스테이징만-취소하기.md",
    );
    expect(markdownFilename('a/b:c*d?"e<f>g|h\\i')).toBe("abcdefghi.md");
  });

  test("80자를 넘는 제목은 80자까지만 쓴다", () => {
    expect(markdownFilename("가".repeat(200))).toBe(`${"가".repeat(80)}.md`);
  });

  test("제목이 비거나 지운 뒤 남는 것이 없으면 기본 이름을 쓴다", () => {
    expect(markdownFilename("")).toBe("page.md");
    expect(markdownFilename('?*:"')).toBe("page.md");
  });
});
