import { MarkdownView } from "@/components/markdown-view";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export type ArticleDoc = {
  title: string;
  author: string;
  published: string;
  wordCount: number;
  site: string;
  markdown: string;
};

function formatPublished(value: string): string {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  // 서버 렌더링과 브라우저가 같은 날짜를 그리도록 한국 시간으로 고정한다.
  return date.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Seoul",
  });
}

/** 변환 결과와 저장한 글이 함께 쓰는 본문 카드. */
export function ArticleResult({ doc }: { doc: ArticleDoc }) {
  const published = formatPublished(doc.published);
  return (
    <article aria-labelledby="doc-title">
      <Card>
        <CardHeader className="border-b">
          <p className="text-sm text-muted-foreground">{doc.site}</p>
          <h2 id="doc-title" className="font-heading text-xl leading-snug font-semibold text-balance">
            {doc.title}
          </h2>
          <p className="flex flex-wrap gap-x-1.5 text-sm text-muted-foreground">
            {doc.author && (
              <>
                <span data-slot="doc-author" className="font-medium text-foreground">
                  {doc.author}
                </span>
                <span aria-hidden>·</span>
              </>
            )}
            {published && (
              <>
                <span>{published}</span>
                <span aria-hidden>·</span>
              </>
            )}
            <span>{doc.wordCount.toLocaleString("ko-KR")} 단어</span>
          </p>
        </CardHeader>
        <CardContent>
          <MarkdownView>{doc.markdown}</MarkdownView>
        </CardContent>
      </Card>
    </article>
  );
}
