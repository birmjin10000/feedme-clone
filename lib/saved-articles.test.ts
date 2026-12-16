import { describe, expect, test, vi } from "vitest";

import {
  deleteSavedArticle,
  getSavedArticle,
  listSavedArticles,
  loginPathForSave,
  saveArticle,
  type SavedArticleInput,
} from "@/lib/saved-articles";

// supabase-js의 체이닝 빌더를 흉내 낸다. 호출한 메서드와 인자를 기록하고, await하면 result를 돌려준다.
function fakeClient(result: { data?: unknown; error?: unknown }) {
  const calls: [string, unknown[]][] = [];
  const builder: unknown = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "then") {
          return (resolve: (value: unknown) => unknown) =>
            resolve({ data: null, error: null, ...result });
        }
        return (...args: unknown[]) => {
          calls.push([String(prop), args]);
          return builder;
        };
      },
    },
  );
  const from = vi.fn(() => builder);
  return { client: { from } as never, from, calls };
}

const DOC: SavedArticleInput = {
  url: "https://blog.example.com/rsc",
  title: "RSC 도입 회고",
  author: "박지훈",
  published: "2026-11-28T00:00:00+09:00",
  site: "blog.example.com",
  wordCount: 1284,
  markdown: "## 본문",
};

describe("saveArticle", () => {
  test("변환 결과 전체를 URL 기준 upsert로 저장한다 (같은 URL은 한 건, 기준 1·3)", async () => {
    const { client, from, calls } = fakeClient({});

    const result = await saveArticle(client, DOC);

    expect(result).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("saved_articles");
    expect(calls).toEqual([
      [
        "upsert",
        [
          {
            url: "https://blog.example.com/rsc",
            title: "RSC 도입 회고",
            author: "박지훈",
            published: "2026-11-28T00:00:00+09:00",
            site: "blog.example.com",
            word_count: 1284,
            markdown: "## 본문",
          },
          { onConflict: "user_id,url" },
        ],
      ],
    ]);
  });

  test("DB가 오류를 돌려주면 ok:false이다 (저장 실패 알림)", async () => {
    const { client } = fakeClient({ error: { message: "boom" } });
    expect(await saveArticle(client, DOC)).toEqual({ ok: false });
  });
});

describe("listSavedArticles", () => {
  test("본문 없이 요약 열만 최신 저장순으로 가져와 화면용 이름으로 바꾼다 (기준 1, 목록 요약만)", async () => {
    const { client, calls } = fakeClient({
      data: [
        {
          id: "a1",
          title: "제목",
          site: "blog.example.com",
          url: "https://blog.example.com/rsc",
          saved_at: "2026-12-16T03:00:00+00:00",
        },
      ],
    });

    const result = await listSavedArticles(client);

    expect(calls).toEqual([
      ["select", ["id,title,site,url,saved_at"]],
      ["order", ["saved_at", { ascending: false }]],
    ]);
    expect(result).toEqual({
      ok: true,
      items: [
        {
          id: "a1",
          title: "제목",
          site: "blog.example.com",
          url: "https://blog.example.com/rsc",
          savedAt: "2026-12-16T03:00:00+00:00",
        },
      ],
    });
  });

  test("오류면 ok:false이다 (목록 실패 상태)", async () => {
    const { client } = fakeClient({ error: { message: "boom" } });
    expect(await listSavedArticles(client)).toEqual({ ok: false });
  });
});

describe("getSavedArticle", () => {
  test("id로 한 건을 찾아 화면용 이름으로 돌려준다 (기준 2)", async () => {
    const { client, calls } = fakeClient({
      data: {
        id: "a1",
        url: DOC.url,
        title: DOC.title,
        author: DOC.author,
        published: DOC.published,
        site: DOC.site,
        word_count: 1284,
        markdown: DOC.markdown,
        saved_at: "2026-12-16T03:00:00+00:00",
      },
    });

    const result = await getSavedArticle(client, "a1");

    expect(calls[0]).toEqual(["select", ["*"]]);
    expect(calls[1]).toEqual(["eq", ["id", "a1"]]);
    expect(result).toEqual({
      ok: true,
      article: { id: "a1", ...DOC, savedAt: "2026-12-16T03:00:00+00:00" },
    });
  });

  test("행이 없으면(없는 id나 남의 글) article이 null이다 (기준 5)", async () => {
    const { client } = fakeClient({ data: null });
    expect(await getSavedArticle(client, "nope")).toEqual({ ok: true, article: null });
  });

  test("오류면 ok:false이다", async () => {
    const { client } = fakeClient({ error: { message: "boom" } });
    expect(await getSavedArticle(client, "a1")).toEqual({ ok: false });
  });
});

describe("deleteSavedArticle", () => {
  test("id로 지운다 (기준 6)", async () => {
    const { client, calls } = fakeClient({});
    expect(await deleteSavedArticle(client, "a1")).toEqual({ ok: true });
    expect(calls).toEqual([
      ["delete", []],
      ["eq", ["id", "a1"]],
    ]);
  });

  test("오류면 ok:false이다", async () => {
    const { client } = fakeClient({ error: { message: "boom" } });
    expect(await deleteSavedArticle(client, "a1")).toEqual({ ok: false });
  });
});

describe("loginPathForSave", () => {
  test("로그인 뒤 같은 URL을 다시 변환하도록 홈의 ?url= 쿼리로 돌아오는 경로를 만든다 (기준 4)", () => {
    const path = loginPathForSave("https://a.com/p?x=1&y=2");
    const next = new URL(path, "http://localhost").searchParams.get("next");

    expect(path.startsWith("/auth/login?next=")).toBe(true);
    expect(next).toBe("/?url=" + encodeURIComponent("https://a.com/p?x=1&y=2"));
  });
});
