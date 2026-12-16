/**
 * 로그인 뒤 돌아갈 경로를 검증한다. 같은 사이트 안의 경로만 허용하고,
 * 그 밖의 값(외부 주소, `//host`, `/\host`)은 fallback으로 바꾼다.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
