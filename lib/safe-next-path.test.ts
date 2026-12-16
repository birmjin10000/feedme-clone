// @vitest-environment node
import { describe, expect, test } from "vitest";

import { safeNextPath } from "@/lib/safe-next-path";

describe("safeNextPath", () => {
  test("같은 사이트의 경로는 그대로 돌려준다", () => {
    expect(safeNextPath("/settings")).toBe("/settings");
    expect(safeNextPath("/a?b=1#c")).toBe("/a?b=1#c");
  });

  test("값이 없으면 fallback을 쓴다", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("", "/home")).toBe("/home");
  });

  test("외부 주소로 보내는 값은 fallback으로 바꾼다", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("evil")).toBe("/");
  });
});
