// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, test, vi } from "vitest";

import { updateSession } from "@/lib/supabase/proxy";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({ data: { claims: null } }) } }),
}));

describe("로그인 없이는 들어갈 수 없는 경로", () => {
  test.each(["/saved", "/saved/abc"])("%s는 로그인 화면으로 보내고 돌아올 경로를 남긴다 (기준 1)", async (path) => {
    const res = await updateSession(new NextRequest(`http://localhost${path}`));
    const location = new URL(res.headers.get("location") ?? "http://x");
    expect(location.pathname).toBe("/auth/login");
    expect(location.searchParams.get("next")).toBe(path);
  });

  test("홈은 로그인 없이 열린다", async () => {
    const res = await updateSession(new NextRequest("http://localhost/"));
    expect(res.headers.get("location")).toBeNull();
  });
});
