import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import SavedArticlePage from "@/app/saved/[id]/page";
import { Toaster } from "@/components/ui/toast";

const push = vi.fn();
const refresh = vi.fn();
const redirect = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});
const notFound = vi.fn(() => {
  throw new Error("NOT_FOUND");
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
  redirect: (path: string) => redirect(path),
  notFound: () => notFound(),
}));

const getClaims = vi.fn();
let row: unknown;
let readError: unknown = null;
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims },
    from: () => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        maybeSingle: () => Promise.resolve({ data: row, error: readError }),
      };
      return builder;
    },
  }),
}));

const deleteEq = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ delete: () => ({ eq: deleteEq }) }) }),
}));

const ROW = {
  id: "a1",
  url: "https://blog.example.com/rsc",
  title: "RSC 도입 회고",
  author: "박지훈",
  published: "2026-11-28T00:00:00+09:00",
  site: "blog.example.com",
  word_count: 1284,
  markdown: "## 왜 도입했나\n\n본문 내용",
  saved_at: "2026-12-16T03:00:00+00:00",
};

async function open(id = "64f708e0-c6a4-48b5-8f7e-cf11f733880e") {
  const ui = await SavedArticlePage({ params: Promise.resolve({ id }) });
  render(<Toaster>{ui}</Toaster>);
}

beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
  redirect.mockClear();
  notFound.mockClear();
  deleteEq.mockReset();
  getClaims.mockReset();
  getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } } });
  row = ROW;
  readError = null;
});

describe("저장한 글 열기", () => {
  test("저장해 둔 본문을 그대로 보이고 내보내기 패널과 원문 링크, 저장 날짜를 함께 보인다 (기준 2·9)", async () => {
    await open();

    const article = screen.getByRole("article");
    expect(within(article).getByRole("heading", { name: "RSC 도입 회고" })).toBeInTheDocument();
    expect(within(article).getByRole("heading", { name: "왜 도입했나" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /복사/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /다운로드/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /원문 보기/ })).toHaveAttribute(
      "href",
      "https://blog.example.com/rsc",
    );
    expect(screen.getByText(/2026년 12월 16일에 저장/)).toBeInTheDocument();
  });

  test("행이 없으면(없는 글이나 남의 글) 찾을 수 없음으로 처리한다 (기준 5·6)", async () => {
    row = null;
    await expect(open("someone-elses")).rejects.toThrow("NOT_FOUND");
  });

  test("UUID 형식이 아닌 주소는 DB를 거치지 않고 찾을 수 없음으로 처리한다 (기준 6, 없는 주소)", async () => {
    await expect(open("not-a-uuid")).rejects.toThrow("NOT_FOUND");
  });

  test("로그인하지 않았으면 로그인 화면으로 보낸다", async () => {
    getClaims.mockResolvedValue({ data: { claims: null } });
    await expect(open()).rejects.toThrow("REDIRECT:/auth/login?next=/saved/64f708e0-c6a4-48b5-8f7e-cf11f733880e");
  });
});

describe("삭제", () => {
  test("확인을 거쳐 지우면 목록으로 이동한다 (기준 6)", async () => {
    deleteEq.mockResolvedValue({ error: null });
    await open();

    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    expect(deleteEq).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/복구할 수 없습니다/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "삭제" }));

    await waitFor(() => expect(deleteEq).toHaveBeenCalledWith("id", "a1"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/saved"));
    expect(refresh).toHaveBeenCalled();
  });

  test("확인에서 취소하면 지우지 않는다 (기준 6)", async () => {
    await open();

    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(deleteEq).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  test("삭제에 실패하면 오류를 알리고 이동하지 않는다", async () => {
    deleteEq.mockResolvedValue({ error: { message: "boom" } });
    await open();

    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "삭제" }));

    expect(await screen.findByText("삭제하지 못했습니다")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
