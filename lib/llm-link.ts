/** 인코딩한 전체 URL 길이 한도. 넘으면 URL 대신 클립보드로 넘긴다. */
export const URL_LIMIT = 8000;

export type Service = "chatgpt" | "claude";

export type OpenPlan =
  | { kind: "url"; href: string }
  | { kind: "clipboard"; text: string; href: string };

export const SERVICES: Record<
  Service,
  { label: string; queryBase: string; homeUrl: string }
> = {
  chatgpt: {
    label: "ChatGPT",
    queryBase: "https://chatgpt.com/?q=",
    homeUrl: "https://chatgpt.com/",
  },
  claude: {
    label: "Claude",
    queryBase: "https://claude.ai/new?q=",
    homeUrl: "https://claude.ai/new",
  },
};

/** 프롬프트를 본문 앞에 붙인 텍스트를 URL로 열 수 있는지, 클립보드로 넘겨야 하는지 정한다. */
export function planOpen(
  service: Service,
  prompt: string,
  markdown: string,
): OpenPlan {
  const text = prompt ? `${prompt}\n\n${markdown}` : markdown;
  const { queryBase, homeUrl } = SERVICES[service];
  const href = queryBase + encodeURIComponent(text);
  return href.length <= URL_LIMIT
    ? { kind: "url", href }
    : { kind: "clipboard", text, href: homeUrl };
}
