import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { Converter } from "@/components/converter";
import { Toaster } from "@/components/ui/toast";

const LONG_BODY = `## 왜 도입했나\n\n${"가나다라마바사 ".repeat(5)}\n\n- 번들 412KB → 168KB`;
const DOC = {
  title: "RSC 도입 회고",
  author: "박지훈",
  published: "2026-11-28T00:00:00+09:00",
  wordCount: 1284,
  site: "blog.example.com",
  markdown: LONG_BODY,
};

let fetchMock: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;
let openSpy: ReturnType<typeof vi.fn>;

function respond(body: unknown, status = 200) {
  return Promise.resolve(Response.json(body, { status }));
}

function setup() {
  render(
    <Toaster>
      <Converter />
    </Toaster>,
  );
  return {
    input: screen.getByRole("textbox", { name: "웹 페이지 URL" }),
    convert: () => screen.getByRole("button", { name: /^변환/ }),
  };
}

async function convertWith(url: string, doc: object = DOC) {
  fetchMock.mockImplementation(() => respond(doc));
  const ui = setup();
  fireEvent.change(ui.input, { target: { value: url } });
  fireEvent.click(ui.convert());
  await screen.findByRole("heading", { name: String((doc as typeof DOC).title) });
  return ui;
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  openSpy = vi.fn();
  vi.stubGlobal("open", openSpy);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("입력과 변환", () => {
  test("입력이 비어 있으면 변환 버튼이 비활성화된다 (인수 기준 13)", () => {
    const { input, convert } = setup();
    expect(convert()).toBeDisabled();
    fireEvent.change(input, { target: { value: "https://a.com" } });
    expect(convert()).toBeEnabled();
    fireEvent.change(input, { target: { value: "   " } });
    expect(convert()).toBeDisabled();
  });

  test("변환하면 제목·저자 헤더와 렌더링된 Markdown 본문이 보인다 (인수 기준 1)", async () => {
    await convertWith("https://blog.example.com/rsc");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/convert",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ url: "https://blog.example.com/rsc" }),
      }),
    );
    const article = screen.getByRole("article");
    expect(within(article).getByText("박지훈")).toBeInTheDocument();
    expect(within(article).getByText("blog.example.com")).toBeInTheDocument();
    expect(within(article).getByRole("heading", { name: "왜 도입했나" })).toBeInTheDocument();
    expect(within(article).getByText("번들 412KB → 168KB").tagName).toBe("LI");
  });

  test("저자가 없으면 저자 줄을 보이지 않는다 (인수 기준 1)", async () => {
    await convertWith("https://blog.example.com/rsc", { ...DOC, author: "" });
    const article = screen.getByRole("article");
    expect(within(article).queryByText("박지훈")).not.toBeInTheDocument();
    expect(article.querySelector("[data-slot='doc-author']")).toBeNull();
    expect(within(article).getByText(/1,284 단어/)).toBeInTheDocument();
  });

  test("변환 중에는 버튼이 '변환 중'으로 비활성화되고 결과 자리에 로딩 표시가 나온다 (인수 기준 13)", async () => {
    let finish!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (finish = r)));
    const { input, convert } = setup();
    fireEvent.change(input, { target: { value: "https://a.com/x" } });
    fireEvent.click(convert());

    expect(await screen.findByRole("button", { name: "변환 중" })).toBeDisabled();
    expect(screen.getByLabelText("변환 결과 불러오는 중")).toBeInTheDocument();

    await act(async () => finish(Response.json(DOC)));
    expect(await screen.findByRole("heading", { name: "RSC 도입 회고" })).toBeInTheDocument();
    expect(screen.queryByLabelText("변환 결과 불러오는 중")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "변환" })).toBeEnabled();
  });

  test("https://를 뺀 주소에는 https://를 붙여 변환한다 (인수 기준 14)", async () => {
    await convertWith("example.com/post");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/convert",
      expect.objectContaining({ body: JSON.stringify({ url: "https://example.com/post" }) }),
    );
    expect(screen.getByRole("textbox", { name: "웹 페이지 URL" })).toHaveValue(
      "https://example.com/post",
    );
  });

  test("주소로 해석되지 않는 입력은 입력란 아래에 오류를 보이고 서버에 보내지 않는다 (인수 기준 14)", () => {
    const { input, convert } = setup();
    fireEvent.change(input, { target: { value: "hello world" } });
    fireEvent.click(convert());

    expect(screen.getByText(/올바른 주소가 아닙니다/)).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "hello.com" } });
    expect(screen.queryByText(/올바른 주소가 아닙니다/)).not.toBeInTheDocument();
  });
});

