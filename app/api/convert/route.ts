import { ExtractError, extractMarkdown } from "@/lib/extract";
import { FetchError, fetchPage } from "@/lib/fetch-page";
import { normalizeUrl } from "@/lib/url";

export type ConvertErrorCode =
  | "invalid_url"
  | "blocked_url"
  | "fetch_failed"
  | "extract_failed";

export type ConvertSuccess = {
  /** 리디렉션을 따라간 최종 주소. 저장한 글의 중복 판별 기준이다. */
  url: string;
  title: string;
  author: string;
  published: string;
  wordCount: number;
  site: string;
  markdown: string;
};

const STATUS: Record<ConvertErrorCode, number> = {
  invalid_url: 400,
  blocked_url: 422,
  fetch_failed: 502,
  extract_failed: 422,
};

function fail(code: ConvertErrorCode) {
  return Response.json({ error: code }, { status: STATUS[code] });
}

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = (await request.json())?.url;
  } catch {
    return fail("invalid_url");
  }
  if (typeof raw !== "string") return fail("invalid_url");

  const normalized = normalizeUrl(raw);
  if (!normalized.ok) return fail("invalid_url");

  try {
    const page = await fetchPage(normalized.url);
    const extracted = await extractMarkdown(page.html, page.finalUrl);
    const data: ConvertSuccess = {
      ...extracted,
      url: page.finalUrl,
      site: new URL(page.finalUrl).hostname,
    };
    return Response.json(data);
  } catch (error) {
    if (error instanceof FetchError) {
      if (error.code === "blocked") return fail("blocked_url");
      if (error.code === "not_html") return fail("extract_failed");
      return fail("fetch_failed");
    }
    if (error instanceof ExtractError) return fail("extract_failed");
    throw error;
  }
}
