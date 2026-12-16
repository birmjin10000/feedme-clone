// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";

import { fetchPage, FetchError } from "@/lib/fetch-page";
import { POST } from "@/app/api/convert/route";

vi.mock("@/lib/fetch-page", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/fetch-page")>();
  return { ...actual, fetchPage: vi.fn(actual.fetchPage) };
});

const html = `<html><head><title>글 제목</title><meta name="author" content="김저자"></head>
<body><article><h1>글 제목</h1><p>${"본문 문장입니다. ".repeat(40)}</p></article></body></html>`;

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/convert", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.mocked(fetchPage).mockReset();
});

describe("POST /api/convert", () => {
  test("받아온 페이지를 제목·저자·Markdown으로 변환해 돌려준다 (인수 기준 1)", async () => {
    vi.mocked(fetchPage).mockResolvedValueOnce({
      html,
      finalUrl: "https://blog.example.com/post",
    });

    const res = await post({ url: "https://blog.example.com/post" });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.title).toContain("글 제목");
    expect(data.author).toBe("김저자");
    expect(data.site).toBe("blog.example.com");
    expect(data.markdown).toContain("본문 문장입니다.");
  });

  test("리디렉션을 따라간 최종 주소를 url로 돌려준다 (저장의 중복 판별 기준)", async () => {
    vi.mocked(fetchPage).mockResolvedValueOnce({
      html,
      finalUrl: "https://blog.example.com/final",
    });

    const res = await post({ url: "https://short.example.com/x" });

    expect((await res.json()).url).toBe("https://blog.example.com/final");
  });

  test.each([{}, { url: 3 }, "not json", { url: "" }])(
    "요청 형식이 잘못되면 invalid_url이다 (%j)",
    async (body) => {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_url" });
    },
  );

  test("주소로 해석되지 않으면 invalid_url이다 (인수 기준 9, 14)", async () => {
    const res = await post({ url: "hello world" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_url" });
  });

  test.each([
    "ftp://example.com/a",
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "http://10.1.2.3/",
    "http://172.20.0.1/",
    "http://192.168.0.12:8080/admin",
    "http://169.254.169.254/latest/meta-data",
  ])("서버가 받아오지 않고 %s 를 거부한다 (인수 기준 10)", async (url) => {
    const res = await post({ url });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "blocked_url" });
  });

  test("받아오기 실패는 fetch_failed다 (인수 기준 9)", async () => {
    vi.mocked(fetchPage).mockRejectedValueOnce(new FetchError("fetch_failed", "timeout"));
    const res = await post({ url: "https://slow.example.com/" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "fetch_failed" });
  });

  test("받은 응답이 HTML이 아니면 extract_failed다 (인수 기준 9)", async () => {
    vi.mocked(fetchPage).mockRejectedValueOnce(new FetchError("not_html", "json"));
    const res = await post({ url: "https://api.example.com/data" });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "extract_failed" });
  });

  test("본문을 찾지 못하면 extract_failed다 (인수 기준 9)", async () => {
    vi.mocked(fetchPage).mockResolvedValueOnce({
      html: '<html><body><div id="root"></div></body></html>',
      finalUrl: "https://app.example.com/",
    });
    const res = await post({ url: "https://app.example.com/" });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "extract_failed" });
  });
});