describe("지우기", () => {
  test("입력, 결과, 선택한 프롬프트와 직접 입력 문구를 모두 비운다 (인수 기준 2)", async () => {
    const { input } = await convertWith("https://blog.example.com/rsc");
    fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
    fireEvent.change(screen.getByRole("textbox", { name: "직접 입력한 프롬프트" }), {
      target: { value: "핵심만" },
    });

    fireEvent.click(screen.getByRole("button", { name: "지우기" }));

    expect(input).toHaveValue("");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();

    // 다시 변환했을 때 프롬프트 선택과 직접 입력 문구가 남아 있지 않다.
    fireEvent.change(input, { target: { value: "https://blog.example.com/rsc" } });
    fireEvent.click(screen.getByRole("button", { name: "변환" }));
    await screen.findByRole("article");
    expect(screen.queryByRole("textbox", { name: "직접 입력한 프롬프트" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "없음" })).toHaveAttribute("aria-pressed", "true");
  });

  test("변환 중에 지우면 늦게 온 응답을 화면에 반영하지 않는다", async () => {
    let finish!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (finish = r)));
    const { input, convert } = setup();
    fireEvent.change(input, { target: { value: "https://a.com/x" } });
    fireEvent.click(convert());
    await screen.findByRole("button", { name: "변환 중" });

    fireEvent.click(screen.getByRole("button", { name: "지우기" }));
    await act(async () => finish(Response.json(DOC)));

    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "변환" })).toBeDisabled();
  });
});

describe("내보내기", () => {
  test("복사하기는 프롬프트 없이 본문 Markdown만 클립보드에 넣는다 (인수 기준 3)", async () => {
    await convertWith("https://blog.example.com/rsc");
    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));

    fireEvent.click(screen.getByRole("button", { name: /복사/ }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(LONG_BODY));
    expect(await screen.findByText("Markdown을 복사했습니다")).toBeInTheDocument();
  });

  test(".md 다운로드는 본문 Markdown만 담은 파일을 제목으로 만든 이름으로 내려받는다 (인수 기준 4)", async () => {
    const created: Blob[] = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: (b: Blob) => (created.push(b), "blob:fake"),
        revokeObjectURL: () => {},
      }),
    );
    let downloadName = "";
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadName = this.download;
      });

    await convertWith("https://blog.example.com/rsc");
    fireEvent.click(screen.getByRole("button", { name: /\.md 다운로드/ }));

    expect(click).toHaveBeenCalledTimes(1);
    expect(downloadName).toBe("RSC-도입-회고.md");
    expect(await created[0].text()).toBe(LONG_BODY);
    click.mockRestore();
  });

  test("프롬프트를 고르지 않으면 본문만 ChatGPT로 넘긴다 (인수 기준 5, 6)", async () => {
    await convertWith("https://blog.example.com/rsc");

    fireEvent.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));

    expect(openSpy).toHaveBeenCalledWith(
      `https://chatgpt.com/?q=${encodeURIComponent(LONG_BODY)}`,
      "_blank",
      "noopener,noreferrer",
    );
    expect(writeText).not.toHaveBeenCalled();
  });

  test("프리셋을 고르면 '프롬프트 + 빈 줄 + 본문'으로 Claude에 넘긴다 (인수 기준 5, 6)", async () => {
    await convertWith("https://blog.example.com/rsc");
    fireEvent.click(screen.getByRole("button", { name: "한국어로 번역해줘" }));

    fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));

    expect(openSpy).toHaveBeenCalledWith(
      `https://claude.ai/new?q=${encodeURIComponent(`한국어로 번역해줘\n\n${LONG_BODY}`)}`,
      "_blank",
      "noopener,noreferrer",
    );
  });

  test("합친 URL이 8,000자를 넘으면 전체 텍스트를 클립보드에 복사하고 서비스를 열며 안내한다 (인수 기준 7)", async () => {
    const longMd = "한".repeat(1000);
    await convertWith("https://blog.example.com/rsc", { ...DOC, markdown: longMd });
    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));

    fireEvent.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`요약해줘\n\n${longMd}`));
    expect(openSpy).toHaveBeenCalledWith("https://chatgpt.com/", "_blank", "noopener,noreferrer");
    expect(await screen.findByText(/클립보드에 복사했습니다/)).toBeInTheDocument();
    expect(screen.getByText(/붙여넣기\((Ctrl\+V|⌘V)\)/)).toBeInTheDocument();
  });

  test("클립보드 복사에 실패하면 복사 실패를 알린다", async () => {
    writeText.mockRejectedValueOnce(new Error("denied"));
    await convertWith("https://blog.example.com/rsc");

    fireEvent.click(screen.getByRole("button", { name: /복사/ }));

    expect(await screen.findByText("클립보드에 복사하지 못했습니다")).toBeInTheDocument();
  });
});

