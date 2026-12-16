import { describe, expect, test } from "vitest";

import { normalizeUrl } from "@/lib/url";

describe("normalizeUrl", () => {
  test("https://를 빼고 입력한 주소에는 https://를 붙인다 (인수 기준 14)", () => {
    expect(normalizeUrl("example.com/post")).toEqual({
      ok: true,
      url: "https://example.com/post",
    });
  });

  test("앞뒤 공백을 지우고 http 주소는 그대로 둔다", () => {
    expect(normalizeUrl("  http://example.com/a?b=1  ")).toEqual({
      ok: true,
      url: "http://example.com/a?b=1",
    });
  });

  test.each(["hello world", "asdf", "https://", "http://intranet", "   "])(
    "주소로 해석되지 않는 입력 %j 은 거부한다 (인수 기준 14)",
    (raw) => {
      expect(normalizeUrl(raw)).toEqual({ ok: false });
    },
  );

  test("http·https가 아닌 스킴은 서버가 거부하도록 그대로 넘긴다 (인수 기준 10)", () => {
    expect(normalizeUrl("ftp://example.com/file")).toEqual({
      ok: true,
      url: "ftp://example.com/file",
    });
    expect(normalizeUrl("javascript:alert(1)")).toEqual({
      ok: true,
      url: "javascript:alert(1)",
    });
  });

  test("포트가 붙은 호스트는 스킴이 아니라 호스트로 읽는다", () => {
    expect(normalizeUrl("localhost:3000/x")).toEqual({
      ok: true,
      url: "https://localhost:3000/x",
    });
  });
});
