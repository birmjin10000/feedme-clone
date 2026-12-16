import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import SavedPage from "@/app/saved/page";

const redirect = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirect(path) }));

const getClaims = vi.fn();
let listResult: { data: unknown; error: unknown };
const calls: [string, unknown[]][] = [];
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims },
    from: () => {
      const builder: Record<string, unknown> = {
        select: (...args: unknown[]) => (calls.push(["select", args]), builder),
        order: (...args: unknown[]) => (calls.push(["order", args]), builder),
        then: (resolve: (value: unknown) => unknown) => resolve(listResult),
      };
      return builder;
    },
  }),
}));

beforeEach(() => {
  redirect.mockClear();
  getClaims.mockReset();
  calls.length = 0;
  getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } } });
});

describe("저장한 글 목록", () => {
  test("제목·사이트·저장 날짜를 저장 순서대로 보이고 항목은 열기 화면으로 이어진다 (기준 1·2)", async () => {
    listResult = {
      error: null,
      data: [
        { id: "b2", title: "두 번째로 저장", site: "b.example.com", url: "https://b.example.com/", saved_at: "2026-12-16T03:00:00+00:00" },
        { id: "a1", title: "먼저 저장", site: "a.example.com", url: "https://a.example.com/", saved_at: "2026-12-10T03:00:00+00:00" },
      ],
    };

    render(await SavedPage());

    const links = screen.getAllByRole("link", { name: /저장/ });
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/saved/b2", "/saved/a1"]);
    expect(within(links[0]).getByText("두 번째로 저장")).toBeInTheDocument();
    expect(within(links[0]).getByText("b.example.com")).toBeInTheDocument();
    expect(within(links[0]).getByText("2026년 12월 16일")).toBeInTheDocument();
    // 본문은 목록에서 가져오지 않는다.
    expect(calls[0]).toEqual(["select", ["id,title,site,url,saved_at"]]);
  });

  test("저장한 글이 없으면 빈 상태와 변환 화면으로 가는 링크를 보인다 (기준 7)", async () => {
    listResult = { error: null, data: [] };

    render(await SavedPage());

    expect(screen.getByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "변환하러 가기" })).toHaveAttribute("href", "/");
  });

  test("불러오지 못하면 오류 안내를 보인다 (기준 7)", async () => {
    listResult = { error: { message: "boom" }, data: null };

    render(await SavedPage());

    expect(screen.getByText("저장한 글을 불러오지 못했습니다")).toBeInTheDocument();
  });

  test("로그인하지 않았으면 로그인 화면으로 보내고 돌아올 경로를 /saved로 준다 (기준 1)", async () => {
    getClaims.mockResolvedValue({ data: { claims: null } });
    listResult = { error: null, data: [] };

    await expect(SavedPage()).rejects.toThrow("REDIRECT:/auth/login?next=/saved");
  });
});
