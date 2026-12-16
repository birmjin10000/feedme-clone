export type NormalizeResult = { ok: true; url: string } | { ok: false };

// "scheme:" 로 시작하되, "localhost:3000" 처럼 콜론 뒤가 포트 번호면 스킴으로 보지 않는다.
const SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d+(?:[/?#]|$))/i;

/**
 * 사용자가 입력한 문자열을 변환 대상 주소로 바꾼다.
 * - 스킴이 없으면 https://를 붙인다.
 * - 주소로 해석되지 않으면 { ok: false }.
 * - http·https가 아닌 스킴은 여기서 걸러내지 않고 서버가 거부하도록 넘긴다.
 */
export function normalizeUrl(raw: string): NormalizeResult {
  const trimmed = raw.trim();
  if (trimmed === "" || /\s/.test(trimmed)) return { ok: false };

  const candidate = SCHEME.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false };
  }

  if (parsed.protocol === "http:" || parsed.protocol === "https:") {
    const host = parsed.hostname;
    const looksLikeHost =
      host.includes(".") || host.includes(":") || host === "localhost";
    if (!looksLikeHost) return { ok: false };
  }

  return { ok: true, url: candidate };
}