describe("프롬프트 선택", () => {
  test("프리셋을 고르면 직접 입력란이 보이지 않고, 직접 입력을 고르면 나타난다 (인수 기준 8)", async () => {
    await convertWith("https://blog.example.com/rsc");
    const customName = "직접 입력한 프롬프트";

    expect(screen.queryByRole("textbox", { name: customName })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
    expect(screen.getByRole("textbox", { name: customName })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "쉽게 설명해줘" }));
    expect(screen.queryByRole("textbox", { name: customName })).not.toBeInTheDocument();
  });

  test("직접 입력한 문구는 그 한 번의 열기에 프롬프트로 쓰인다 (인수 기준 5, 8)", async () => {
    await convertWith("https://blog.example.com/rsc");
    fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
    fireEvent.change(screen.getByRole("textbox", { name: "직접 입력한 프롬프트" }), {
      target: { value: "  핵심만 정리해줘  " },
    });

    fireEvent.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));

    expect(openSpy).toHaveBeenCalledWith(
      `https://chatgpt.com/?q=${encodeURIComponent(`핵심만 정리해줘\n\n${LONG_BODY}`)}`,
      "_blank",
      "noopener,noreferrer",
    );
  });

  test("직접 입력을 골랐지만 비어 있으면 본문만 넘긴다", async () => {
    await convertWith("https://blog.example.com/rsc");
    fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));

    fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));

    expect(openSpy).toHaveBeenCalledWith(
      `https://claude.ai/new?q=${encodeURIComponent(LONG_BODY)}`,
      "_blank",
      "noopener,noreferrer",
    );
  });

  test("선택한 프롬프트를 다시 눌러도 선택이 풀리지 않는다", async () => {
    await convertWith("https://blog.example.com/rsc");
    const chip = screen.getByRole("button", { name: "요약해줘" });
    fireEvent.click(chip);
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
  });
});

describe("오류", () => {
  const cases = [
    ["fetch_failed", 502, "페이지를 불러오지 못했습니다", true],
    ["extract_failed", 422, "본문을 찾지 못했습니다", true],
    ["blocked_url", 422, "변환할 수 없는 주소입니다", false],
  ] as const;

  test.each(cases)(
    "%s 응답은 알아볼 수 있는 오류로 보여준다 (인수 기준 9)",
    async (code, status, title, retryable) => {
      fetchMock.mockImplementation(() => respond({ error: code }, status));
      const { input, convert } = setup();
      fireEvent.change(input, { target: { value: "https://a.com/x" } });
      fireEvent.click(convert());

      const alert = await screen.findByRole("alert");
      expect(within(alert).getByText(title)).toBeInTheDocument();
      expect(screen.queryByRole("article")).not.toBeInTheDocument();
      expect(!!within(alert).queryByRole("button", { name: "다시 시도" })).toBe(retryable);
    },
  );

  test("서버가 invalid_url을 돌려주면 입력란 아래에 오류를 보인다 (인수 기준 9)", async () => {
    fetchMock.mockImplementation(() => respond({ error: "invalid_url" }, 400));
    const { input, convert } = setup();
    fireEvent.change(input, { target: { value: "ftp.example.com" } });
    fireEvent.click(convert());

    expect(await screen.findByText(/올바른 주소가 아닙니다/)).toBeInTheDocument();
  });

  test("네트워크 오류는 받아오기 실패로 보여준다 (인수 기준 9)", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const { input, convert } = setup();
    fireEvent.change(input, { target: { value: "https://a.com/x" } });
    fireEvent.click(convert());

    expect(await screen.findByText("페이지를 불러오지 못했습니다")).toBeInTheDocument();
  });

  test("다시 시도를 누르면 같은 주소로 다시 변환하고 성공하면 오류가 사라진다 (인수 기준 9)", async () => {
    fetchMock.mockImplementationOnce(() => respond({ error: "fetch_failed" }, 502));
    const { input, convert } = setup();
    fireEvent.change(input, { target: { value: "https://a.com/x" } });
    fireEvent.click(convert());
    await screen.findByRole("alert");

    fetchMock.mockImplementationOnce(() => respond(DOC));
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));

    expect(await screen.findByRole("article")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
