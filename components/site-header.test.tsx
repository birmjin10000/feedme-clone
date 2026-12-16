import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { SiteHeader } from "@/components/site-header";

const getClaims = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

beforeEach(() => getClaims.mockReset());

test("로그인했을 때만 '저장한 글' 링크가 /saved로 보인다 (기준 1)", async () => {
  getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } } });
  render(await SiteHeader());
  expect(screen.getByRole("link", { name: "저장한 글" })).toHaveAttribute("href", "/saved");
});

test("로그인하지 않았으면 '저장한 글' 링크가 없다", async () => {
  getClaims.mockResolvedValue({ data: { claims: null } });
  render(await SiteHeader());
  expect(screen.queryByRole("link", { name: "저장한 글" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "로그인" })).toBeInTheDocument();
});
