import { describe, expect, test } from "vitest";

import { planOpen, URL_LIMIT } from "@/lib/llm-link";

describe("planOpen", () => {
  test("프롬프트가 없으면 본문만 URL 쿼리로 넘긴다 (인수 기준 5, 6)", () => {
    const plan = planOpen("chatgpt", "", "# 제목\n본문");
    expect(plan).toEqual({
      kind: "url",
      href: `https://chatgpt.com/?q=${encodeURIComponent("# 제목\n본문")}`,
    });
  });

  test("프롬프트가 있으면 프롬프트, 빈 줄, 본문 순서로 합친다 (인수 기준 5)", () => {
    const plan = planOpen("claude", "요약해줘", "본문");
    expect(plan).toEqual({
      kind: "url",
      href: `https://claude.ai/new?q=${encodeURIComponent("요약해줘\n\n본문")}`,
    });
  });

  test("인코딩한 전체 URL이 정확히 8,000자면 URL로 연다 (인수 기준 6)", () => {
    const base = "https://claude.ai/new?q=";
    const body = "a".repeat(URL_LIMIT - base.length);
    const plan = planOpen("claude", "", body);
    expect(plan.kind).toBe("url");
    expect(plan.kind === "url" && plan.href.length).toBe(8000);
  });

  test("8,001자가 되면 클립보드 경로로 바꾼다 (인수 기준 7)", () => {
    const base = "https://claude.ai/new?q=";
    const body = "a".repeat(URL_LIMIT - base.length + 1);
    expect(planOpen("claude", "", body)).toEqual({
      kind: "clipboard",
      text: body,
      href: "https://claude.ai/new",
    });
  });

  test("긴 글은 프롬프트를 앞에 붙인 전체 본문을 자르지 않고 클립보드로 보낸다 (인수 기준 7)", () => {
    const body = "가".repeat(2000);
    const plan = planOpen("chatgpt", "쉽게 설명해줘", body);
    expect(plan).toEqual({
      kind: "clipboard",
      text: `쉽게 설명해줘\n\n${body}`,
      href: "https://chatgpt.com/",
    });
  });

  test("프롬프트 길이가 한도를 넘기는 경우도 클립보드로 보낸다", () => {
    const plan = planOpen("chatgpt", "x".repeat(9000), "본문");
    expect(plan.kind).toBe("clipboard");
  });
});
