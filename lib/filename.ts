const MAX_LENGTH = 80;

/** 페이지 제목에서 다운로드 파일명을 만든다. */
export function markdownFilename(title: string): string {
  const base = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, MAX_LENGTH);
  return `${base || "page"}.md`;
}
